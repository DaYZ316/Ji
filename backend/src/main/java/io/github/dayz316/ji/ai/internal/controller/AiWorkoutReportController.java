package io.github.dayz316.ji.ai.internal.controller;

import io.github.dayz316.ji.ai.internal.service.AiWorkoutReportModels.GenerateWorkoutReportRequest;
import io.github.dayz316.ji.ai.internal.service.AiWorkoutReportModels.PendingTodayReportsResponse;
import io.github.dayz316.ji.ai.internal.service.AiWorkoutReportModels.ReportStatus;
import io.github.dayz316.ji.ai.internal.service.AiWorkoutReportModels.WorkoutReportStateResponse;
import io.github.dayz316.ji.ai.internal.service.AiWorkoutReportService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/ai/workout-reports")
public class AiWorkoutReportController {
    private final AiWorkoutReportService reports;

    public AiWorkoutReportController(AiWorkoutReportService reports) {
        this.reports = reports;
    }

    @GetMapping("/pending-today")
    public PendingTodayReportsResponse pendingToday(@AuthenticationPrincipal UUID user,
                                                  @RequestParam(required = false) String timeZone) {
        return reports.pendingToday(user, timeZone);
    }

    @GetMapping("/{workoutId}")
    public WorkoutReportStateResponse state(@AuthenticationPrincipal UUID user,
                                            @PathVariable UUID workoutId) {
        return reports.state(user, workoutId);
    }

    @PostMapping("/{workoutId}")
    public ResponseEntity<WorkoutReportStateResponse> generate(@AuthenticationPrincipal UUID user,
                                                               @PathVariable UUID workoutId,
                                                               @Valid @RequestBody(required = false) GenerateWorkoutReportRequest request) {
        String timeZone = request == null ? null : request.timeZone();
        var result = reports.startGenerate(user, workoutId, timeZone);
        return result.status() == ReportStatus.READY
            ? ResponseEntity.ok(result)
            : ResponseEntity.accepted().body(result);
    }
}
