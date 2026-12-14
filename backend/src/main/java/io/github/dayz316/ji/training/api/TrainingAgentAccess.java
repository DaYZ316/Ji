package io.github.dayz316.ji.training.api;

import java.util.List;
import java.util.UUID;

import static io.github.dayz316.ji.training.api.TrainingModels.*;

/**
 * Owner scoped operations shared by manual UI and the agent.
 */
public interface TrainingAgentAccess {
    List<PlanSummary> plans(UUID user);

    Plan plan(UUID user, UUID id);

    Plan savePlan(UUID user, UUID id, PlanInput input);

    Plan copyPlan(UUID user, UUID id, Mutation input);

    void deletePlan(UUID user, UUID id, Mutation input);

    Session current(UUID user);

    Session session(UUID user, UUID id);

    History history(UUID user, int page, int size);

    Session start(UUID user, StartInput input);

    Session command(UUID user, UUID id, Command input);

    Object previewCommand(UUID user, UUID id, Command input);

    WeeklyScheduleView weeklySchedule(UUID user, String timeZone);

    WeeklyScheduleView saveWeeklySchedule(UUID user, WeeklyScheduleInput input);

    HistoryCalendar calendar(UUID user, String month, String timeZone);

    MesocycleView activeMesocycle(UUID user, String timeZone);

    WeeklyProgressionView latestWeeklyProgression(UUID user, String timeZone);

    Session correctWorkoutRecord(UUID user, UUID id, RecordCorrection input);

    Session updateWorkoutDate(UUID user, UUID id, WorkoutDateInput input);
}
