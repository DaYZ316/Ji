package io.github.dayz316.ji.training.internal.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import io.github.dayz316.ji.training.api.TrainingPlanning.HistoryEntry;
import io.github.dayz316.ji.training.api.TrainingPlanning.HistoryExercise;
import io.github.dayz316.ji.training.internal.entity.Workout;
import io.github.dayz316.ji.training.internal.entity.WorkoutExercise;
import io.github.dayz316.ji.training.internal.entity.WorkoutSet;
import io.github.dayz316.ji.training.internal.mapper.WorkoutExerciseMapper;
import io.github.dayz316.ji.training.internal.mapper.WorkoutMapper;
import io.github.dayz316.ji.training.internal.mapper.WorkoutSetMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.*;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import static io.github.dayz316.ji.training.api.TrainingModels.*;
import static io.github.dayz316.ji.training.internal.service.TrainingRules.invalid;

@Service
public class TrainingHistoryQueries {
    private final WorkoutMapper workouts;
    private final WorkoutExerciseMapper workoutExercises;
    private final WorkoutSetMapper workoutSets;
    private final TrainingExerciseSupport exercises;
    private final Clock clock;

    public TrainingHistoryQueries(WorkoutMapper workouts, WorkoutExerciseMapper workoutExercises,
                                  WorkoutSetMapper workoutSets, TrainingExerciseSupport exercises, Clock clock) {
        this.workouts = workouts;
        this.workoutExercises = workoutExercises;
        this.workoutSets = workoutSets;
        this.exercises = exercises;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public History history(UUID user, int page, int size) {
        return history(user, page, size, null, null);
    }

    @Transactional(readOnly = true)
    public History history(UUID user, int page, int size, String date, String timeZone) {
        if (page < 0 || size < 1 || size > 100 || (long) page * size > Integer.MAX_VALUE) {
            throw invalid();
        }
        if ((date == null) != (timeZone == null)) {
            throw invalid();
        }
        var filter = Wrappers.lambdaQuery(Workout.class).eq(Workout::getUserId, user).in(Workout::getStatus,
            WorkoutStatus.COMPLETED, WorkoutStatus.ENDED_EARLY, WorkoutStatus.ABANDONED);
        if (date != null) {
            try {
                if (!date.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}") || date.startsWith("0000")) {
                    throw invalid();
                }
                var day = LocalDate.parse(date);
                var zone = historyZone(timeZone);
                filter.ge(Workout::getStartedAt, day.atStartOfDay(zone).toInstant())
                    .lt(Workout::getStartedAt, day.plusDays(1).atStartOfDay(zone).toInstant());
            } catch (DateTimeException ex) {
                throw invalid();
            }
        }
        var found = workouts.selectPage(new Page<>((long) page + 1, size),
            filter.orderByDesc(Workout::getStartedAt).orderByAsc(Workout::getId));
        var ids = found.getRecords().stream().map(w -> w.id).toList();
        Map<UUID, WorkoutMapper.SetCountRow> counts = ids.isEmpty() ? Map.of() :
            workouts.setCounts(ids).stream().collect(Collectors.toMap(WorkoutMapper.SetCountRow::workoutId, Function.identity()));
        return new History(found.getRecords().stream().map(w -> {
            var count = counts.get(w.id);
            return new WorkoutSummary(w.id, w.name, w.status, w.startedAt, w.endedAt,
                count == null ? 0 : (int) count.completedSets(), count == null ? 0 : (int) count.totalSets(),
                Boolean.TRUE.equals(w.quickLogged));
        }).toList(), page, size, found.getTotal(), (int) found.getPages());
    }

    @Transactional(readOnly = true)
    public HistoryCalendar calendar(UUID user, String month, String timeZone) {
        try {
            if (month == null || !month.matches("[0-9]{4}-[0-9]{2}") || month.startsWith("0000")) {
                throw invalid();
            }
            var value = YearMonth.parse(month);
            var zone = historyZone(timeZone);
            var start = value.atDay(1).atStartOfDay(zone).toInstant();
            var end = value.plusMonths(1).atDay(1).atStartOfDay(zone).toInstant();
            return new HistoryCalendar(month, timeZone, workouts.calendar(user, start, end, zone.getId()));
        } catch (DateTimeException ex) {
            throw invalid();
        }
    }

    @Transactional(readOnly = true)
    public List<HistoryEntry> planningHistory(UUID user) {
        var rows = workouts.selectList(Wrappers.lambdaQuery(Workout.class).eq(Workout::getUserId, user)
            .in(Workout::getStatus, WorkoutStatus.COMPLETED, WorkoutStatus.ENDED_EARLY)
            .ge(Workout::getStartedAt, clock.instant().minus(Duration.ofDays(90)))
            .orderByDesc(Workout::getStartedAt).orderByAsc(Workout::getId).last("LIMIT 10"));
        if (rows.isEmpty()) {
            return List.of();
        }
        var items = workoutExercises.selectList(Wrappers.lambdaQuery(WorkoutExercise.class)
            .in(WorkoutExercise::getWorkoutId, rows.stream().map(w -> w.id).toList()).orderByAsc(WorkoutExercise::getPosition));
        var sets = actualSets(items);
        var grouped = items.stream().collect(Collectors.groupingBy(e -> e.workoutId));
        return rows.stream().map(w -> new HistoryEntry(w.id, w.name, w.status, w.startedAt, w.endedAt,
            grouped.getOrDefault(w.id, List.of()).stream().map(e -> {
                var all = sets.getOrDefault(e.id, List.of());
                var completed = all.stream().filter(s -> s.status == SetStatus.COMPLETED).toList();
                var last = completed.isEmpty() ? null : completed.getLast();
                return new HistoryExercise(e.exerciseId, exercises.localizedName(e.name, e.snapshot), e.recordType, completed.size(), all.size(),
                    last == null ? null : new Values(last.reps, last.weight, last.durationSeconds, last.distanceMeters),
                    last == null ? null : last.completedAt);
            }).toList())).toList();
    }

    private ZoneId historyZone(String value) {
        if (value == null || !ZoneId.getAvailableZoneIds().contains(value)) {
            throw invalid();
        }
        return ZoneId.of(value);
    }

    private Map<UUID, List<WorkoutSet>> actualSets(List<WorkoutExercise> items) {
        if (items.isEmpty()) {
            return Map.of();
        }
        return workoutSets.selectList(Wrappers.lambdaQuery(WorkoutSet.class).in(WorkoutSet::getWorkoutExerciseId, items.stream().map(e -> e.id).toList())
            .orderByAsc(WorkoutSet::getPosition)).stream().collect(Collectors.groupingBy(s -> s.workoutExerciseId));
    }
}
