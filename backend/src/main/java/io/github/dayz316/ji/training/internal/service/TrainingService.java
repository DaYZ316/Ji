package io.github.dayz316.ji.training.internal.service;

import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import io.github.dayz316.ji.training.api.TrainingAdjustments;
import io.github.dayz316.ji.training.api.TrainingAgentAccess;
import io.github.dayz316.ji.training.api.TrainingPlanning;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static io.github.dayz316.ji.training.api.TrainingModels.*;

/**
 * Compatibility facade for the public training APIs; transactions live on the delegated services.
 */
@Service
public class TrainingService implements TrainingPlanning, TrainingAdjustments, TrainingAgentAccess {
    private final TrainingPlanService planService;
    private final WorkoutService workoutService;
    private final TrainingHistoryQueries historyQueries;
    private final TrainingWeeklyScheduleService scheduleService;
    private final TrainingMesocycleService mesocycleService;
    private final TrainingProgressionService progressionService;

    public TrainingService(TrainingPlanService planService, WorkoutService workoutService,
                           TrainingHistoryQueries historyQueries, TrainingWeeklyScheduleService scheduleService,
                           TrainingMesocycleService mesocycleService, TrainingProgressionService progressionService) {
        this.planService = planService;
        this.workoutService = workoutService;
        this.historyQueries = historyQueries;
        this.scheduleService = scheduleService;
        this.mesocycleService = mesocycleService;
        this.progressionService = progressionService;
    }

    static void validateValues(RecordType type, Values input) {
        TrainingRules.validateValues(type, input);
    }

    static BigDecimal activeSeconds(Instant start, Instant end, List<Pause> pauses) {
        return TrainingRules.activeSeconds(start, end, pauses);
    }

    @Override
    public List<PlanSummary> plans(UUID user) {
        return planService.plans(user);
    }

    @Override
    public Plan plan(UUID user, UUID id) {
        return planService.plan(user, id);
    }

    @Override
    public Plan savePlan(UUID user, UUID id, PlanInput input) {
        return planService.savePlan(user, id, input);
    }

    @Override
    public Plan createPlan(UUID user, PlanInput input) {
        return planService.createPlan(user, input);
    }

    @Override
    public Plan previewPlan(UUID user, Draft draft) {
        return planService.previewPlan(user, draft);
    }

    @Override
    public List<HistoryEntry> planningHistory(UUID user) {
        return historyQueries.planningHistory(user);
    }

    @Override
    public Plan copyPlan(UUID user, UUID id, Mutation input) {
        return planService.copyPlan(user, id, input);
    }

    @Override
    public void deletePlan(UUID user, UUID id, Mutation input) {
        planService.deletePlan(user, id, input);
    }

    @Override
    public Session start(UUID user, StartInput input) {
        return workoutService.start(user, input);
    }

    public Session quickLog(UUID user, QuickLogInput input) {
        return workoutService.quickLog(user, input);
    }

    @Override
    public Session current(UUID user) {
        return workoutService.current(user);
    }

    @Override
    public Session session(UUID user, UUID id) {
        return workoutService.session(user, id);
    }

    @Override
    public History history(UUID user, int page, int size) {
        return historyQueries.history(user, page, size);
    }

    public History history(UUID user, int page, int size, String date, String timeZone) {
        return historyQueries.history(user, page, size, date, timeZone);
    }

    @Override
    public HistoryCalendar calendar(UUID user, String month, String timeZone) {
        return historyQueries.calendar(user, month, timeZone);
    }

    public void deleteWorkout(UUID user, UUID id, Mutation input) {
        workoutService.deleteWorkout(user, id, input);
    }

    @Override
    public Session correctWorkoutRecord(UUID user, UUID id, RecordCorrection input) {
        return workoutService.correctRecord(user, id, input);
    }

    @Override
    public Session updateWorkoutDate(UUID user, UUID id, WorkoutDateInput input) {
        return workoutService.updateDate(user, id, input);
    }

    @Override
    public Session command(UUID user, UUID id, Command input) {
        return workoutService.command(user, id, input);
    }

    public Session commandBatch(UUID user, UUID id, CommandBatch input) {
        return workoutService.commandBatch(user, id, input);
    }

    @Override
    public Object previewCommand(UUID user, UUID id, Command input) {
        return workoutService.previewCommand(user, id, input);
    }

    @Override
    public Session adjustmentContext(UUID user, UUID workout) {
        return workoutService.adjustmentContext(user, workout);
    }

    @Override
    public Plan planningContext(UUID user, UUID plan) {
        return planService.plan(user, plan);
    }

    @Override
    public String workoutName(UUID user, UUID workout) {
        return workoutService.workoutName(user, workout);
    }

    @Override
    public String planName(UUID user, UUID plan) {
        return planService.planName(user, plan);
    }

    @Override
    public Preview previewAdjustment(UUID user, UUID workout, Adjustment input) {
        return workoutService.previewAdjustment(user, workout, input);
    }

    @Override
    public Session applyAdjustment(UUID user, UUID workout, UUID operation, Instant at, Adjustment input) {
        return workoutService.applyAdjustment(user, workout, operation, at, input);
    }

    @Override
    public PatchResult applyPatch(UUID user, UUID workout, UUID operation, Instant at, Patch input) {
        return workoutService.applyPatch(user, workout, operation, at, input);
    }

    @Override
    public WeeklyPlanPreview previewWeeklyPlan(UUID user, WeeklyPlanDraft draft) {
        return scheduleService.previewWeeklyPlan(user, draft);
    }

    @Override
    public WeeklyPlanApplyResult applyWeeklyPlan(UUID user, WeeklyPlanApplyInput input) {
        return scheduleService.applyWeeklyPlan(user, input);
    }

    @Override
    public WeeklyScheduleView weeklySchedule(UUID user, String timeZone) {
        return scheduleService.get(user, timeZone);
    }

    @Override
    public WeeklyScheduleView saveWeeklySchedule(UUID user, WeeklyScheduleInput input) {
        return scheduleService.save(user, input);
    }

    @Override
    public MesocycleView activeMesocycle(UUID user, String timeZone) {
        return mesocycleService.active(user, timeZone);
    }

    @Override
    public WeeklyProgressionView latestWeeklyProgression(UUID user, String timeZone) {
        return progressionService.latest(user, timeZone);
    }
}
