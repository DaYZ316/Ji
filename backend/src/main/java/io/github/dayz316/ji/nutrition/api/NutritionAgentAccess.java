package io.github.dayz316.ji.nutrition.api;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static io.github.dayz316.ji.nutrition.api.NutritionModels.*;

/**
 * Owner-scoped nutrition and body-metrics operations shared by manual UI and the AI agent.
 */
public interface NutritionAgentAccess {
    ProfileView profile(UUID user, String timeZone);

    ProfileView saveProfile(UUID user, ProfileInput input, String timeZone);

    DailyView daily(UUID user, LocalDate date, String timeZone);

    CalendarView calendar(UUID user, String month);

    MealView createMeal(UUID user, MealInput input);

    MealView meal(UUID user, UUID id);

    MealView updateMeal(UUID user, UUID id, MealInput input);

    void deleteMeal(UUID user, UUID id, Mutation input);

    List<TemplateView> templates(UUID user);

    TemplateView template(UUID user, UUID id);

    TemplateView createTemplate(UUID user, TemplateInput input);

    TemplateView updateTemplate(UUID user, UUID id, TemplateInput input);

    void deleteTemplate(UUID user, UUID id, Mutation input);

    MealView logTemplate(UUID user, UUID id, TemplateLogInput input);

    WeightTrendView weightTrend(UUID user, int days, String timeZone);

    WeightEntryView saveWeight(UUID user, LocalDate date, WeightInput input, String timeZone);

    void deleteWeight(UUID user, LocalDate date, Mutation input);

    WeeklyMetabolismReportView latestWeeklyReport(UUID user, String timeZone);

    List<WeeklyMetabolismReportView> weeklyReports(UUID user, int limit);

    WeeklyMetabolismReportView applyWeeklyReport(UUID user, UUID reportId, Mutation input);

    WeeklyMetabolismReportView dismissWeeklyReport(UUID user, UUID reportId, Mutation input);
}
