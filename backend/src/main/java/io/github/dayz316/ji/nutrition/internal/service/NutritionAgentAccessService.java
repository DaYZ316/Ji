package io.github.dayz316.ji.nutrition.internal.service;

import io.github.dayz316.ji.nutrition.api.NutritionAgentAccess;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static io.github.dayz316.ji.nutrition.api.NutritionModels.*;

/**
 * Facade exposing owner-scoped nutrition and body-metrics operations to the AI module.
 */
@Service
public class NutritionAgentAccessService implements NutritionAgentAccess {
    private final NutritionService nutrition;
    private final NutritionWeeklyReportService weeklyReports;

    public NutritionAgentAccessService(NutritionService nutrition, NutritionWeeklyReportService weeklyReports) {
        this.nutrition = nutrition;
        this.weeklyReports = weeklyReports;
    }

    @Override
    public ProfileView profile(UUID user, String timeZone) {
        return nutrition.profile(user, timeZone);
    }

    @Override
    public ProfileView saveProfile(UUID user, ProfileInput input, String timeZone) {
        return nutrition.saveProfile(user, input, timeZone);
    }

    @Override
    public DailyView daily(UUID user, LocalDate date, String timeZone) {
        return nutrition.daily(user, date, timeZone);
    }

    @Override
    public CalendarView calendar(UUID user, String month) {
        return nutrition.calendar(user, month);
    }

    @Override
    public MealView createMeal(UUID user, MealInput input) {
        return nutrition.createMeal(user, input);
    }

    @Override
    public MealView meal(UUID user, UUID id) {
        return nutrition.meal(user, id);
    }

    @Override
    public MealView updateMeal(UUID user, UUID id, MealInput input) {
        return nutrition.updateMeal(user, id, input);
    }

    @Override
    public void deleteMeal(UUID user, UUID id, Mutation input) {
        nutrition.deleteMeal(user, id, input);
    }

    @Override
    public List<TemplateView> templates(UUID user) {
        return nutrition.templates(user);
    }

    @Override
    public TemplateView template(UUID user, UUID id) {
        return nutrition.template(user, id);
    }

    @Override
    public TemplateView createTemplate(UUID user, TemplateInput input) {
        return nutrition.createTemplate(user, input);
    }

    @Override
    public TemplateView updateTemplate(UUID user, UUID id, TemplateInput input) {
        return nutrition.updateTemplate(user, id, input);
    }

    @Override
    public void deleteTemplate(UUID user, UUID id, Mutation input) {
        nutrition.deleteTemplate(user, id, input);
    }

    @Override
    public MealView logTemplate(UUID user, UUID id, TemplateLogInput input) {
        return nutrition.logTemplate(user, id, input);
    }

    @Override
    public WeightTrendView weightTrend(UUID user, int days, String timeZone) {
        return nutrition.weightTrend(user, days, timeZone);
    }

    @Override
    public WeightEntryView saveWeight(UUID user, LocalDate date, WeightInput input, String timeZone) {
        return nutrition.saveWeight(user, date, input, timeZone);
    }

    @Override
    public void deleteWeight(UUID user, LocalDate date, Mutation input) {
        nutrition.deleteWeight(user, date, input);
    }

    @Override
    public WeeklyMetabolismReportView latestWeeklyReport(UUID user, String timeZone) {
        return weeklyReports.latest(user, timeZone);
    }

    @Override
    public List<WeeklyMetabolismReportView> weeklyReports(UUID user, int limit) {
        return weeklyReports.history(user, limit);
    }

    @Override
    public WeeklyMetabolismReportView applyWeeklyReport(UUID user, UUID reportId, Mutation input) {
        return weeklyReports.apply(user, reportId, input);
    }

    @Override
    public WeeklyMetabolismReportView dismissWeeklyReport(UUID user, UUID reportId, Mutation input) {
        return weeklyReports.dismiss(user, reportId, input);
    }
}
