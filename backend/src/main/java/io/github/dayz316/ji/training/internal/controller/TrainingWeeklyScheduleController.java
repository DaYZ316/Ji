package io.github.dayz316.ji.training.internal.controller;

import io.github.dayz316.ji.training.internal.service.TrainingWeeklyScheduleService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

import static io.github.dayz316.ji.training.api.TrainingModels.Mutation;
import static io.github.dayz316.ji.training.api.TrainingModels.WeeklyPlanApplyInput;
import static io.github.dayz316.ji.training.api.TrainingModels.WeeklyPlanApplyResult;
import static io.github.dayz316.ji.training.api.TrainingModels.WeeklyScheduleInput;
import static io.github.dayz316.ji.training.api.TrainingModels.WeeklyScheduleView;

@RestController
@RequestMapping("/api/v1/training-schedule")
public class TrainingWeeklyScheduleController {
    private final TrainingWeeklyScheduleService scheduleService;

    public TrainingWeeklyScheduleController(TrainingWeeklyScheduleService scheduleService) {
        this.scheduleService = scheduleService;
    }

    @GetMapping
    public WeeklyScheduleView get(@AuthenticationPrincipal UUID user,
                                  @RequestParam(defaultValue = "UTC") String timeZone) {
        return scheduleService.get(user, timeZone);
    }

    @PutMapping
    public WeeklyScheduleView save(@AuthenticationPrincipal UUID user,
                                   @Valid @RequestBody WeeklyScheduleInput input) {
        return scheduleService.save(user, input);
    }

    @PostMapping("/apply-weekly-plan")
    @ResponseStatus(HttpStatus.CREATED)
    public WeeklyPlanApplyResult applyWeeklyPlan(@AuthenticationPrincipal UUID user,
                                               @Valid @RequestBody WeeklyPlanApplyInput input) {
        return scheduleService.applyWeeklyPlan(user, input);
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal UUID user,
                       @Valid @RequestBody Mutation input) {
        scheduleService.delete(user, input);
    }
}
