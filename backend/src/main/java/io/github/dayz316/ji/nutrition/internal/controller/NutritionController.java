package io.github.dayz316.ji.nutrition.internal.controller;

import io.github.dayz316.ji.nutrition.api.NutritionModels.*;
import io.github.dayz316.ji.nutrition.internal.service.NutritionService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/nutrition")
public class NutritionController {
    private final NutritionService nutrition;

    public NutritionController(NutritionService nutrition) {
        this.nutrition = nutrition;
    }

    @GetMapping("/profile")
    public ProfileView profile(@AuthenticationPrincipal UUID user) {
        return nutrition.profile(user);
    }

    @PutMapping("/profile")
    public ProfileView saveProfile(@AuthenticationPrincipal UUID user, @Valid @RequestBody ProfileInput input) {
        return nutrition.saveProfile(user, input);
    }

    @GetMapping("/daily")
    public DailyView daily(@AuthenticationPrincipal UUID user,
                           @RequestParam LocalDate date,
                           @RequestParam(required = false) String timeZone) {
        return nutrition.daily(user, date, timeZone == null ? "UTC" : timeZone);
    }

    @GetMapping("/calendar")
    public CalendarView calendar(@AuthenticationPrincipal UUID user, @RequestParam String month) {
        return nutrition.calendar(user, month);
    }

    @PostMapping("/meals")
    @ResponseStatus(HttpStatus.CREATED)
    public MealView createMeal(@AuthenticationPrincipal UUID user, @Valid @RequestBody MealInput input) {
        return nutrition.createMeal(user, input);
    }

    @PutMapping("/meals/{id}")
    public MealView updateMeal(@AuthenticationPrincipal UUID user, @PathVariable UUID id,
                               @Valid @RequestBody MealInput input) {
        return nutrition.updateMeal(user, id, input);
    }

    @DeleteMapping("/meals/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteMeal(@AuthenticationPrincipal UUID user, @PathVariable UUID id,
                           @Valid @RequestBody Mutation input) {
        nutrition.deleteMeal(user, id, input);
    }

    @GetMapping("/templates")
    public List<TemplateView> templates(@AuthenticationPrincipal UUID user) {
        return nutrition.templates(user);
    }

    @PostMapping("/templates")
    @ResponseStatus(HttpStatus.CREATED)
    public TemplateView createTemplate(@AuthenticationPrincipal UUID user, @Valid @RequestBody TemplateInput input) {
        return nutrition.createTemplate(user, input);
    }

    @PutMapping("/templates/{id}")
    public TemplateView updateTemplate(@AuthenticationPrincipal UUID user, @PathVariable UUID id,
                                       @Valid @RequestBody TemplateInput input) {
        return nutrition.updateTemplate(user, id, input);
    }

    @DeleteMapping("/templates/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteTemplate(@AuthenticationPrincipal UUID user, @PathVariable UUID id,
                               @Valid @RequestBody Mutation input) {
        nutrition.deleteTemplate(user, id, input);
    }

    @PostMapping("/templates/{id}/log")
    @ResponseStatus(HttpStatus.CREATED)
    public MealView logTemplate(@AuthenticationPrincipal UUID user, @PathVariable UUID id,
                                @Valid @RequestBody TemplateLogInput input) {
        return nutrition.logTemplate(user, id, input);
    }

    @GetMapping("/workouts/{workoutId}/post-workout-suggestion")
    public PostWorkoutSuggestion postWorkoutSuggestion(@AuthenticationPrincipal UUID user,
                                                       @PathVariable UUID workoutId,
                                                       @RequestParam(required = false) String timeZone) {
        return nutrition.postWorkoutSuggestion(user, workoutId, timeZone == null ? "UTC" : timeZone);
    }
}
