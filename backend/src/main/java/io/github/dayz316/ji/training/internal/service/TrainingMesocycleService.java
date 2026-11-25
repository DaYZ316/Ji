package io.github.dayz316.ji.training.internal.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.training.api.TrainingModels.*;
import io.github.dayz316.ji.training.internal.entity.TrainingMesocycle;
import io.github.dayz316.ji.training.internal.entity.TrainingMesocycleWeek;
import io.github.dayz316.ji.training.internal.entity.TrainingWeeklySchedule;
import io.github.dayz316.ji.training.internal.mapper.TrainingMesocycleMapper;
import io.github.dayz316.ji.training.internal.mapper.TrainingMesocycleWeekMapper;
import io.github.dayz316.ji.training.internal.mapper.TrainingWeeklyScheduleMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

import static io.github.dayz316.ji.training.internal.service.TrainingRules.*;

@Service
public class TrainingMesocycleService {
    private static final String CREATE_KIND = "CREATE_MESOCYCLE";
    private static final String ARCHIVE_KIND = "ARCHIVE_MESOCYCLE";

    private final TrainingMesocycleMapper mesocycles;
    private final TrainingMesocycleWeekMapper weekMapper;
    private final TrainingWeeklyScheduleMapper schedules;
    private final TrainingOperations operations;
    private final Clock clock;

    public TrainingMesocycleService(TrainingMesocycleMapper mesocycles,
                                    TrainingMesocycleWeekMapper weekMapper,
                                    TrainingWeeklyScheduleMapper schedules,
                                    TrainingOperations operations,
                                    Clock clock) {
        this.mesocycles = mesocycles;
        this.weekMapper = weekMapper;
        this.schedules = schedules;
        this.operations = operations;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public MesocycleView active(UUID user, String timeZone) {
        var row = findActive(user);
        if (row == null) {
            return null;
        }
        return toView(row, timeZone);
    }

    @Transactional(readOnly = true)
    public TrainingMesocycleWeek currentWeekFor(UUID user, Instant at) {
        var row = findActive(user);
        if (row == null) {
            return null;
        }
        ZoneId zone = timeZone(row.timeZone);
        LocalDate date = at.atZone(zone).toLocalDate();
        long elapsedDays = ChronoUnit.DAYS.between(row.startDate, date);
        if (elapsedDays < 0 || elapsedDays >= row.durationWeeks * 7L) {
            return null;
        }
        int weekNumber = (int) (elapsedDays / 7L) + 1;
        return weekMapper.selectOne(Wrappers.lambdaQuery(TrainingMesocycleWeek.class)
            .eq(TrainingMesocycleWeek::getMesocycleId, row.id)
            .eq(TrainingMesocycleWeek::getWeekNumber, weekNumber));
    }

    @Transactional
    public MesocycleView create(UUID user, MesocycleInput input) {
        operations.lockUser(user);
        var replay = operations.replay(user, input.operationId(), CREATE_KIND, input);
        if (replay != null) {
            var existing = mesocycles.selectById(replay.resourceId);
            if (existing != null && user.equals(existing.userId)) {
                return toView(existing, existing.timeZone);
            }
        }
        operations.eventTime(input.occurredAt(), null);
        if (input.durationWeeks() < 4 || input.durationWeeks() > 8) {
            throw invalid();
        }
        ZoneId zone = timeZone(input.timeZone() == null || input.timeZone().isBlank() ? "UTC" : input.timeZone());
        UUID scheduleId = resolveScheduleId(user, input.scheduleId());
        Instant now = clock.instant();

        // Archive any active cycle so partial unique index (status = 0) stays satisfied.
        var previous = findActive(user);
        if (previous != null) {
            mesocycles.update(null, Wrappers.lambdaUpdate(TrainingMesocycle.class)
                .eq(TrainingMesocycle::getId, previous.id)
                .set(TrainingMesocycle::getStatus, MesocycleStatus.ARCHIVED)
                .set(TrainingMesocycle::getVersion, previous.version + 1)
                .set(TrainingMesocycle::getUpdatedAt, now));
        }

        LocalDate today = now.atZone(zone).toLocalDate();
        LocalDate startDate = input.startDate() != null ? input.startDate() : today.with(DayOfWeek.MONDAY);

        var row = new TrainingMesocycle();
        row.id = UUID.randomUUID();
        row.userId = user;
        row.scheduleId = scheduleId;
        row.name = input.name().strip();
        row.goal = input.goal().strip();
        row.status = MesocycleStatus.ACTIVE;
        row.durationWeeks = input.durationWeeks();
        row.startDate = startDate;
        row.timeZone = zone.getId();
        row.deloadFinalWeek = input.deloadFinalWeek();
        row.notes = input.notes() == null ? "" : input.notes().strip();
        row.version = 1L;
        row.createdAt = now;
        row.updatedAt = now;
        mesocycles.insert(row);

        var weekDefs = normalizeWeeks(input.durationWeeks(), input.deloadFinalWeek(), input.weeks());
        for (var w : weekDefs) {
            w.id = UUID.randomUUID();
            w.mesocycleId = row.id;
            weekMapper.insert(w);
        }

        operations.remember(user, input.operationId(), CREATE_KIND, input, row.id, input.occurredAt());
        return toView(row, zone.getId(), weekDefs);
    }

    @Transactional
    public void archive(UUID user, UUID mesocycleId, Mutation input) {
        operations.lockUser(user);
        String kind = ARCHIVE_KIND + ":" + mesocycleId;
        if (operations.replay(user, input.operationId(), kind, input) != null) {
            return;
        }
        var row = owned(user, mesocycleId);
        operations.eventTime(input.occurredAt(), null);
        operations.version(row.version, input.version());
        Instant now = clock.instant();
        mesocycles.update(null, Wrappers.lambdaUpdate(TrainingMesocycle.class)
            .eq(TrainingMesocycle::getId, row.id)
            .set(TrainingMesocycle::getStatus, MesocycleStatus.ARCHIVED)
            .set(TrainingMesocycle::getVersion, row.version + 1)
            .set(TrainingMesocycle::getUpdatedAt, now));
        operations.remember(user, input.operationId(), kind, input, row.id, input.occurredAt());
    }

    private TrainingMesocycle findActive(UUID user) {
        return mesocycles.selectOne(Wrappers.lambdaQuery(TrainingMesocycle.class)
            .eq(TrainingMesocycle::getUserId, user)
            .eq(TrainingMesocycle::getStatus, MesocycleStatus.ACTIVE));
    }

    private TrainingMesocycle owned(UUID user, UUID id) {
        var row = mesocycles.selectOne(Wrappers.lambdaQuery(TrainingMesocycle.class)
            .eq(TrainingMesocycle::getId, id)
            .eq(TrainingMesocycle::getUserId, user));
        if (row == null) {
            throw missing();
        }
        return row;
    }

    private UUID resolveScheduleId(UUID user, UUID requested) {
        if (requested != null) {
            var found = schedules.selectById(requested);
            if (found == null || !user.equals(found.userId)) {
                throw missing();
            }
            return found.id;
        }
        var current = schedules.selectOne(Wrappers.lambdaQuery(TrainingWeeklySchedule.class)
            .eq(TrainingWeeklySchedule::getUserId, user));
        return current == null ? null : current.id;
    }

    private List<TrainingMesocycleWeek> normalizeWeeks(int durationWeeks, boolean deloadFinalWeek,
                                                       List<MesocycleWeekInput> provided) {
        if (provided != null && !provided.isEmpty()) {
            if (provided.size() != durationWeeks) {
                throw invalid();
            }
            var sorted = provided.stream()
                .sorted(Comparator.comparingInt(MesocycleWeekInput::weekNumber))
                .toList();
            var rows = new ArrayList<TrainingMesocycleWeek>(durationWeeks);
            for (int i = 0; i < durationWeeks; i++) {
                var item = sorted.get(i);
                if (item.weekNumber() != i + 1) {
                    throw invalid();
                }
                var row = new TrainingMesocycleWeek();
                row.weekNumber = item.weekNumber();
                row.phase = item.phase();
                row.targetRir = item.targetRir().setScale(1, RoundingMode.HALF_UP);
                row.volumeMultiplier = item.volumeMultiplier().setScale(2, RoundingMode.HALF_UP);
                row.intensityMultiplier = item.intensityMultiplier().setScale(2, RoundingMode.HALF_UP);
                row.notes = Objects.toString(item.notes(), "").strip();
                rows.add(row);
            }
            return rows;
        }

        int workingWeeks = deloadFinalWeek ? durationWeeks - 1 : durationWeeks;
        var rows = new ArrayList<TrainingMesocycleWeek>(durationWeeks);
        for (int week = 1; week <= durationWeeks; week++) {
            var row = new TrainingMesocycleWeek();
            row.weekNumber = week;
            if (deloadFinalWeek && week == durationWeeks) {
                row.phase = MesocycleWeekPhase.DELOAD;
                row.targetRir = BigDecimal.valueOf(3.5);
                row.volumeMultiplier = new BigDecimal("0.60");
                row.intensityMultiplier = new BigDecimal("0.80");
                row.notes = "减载恢复周：保留技术动作并降低容量与重量，为下个周期蓄力";
            } else {
                double progress = workingWeeks <= 1 ? 1.0 : (double) (week - 1) / (workingWeeks - 1);
                row.phase = progress < 0.5 ? MesocycleWeekPhase.ACCUMULATION : MesocycleWeekPhase.INTENSIFICATION;
                double rir = Math.round((3.0 - progress * 2.0) * 2.0) / 2.0;
                double vol = Math.round((0.90 + progress * 0.25) * 20.0) / 20.0;
                double intensity = Math.round((0.95 + progress * 0.075) * 20.0) / 20.0;
                row.targetRir = BigDecimal.valueOf(rir).setScale(1, RoundingMode.HALF_UP);
                row.volumeMultiplier = BigDecimal.valueOf(Math.min(1.20, Math.max(0.85, vol))).setScale(2, RoundingMode.HALF_UP);
                row.intensityMultiplier = BigDecimal.valueOf(Math.min(1.10, Math.max(0.90, intensity))).setScale(2, RoundingMode.HALF_UP);
                row.notes = row.phase == MesocycleWeekPhase.ACCUMULATION
                    ? "容量积累期：稳定动作控制并逐步建立训练容量"
                    : "强度推进期：接近目标 RIR 推进工作重量与动作表现";
            }
            rows.add(row);
        }
        return rows;
    }

    private MesocycleView toView(TrainingMesocycle row, String requestedTz) {
        var weeks = weekMapper.selectList(Wrappers.lambdaQuery(TrainingMesocycleWeek.class)
            .eq(TrainingMesocycleWeek::getMesocycleId, row.id)
            .orderByAsc(TrainingMesocycleWeek::getWeekNumber));
        return toView(row, requestedTz, weeks);
    }

    private MesocycleView toView(TrainingMesocycle row, String requestedTz, List<TrainingMesocycleWeek> weeks) {
        ZoneId zone = timeZone(requestedTz == null || requestedTz.isBlank() ? row.timeZone : requestedTz);
        LocalDate today = clock.instant().atZone(zone).toLocalDate();
        long elapsedDays = Math.max(0L, ChronoUnit.DAYS.between(row.startDate, today));
        int currentWeekNumber = (int) Math.min(row.durationWeeks, (elapsedDays / 7L) + 1L);
        var weekViews = weeks.stream()
            .map(w -> new MesocycleWeekView(w.weekNumber, w.phase, w.targetRir, w.volumeMultiplier,
                w.intensityMultiplier, Objects.toString(w.notes, "")))
            .toList();
        var currentWeek = weekViews.stream()
            .filter(w -> w.weekNumber() == currentWeekNumber)
            .findFirst()
            .orElse(weekViews.isEmpty() ? null : weekViews.getFirst());
        return new MesocycleView(
            row.id,
            row.scheduleId,
            row.name,
            row.goal,
            row.status,
            row.durationWeeks,
            row.startDate,
            row.timeZone,
            Boolean.TRUE.equals(row.deloadFinalWeek),
            currentWeekNumber,
            currentWeek,
            weekViews,
            Objects.toString(row.notes, ""),
            row.version,
            row.createdAt,
            row.updatedAt);
    }
}
