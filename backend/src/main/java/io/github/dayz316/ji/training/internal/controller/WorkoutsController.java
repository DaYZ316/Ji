package io.github.dayz316.ji.training.internal.controller;

import io.github.dayz316.ji.training.api.TrainingStatusQueries.DailyBrief;
import io.github.dayz316.ji.training.internal.service.TrainingService;
import io.github.dayz316.ji.training.internal.service.TrainingStatusService;
import io.github.dayz316.ji.training.internal.service.WorkoutSubstituteService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

import static io.github.dayz316.ji.training.api.TrainingModels.*;

@RestController
@RequestMapping("/api/v1/workouts")
public class WorkoutsController {
    private final TrainingService training;
    private final TrainingStatusService status;
    private final WorkoutSubstituteService substitutes;

    public WorkoutsController(TrainingService training, TrainingStatusService status,
                              WorkoutSubstituteService substitutes) {
        this.training = training;
        this.status = status;
        this.substitutes = substitutes;
    }

    @GetMapping
    public History history(@AuthenticationPrincipal UUID user, @RequestParam(defaultValue = "0") int page,
                           @RequestParam(defaultValue = "10") int size, @RequestParam(required = false) String date,
                           @RequestParam(required = false) String timeZone) {
        return training.history(user, page, size, date, timeZone);
    }

    @GetMapping("/calendar")
    public HistoryCalendar calendar(@AuthenticationPrincipal UUID user,
                                    @RequestParam String month, @RequestParam String timeZone) {
        return training.calendar(user, month, timeZone);
    }

    @GetMapping("/current")
    public ResponseEntity<Session> current(@AuthenticationPrincipal UUID user) {
        var session = training.current(user);
        return session == null ? ResponseEntity.noContent().build() : ResponseEntity.ok(session);
    }

    @GetMapping("/stats/muscles")
    public MuscleDistribution muscleStats(@AuthenticationPrincipal UUID user,
                                          @RequestParam(defaultValue = "7") int days,
                                          @RequestParam(defaultValue = "UTC") String timeZone) {
        return status.muscleStats(user, days, timeZone);
    }

    @GetMapping("/daily-brief")
    public DailyBrief dailyBrief(@AuthenticationPrincipal UUID user,
                                 @RequestParam(defaultValue = "UTC") String timeZone) {
        return status.dailyBrief(user, timeZone);
    }

    @GetMapping("/{id}")
    public Session detail(@AuthenticationPrincipal UUID user, @PathVariable UUID id) {
        return training.session(user, id);
    }

    @GetMapping("/{id}/summary")
    public WorkoutReport summary(@AuthenticationPrincipal UUID user, @PathVariable UUID id) {
        return status.workoutReport(user, id);
    }

    @GetMapping("/{id}/substitutes")
    public WorkoutSubstitutes substitutes(@AuthenticationPrincipal UUID user, @PathVariable UUID id) {
        return substitutes.workoutSubstitutes(user, id);
    }

    @GetMapping("/{id}/exercises/{workoutExerciseId}/substitutes")
    public ExerciseSubstitutes exerciseSubstitutes(@AuthenticationPrincipal UUID user, @PathVariable UUID id,
                                                   @PathVariable UUID workoutExerciseId) {
        return substitutes.exerciseSubstitutes(user, id, workoutExerciseId);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @Valid @RequestBody Mutation input) {
        training.deleteWorkout(user, id, input);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Session start(@AuthenticationPrincipal UUID user, @Valid @RequestBody StartInput input) {
        return training.start(user, input);
    }

    @PostMapping("/quick-log")
    @ResponseStatus(HttpStatus.CREATED)
    public Session quickLog(@AuthenticationPrincipal UUID user, @Valid @RequestBody QuickLogInput input) {
        return training.quickLog(user, input);
    }

    @PostMapping("/{id}/commands")
    public Session command(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @Valid @RequestBody Command input) {
        return training.command(user, id, input);
    }

    @PostMapping("/{id}/commands/batch")
    public Session commandBatch(@AuthenticationPrincipal UUID user, @PathVariable UUID id,
                                @Valid @RequestBody CommandBatch input) {
        return training.commandBatch(user, id, input);
    }

    @PatchMapping("/{id}/record")
    public Session correctRecord(@AuthenticationPrincipal UUID user, @PathVariable UUID id,
                                 @Valid @RequestBody RecordCorrection input) {
        return training.correctWorkoutRecord(user, id, input);
    }

    @PatchMapping("/{id}/date")
    public Session updateDate(@AuthenticationPrincipal UUID user, @PathVariable UUID id,
                              @Valid @RequestBody WorkoutDateInput input) {
        return training.updateWorkoutDate(user, id, input);
    }
}
