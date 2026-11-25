package io.github.dayz316.ji.acceptance;

import io.github.dayz316.ji.support.InfrastructureTestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.JsonNode;

import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneOffset;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;

@ActiveProfiles("dev")
class NutritionModuleTests extends InfrastructureTestSupport {
    @Test
    void profileMealsTemplatesAndIdempotencyStayOwnerScoped() throws Exception {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        YearMonth month = YearMonth.from(today);
        var owner = new Browser();
        owner.register();
        var other = new Browser();
        other.register();
        assertEquals(401, get("/api/v1/nutrition/daily?date=" + today + "&timeZone=UTC").statusCode());

        var profile = json(owner.send("GET", "/nutrition/profile", null, false));
        assertEquals(0, profile.get("version").asLong());
        assertTrue(profile.get("recommendation").get("caloriesKcal").asInt() >= 1200);

        var savedProfile = owner.send("PUT", "/nutrition/profile", profileInput(0), true);
        assertEquals(200, savedProfile.statusCode(), savedProfile.body());
        assertEquals(1, json(savedProfile).get("version").asLong());
        assertEquals(409, owner.send("PUT", "/nutrition/profile", profileInput(0), true).statusCode());

        var create = mealInput(today, Instant.now(), 0, true);
        var created = owner.send("POST", "/nutrition/meals", create, true);
        assertEquals(201, created.statusCode(), created.body());
        var meal = json(created);
        String mealId = meal.get("id").asString();
        assertEquals(232, meal.get("totals").get("caloriesKcal").asInt());
        assertEquals(1, meal.get("version").asLong());
        assertFalse(meal.get("templateId").isNull());
        assertEquals(mealId, json(owner.send("POST", "/nutrition/meals", create, true)).get("id").asString());
        var otherDeletion = new HashMap<String, Object>();
        otherDeletion.put("operationId", UUID.randomUUID().toString());
        otherDeletion.put("occurredAt", Instant.now().toString());
        otherDeletion.put("version", 1);
        assertEquals(404, other.send("DELETE", "/nutrition/meals/" + mealId, otherDeletion, true).statusCode());

        var daily = json(owner.send("GET",
            "/nutrition/daily?date=" + today + "&timeZone=UTC", null, false));
        assertEquals(232, daily.get("consumed").get("caloriesKcal").asInt());
        assertEquals("NONE", daily.get("bonus").get("level").asString());
        assertEquals(1, daily.get("meals").size());

        var update = mealInput(today, Instant.now(), 1, false);
        var updated = owner.send("PUT", "/nutrition/meals/" + mealId, update, true);
        assertEquals(200, updated.statusCode(), updated.body());
        assertEquals(2, json(updated).get("version").asLong());
        // Idempotent replay with the same operationId and payload returns 200.
        var updateReplay = owner.send("PUT", "/nutrition/meals/" + mealId, update, true);
        assertEquals(200, updateReplay.statusCode(), updateReplay.body());
        assertEquals(2, json(updateReplay).get("version").asLong());
        // Reusing an operationId with a mutated payload rejects with NUTRITION_OPERATION_CONFLICT.
        var conflictedUpdate = new HashMap<>(update);
        conflictedUpdate.put("title", "篡改标题");
        conflictedUpdate.put("version", 2);
        var conflictResp = owner.send("PUT", "/nutrition/meals/" + mealId, conflictedUpdate, true);
        assertEquals(409, conflictResp.statusCode(), conflictResp.body());
        assertEquals("NUTRITION_OPERATION_CONFLICT", json(conflictResp).get("code").asString());
        // Fresh operationId with stale version returns 409.
        assertEquals(409, owner.send("PUT", "/nutrition/meals/" + mealId,
            mealInput(today, Instant.now(), 1, false), true).statusCode());

        var templates = json(owner.send("GET", "/nutrition/templates", null, false));
        assertEquals(1, templates.size());
        String templateId = templates.get(0).get("id").asString();
        // Reusing meal update's operationId against a different resource kind triggers conflict.
        var crossKind = templateInput("新名称", 1);
        crossKind.put("operationId", update.get("operationId"));
        var crossKindResp = owner.send("PUT", "/nutrition/templates/" + templateId, crossKind, true);
        assertEquals(409, crossKindResp.statusCode(), crossKindResp.body());
        assertEquals("NUTRITION_OPERATION_CONFLICT", json(crossKindResp).get("code").asString());

        var updatedTemplate = owner.send("PUT", "/nutrition/templates/" + templateId,
            templateInput("常吃米饭升级", 1), true);
        assertEquals(200, updatedTemplate.statusCode(), updatedTemplate.body());
        assertEquals(2, json(updatedTemplate).get("version").asLong());
        assertEquals(409, owner.send("PUT", "/nutrition/templates/" + templateId,
            templateInput("过期更新", 1), true).statusCode());

        var logged = owner.send("POST", "/nutrition/templates/" + templateId + "/log", templateLogInput(today), true);
        assertEquals(201, logged.statusCode(), logged.body());
        assertEquals("TEMPLATE", json(logged).get("source").asString());

        var calendar = json(owner.send("GET", "/nutrition/calendar?month=" + month, null, false));
        assertEquals(2, calendar.get("days").get(0).get("mealCount").asInt());

        var deletion = new HashMap<String, Object>();
        deletion.put("operationId", UUID.randomUUID().toString());
        deletion.put("occurredAt", Instant.now().toString());
        deletion.put("version", 2);
        assertEquals(204, owner.send("DELETE", "/nutrition/meals/" + mealId, deletion, true).statusCode());
        assertEquals(1, json(owner.send("GET",
            "/nutrition/daily?date=" + today + "&timeZone=UTC", null, false)).get("meals").size());

        // Creating, updating, and deleting a meal with a future eatenAt succeeds.
        Instant futureEatenAt = Instant.now().plusSeconds(3600);
        var futureCreated = owner.send("POST", "/nutrition/meals",
            mealInput(today, futureEatenAt, 0, false), true);
        assertEquals(201, futureCreated.statusCode(), futureCreated.body());
        String futureId = json(futureCreated).get("id").asString();
        var futureUpdated = owner.send("PUT", "/nutrition/meals/" + futureId,
            mealInput(today, futureEatenAt.plusSeconds(300), 1, false), true);
        assertEquals(200, futureUpdated.statusCode(), futureUpdated.body());
        assertEquals(2, json(futureUpdated).get("version").asLong());
        var futureDelete = new HashMap<String, Object>();
        futureDelete.put("operationId", UUID.randomUUID().toString());
        futureDelete.put("occurredAt", Instant.now().toString());
        futureDelete.put("version", 2);
        assertEquals(204, owner.send("DELETE", "/nutrition/meals/" + futureId, futureDelete, true).statusCode());

        // Logging the template bumps its use count and version, so delete the current version.
        var tplDelete = new HashMap<String, Object>();
        tplDelete.put("operationId", UUID.randomUUID().toString());
        tplDelete.put("occurredAt", Instant.now().toString());
        tplDelete.put("version", 3);
        assertEquals(204, owner.send("DELETE", "/nutrition/templates/" + templateId, tplDelete, true).statusCode());
        assertEquals(0, json(owner.send("GET", "/nutrition/templates", null, false)).size());
    }

    @Test
    void trainingBonusAndPostWorkoutSuggestionsTrackWorkoutCompletion() throws Exception {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        var owner = new Browser();
        owner.register();

        var exerciseBody = new HashMap<String, Object>();
        exerciseBody.put("name", "饮食联动深蹲");
        exerciseBody.put("aliases", List.of());
        exerciseBody.put("primaryMuscles", List.of("QUADRICEPS"));
        exerciseBody.put("secondaryMuscles", List.of());
        exerciseBody.put("equipment", List.of("BARBELL"));
        exerciseBody.put("category", "STRENGTH");
        exerciseBody.put("recordType", "WEIGHT_REPS");
        exerciseBody.put("instructions", "深蹲教学");
        var exerciseResp = owner.send("POST", "/exercises", exerciseBody, true);
        assertEquals(201, exerciseResp.statusCode(), exerciseResp.body());
        String exerciseId = json(exerciseResp).get("id").asString();

        var targetSet = new HashMap<String, Object>();
        targetSet.put("values", Map.of("reps", 8, "weight", 80));
        targetSet.put("restSeconds", 90);
        var planItem = new HashMap<String, Object>();
        planItem.put("exerciseId", exerciseId);
        planItem.put("recordType", "WEIGHT_REPS");
        planItem.put("restSeconds", 90);
        planItem.put("notes", "");
        planItem.put("sets", List.of(targetSet));
        var planBody = new HashMap<String, Object>();
        planBody.put("operationId", UUID.randomUUID().toString());
        planBody.put("occurredAt", Instant.now().toString());
        planBody.put("version", 0);
        planBody.put("name", "腿部联动计划");
        planBody.put("notes", "");
        planBody.put("exercises", List.of(planItem));
        var planResp = owner.send("POST", "/training-plans", planBody, true);
        assertEquals(201, planResp.statusCode(), planResp.body());
        var plan = json(planResp);
        String planId = plan.get("id").asString();
        long planVersion = plan.get("version").asLong();

        Instant t0 = Instant.now().minusSeconds(60);
        var startResp = owner.send("POST", "/workouts", Map.of(
            "operationId", UUID.randomUUID().toString(),
            "occurredAt", t0.toString(),
            "planId", planId,
            "planVersion", planVersion
        ), true);
        assertEquals(201, startResp.statusCode(), startResp.body());
        var session = json(startResp);
        String workoutId = session.get("id").asString();
        String setId = session.get("exercises").get(0).get("sets").get(0).get("id").asString();
        long version = session.get("version").asLong();

        // Open workout -> 400
        assertEquals(400, owner.send("GET",
            "/nutrition/workouts/" + workoutId + "/post-workout-suggestion?timeZone=UTC", null, false).statusCode());

        // Complete a working set and finish the workout
        var cmd1 = workoutCommand(version, t0.plusSeconds(5), "START_SET", setId, null);
        version = json(assertStatus(200, owner.send("POST", "/workouts/" + workoutId + "/commands", cmd1, true))).get("version").asLong();
        var cmd2 = workoutCommand(version, t0.plusSeconds(20), "COMPLETE_SET", setId, Map.of("reps", 8, "weight", 80));
        version = json(assertStatus(200, owner.send("POST", "/workouts/" + workoutId + "/commands", cmd2, true))).get("version").asLong();
        var cmd3 = workoutCommand(version, t0.plusSeconds(30), "FINISH", null, null);
        assertStatus(200, owner.send("POST", "/workouts/" + workoutId + "/commands", cmd3, true));

        var daily = json(owner.send("GET", "/nutrition/daily?date=" + today + "&timeZone=UTC", null, false));
        assertNotEquals("NONE", daily.get("bonus").get("level").asString());
        assertTrue(daily.get("bonus").get("caloriesKcal").asInt() > 0);

        var suggestionResp = assertStatus(200, owner.send("GET",
            "/nutrition/workouts/" + workoutId + "/post-workout-suggestion?timeZone=UTC", null, false));
        var suggestion = json(suggestionResp);
        assertFalse(suggestion.get("recorded").asBoolean());
        assertTrue(suggestion.get("suggested").get("caloriesKcal").asInt() > 0);
        assertTrue(suggestion.get("presets").size() >= 2);

        // Log post-workout meal referencing workoutId -> recorded flips to true
        var refuelMeal = mealInput(today, Instant.now(), 0, false);
        refuelMeal.put("mealType", "POST_WORKOUT");
        refuelMeal.put("source", "POST_WORKOUT_PRESET");
        refuelMeal.put("workoutId", workoutId);
        assertStatus(201, owner.send("POST", "/nutrition/meals", refuelMeal, true));

        var afterSuggestion = json(assertStatus(200, owner.send("GET",
            "/nutrition/workouts/" + workoutId + "/post-workout-suggestion?timeZone=UTC", null, false)));
        assertTrue(afterSuggestion.get("recorded").asBoolean());

        // Abandoned workout -> 400
        Instant t1 = Instant.now().minusSeconds(10);
        var secondStart = json(assertStatus(201, owner.send("POST", "/workouts", Map.of(
            "operationId", UUID.randomUUID().toString(),
            "occurredAt", t1.toString(),
            "planId", planId,
            "planVersion", planVersion
        ), true)));
        String abandonedId = secondStart.get("id").asString();
        assertStatus(200, owner.send("POST", "/workouts/" + abandonedId + "/commands",
            workoutCommand(secondStart.get("version").asLong(), t1.plusSeconds(2), "ABANDON", null, null), true));
        assertEquals(400, owner.send("GET",
            "/nutrition/workouts/" + abandonedId + "/post-workout-suggestion?timeZone=UTC", null, false).statusCode());
    }

    @Test
    void weightEntriesDriveTrendAdaptiveTdeeAndProfileSync() throws Exception {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        var owner = new Browser();
        owner.register();
        var other = new Browser();
        other.register();
        assertEquals(401, get("/api/v1/nutrition/weights?days=90&timeZone=UTC").statusCode());

        var empty = json(assertStatus(200, owner.send("GET", "/nutrition/weights?days=90&timeZone=UTC", null, false)));
        assertEquals(0, empty.get("points").size());
        assertEquals("INSUFFICIENT_DATA", empty.get("adaptiveTdee").get("status").asString());
        assertTrue(empty.get("profileWeightKg").isNull());

        var first = weightInput(70.0, 0, "晨起空腹");
        var created = assertStatus(200, owner.send("PUT", "/nutrition/weights/" + today + "?timeZone=UTC", first, true));
        assertEquals(1, json(created).get("version").asLong());
        assertEquals(70.0, json(created).get("trendWeightKg").asDouble(), 0.0001);
        // Same operationId and payload replay returns the current entry without a new version.
        var replay = assertStatus(200, owner.send("PUT", "/nutrition/weights/" + today + "?timeZone=UTC", first, true));
        assertEquals(1, json(replay).get("version").asLong());
        var tampered = new HashMap<>(first);
        tampered.put("weightKg", 72.0);
        var conflict = owner.send("PUT", "/nutrition/weights/" + today + "?timeZone=UTC", tampered, true);
        assertEquals(409, conflict.statusCode(), conflict.body());
        assertEquals("NUTRITION_OPERATION_CONFLICT", json(conflict).get("code").asString());
        assertEquals(409, owner.send("PUT", "/nutrition/weights/" + today + "?timeZone=UTC",
            weightInput(70.8, 0, null), true).statusCode());
        var updated = assertStatus(200, owner.send("PUT", "/nutrition/weights/" + today + "?timeZone=UTC",
            weightInput(70.5, 1, null), true));
        assertEquals(2, json(updated).get("version").asLong());

        // Saving the latest date syncs user_profile.weight_kg, visible through profileWeightKg.
        var afterSave = json(owner.send("GET", "/nutrition/weights?days=90&timeZone=UTC", null, false));
        assertEquals(70.5, afterSave.get("profileWeightKg").asDouble(), 0.0001);

        // Backfilling an older date keeps the latest weight and seeds the EMA trend.
        assertStatus(200, owner.send("PUT", "/nutrition/weights/" + today.minusDays(1) + "?timeZone=UTC",
            weightInput(71.0, 0, null), true));
        var trend = json(owner.send("GET", "/nutrition/weights?days=90&timeZone=UTC", null, false));
        assertEquals(70.5, trend.get("profileWeightKg").asDouble(), 0.0001);
        assertEquals(2, trend.get("points").size());
        assertEquals(70.9, trend.get("latestTrendWeightKg").asDouble(), 0.0001);
        assertEquals(70.5, trend.get("todayEntry").get("weightKg").asDouble(), 0.0001);

        var daily = json(owner.send("GET", "/nutrition/daily?date=" + today + "&timeZone=UTC", null, false));
        assertEquals(70.5, daily.get("weightEntry").get("weightKg").asDouble(), 0.0001);
        assertEquals(70.9, daily.get("weightEntry").get("trendWeightKg").asDouble(), 0.0001);
        assertEquals(70.9, daily.get("latestTrendWeightKg").asDouble(), 0.0001);
        assertEquals(70.5, daily.get("profileWeightKg").asDouble(), 0.0001);

        // Entries stay owner-scoped.
        assertEquals(0, json(other.send("GET", "/nutrition/weights?days=90&timeZone=UTC", null, false)).get("points").size());
        assertEquals(404, other.send("DELETE", "/nutrition/weights/" + today, mutation(2), true).statusCode());

        // Validation: weight bounds, date floor, tomorrow-only future limit and window bounds.
        assertEquals(400, owner.send("PUT", "/nutrition/weights/" + today + "?timeZone=UTC",
            weightInput(19.9, 2, null), true).statusCode());
        assertEquals(400, owner.send("PUT", "/nutrition/weights/1999-12-31?timeZone=UTC",
            weightInput(70.0, 0, null), true).statusCode());
        assertEquals(400, owner.send("PUT", "/nutrition/weights/" + today.plusDays(2) + "?timeZone=UTC",
            weightInput(70.0, 0, null), true).statusCode());
        assertEquals(400, owner.send("GET", "/nutrition/weights?days=6&timeZone=UTC", null, false).statusCode());
        assertEquals(400, owner.send("GET", "/nutrition/weights?days=366&timeZone=UTC", null, false).statusCode());

        // Tomorrow is allowed for pre-logging and becomes the synced latest weight.
        assertStatus(200, owner.send("PUT", "/nutrition/weights/" + today.plusDays(1) + "?timeZone=UTC",
            weightInput(69.0, 0, null), true));
        var withTomorrow = json(owner.send("GET", "/nutrition/weights?days=90&timeZone=UTC", null, false));
        assertEquals(69.0, withTomorrow.get("profileWeightKg").asDouble(), 0.0001);
        assertEquals(today.plusDays(1).toString(), withTomorrow.get("latestEntry").get("date").asString());
        assertTrue(withTomorrow.get("latestEntry").get("trendWeightKg").isNull());
        assertEquals(today.toString(), withTomorrow.get("todayEntry").get("date").asString());

        // Deleting the latest rolls the profile weight back to the remaining latest entry.
        assertEquals(204, owner.send("DELETE", "/nutrition/weights/" + today.plusDays(1), mutation(1), true).statusCode());
        assertEquals(70.5, json(owner.send("GET", "/nutrition/weights?days=90&timeZone=UTC", null, false))
            .get("profileWeightKg").asDouble(), 0.0001);
        assertEquals(204, owner.send("DELETE", "/nutrition/weights/" + today, mutation(2), true).statusCode());
        assertEquals(71.0, json(owner.send("GET", "/nutrition/weights?days=90&timeZone=UTC", null, false))
            .get("profileWeightKg").asDouble(), 0.0001);
        var afterDelete = json(owner.send("GET", "/nutrition/daily?date=" + today + "&timeZone=UTC", null, false));
        assertTrue(afterDelete.get("weightEntry").isNull());
        assertEquals(71.0, afterDelete.get("latestTrendWeightKg").asDouble(), 0.0001);
        assertEquals(204, owner.send("DELETE", "/nutrition/weights/" + today.minusDays(1), mutation(1), true).statusCode());
        var cleared = json(owner.send("GET", "/nutrition/weights?days=90&timeZone=UTC", null, false));
        assertEquals(0, cleared.get("points").size());
        assertEquals(71.0, cleared.get("profileWeightKg").asDouble(), 0.0001);

        // Enough valid meals plus spread weigh-ins unlock the adaptive TDEE.
        for (int i = 13; i >= 0; i--) {
            assertStatus(201, owner.send("POST", "/nutrition/meals",
                mealWithCalories(today.minusDays(i), 2000), true));
        }
        assertStatus(200, owner.send("PUT", "/nutrition/weights/" + today.minusDays(12) + "?timeZone=UTC",
            weightInput(70.0, 0, null), true));
        assertStatus(200, owner.send("PUT", "/nutrition/weights/" + today.minusDays(8) + "?timeZone=UTC",
            weightInput(69.8, 0, null), true));
        assertStatus(200, owner.send("PUT", "/nutrition/weights/" + today.minusDays(4) + "?timeZone=UTC",
            weightInput(69.5, 0, null), true));
        assertStatus(200, owner.send("PUT", "/nutrition/weights/" + today + "?timeZone=UTC",
            weightInput(69.2, 0, null), true));
        var ready = json(owner.send("GET", "/nutrition/weights?days=90&timeZone=UTC", null, false)).get("adaptiveTdee");
        assertEquals("READY", ready.get("status").asString());
        assertEquals("MEDIUM", ready.get("confidence").asString());
        assertEquals(14, ready.get("loggedMealDays").asInt());
        assertEquals(4, ready.get("weightEntries").asInt());
        assertEquals(12, ready.get("spanDays").asInt());
        assertEquals(2000, ready.get("averageIntakeKcal").asInt());
        assertTrue(ready.get("estimatedTdeeKcal").asInt() >= 1000 && ready.get("estimatedTdeeKcal").asInt() <= 6500);
        assertTrue(ready.get("recommendedTargets").get("caloriesKcal").asInt() >= 1200);
        assertEquals(3, ready.get("recommendedByGoal").size());
        assertEquals(ready.get("recommendedTargets").get("caloriesKcal").asInt(),
            ready.get("recommendedByGoal").get(ready.get("goal").asString()).get("caloriesKcal").asInt());
        var profileAdaptive = json(owner.send("GET", "/nutrition/profile?timeZone=UTC", null, false)).get("adaptiveTdee");
        assertEquals("READY", profileAdaptive.get("status").asString());

        // Body fat & circumferences can be logged even without weight, and EMA skips weightless rows.
        LocalDate measureOnlyDay = today.minusDays(2);
        var measureOnlyBody = new HashMap<String, Object>();
        measureOnlyBody.put("operationId", UUID.randomUUID().toString());
        measureOnlyBody.put("occurredAt", Instant.now().toString());
        measureOnlyBody.put("bodyFatPct", 16.5);
        measureOnlyBody.put("waistCm", 79.5);
        measureOnlyBody.put("chestCm", 98.0);
        measureOnlyBody.put("version", 0);
        assertStatus(200, owner.send("PUT", "/nutrition/weights/" + measureOnlyDay + "?timeZone=UTC", measureOnlyBody, true));

        var emptyMetrics = new HashMap<String, Object>();
        emptyMetrics.put("operationId", UUID.randomUUID().toString());
        emptyMetrics.put("occurredAt", Instant.now().toString());
        emptyMetrics.put("version", 0);
        assertEquals(400, owner.send("PUT", "/nutrition/weights/" + today.minusDays(3) + "?timeZone=UTC", emptyMetrics, true).statusCode());

        var withMeasurements = json(owner.send("GET", "/nutrition/weights?days=90&timeZone=UTC", null, false));
        assertEquals(16.5, withMeasurements.get("latestMeasurements").get("bodyFatPct").get("latest").asDouble(), 0.001);
        assertEquals(79.5, withMeasurements.get("latestMeasurements").get("waistCm").get("latest").asDouble(), 0.001);
        assertEquals(4, withMeasurements.get("adaptiveTdee").get("weightEntries").asInt());

        // Weekly metabolism report lazy materialization, idempotency, owner isolation & apply.
        assertEquals(401, get("/api/v1/nutrition/weekly-reports/latest").statusCode());
        var latestReport = json(assertStatus(200, owner.send("GET", "/nutrition/weekly-reports/latest?timeZone=UTC", null, false)));
        String reportId = latestReport.get("id").asString();
        assertEquals(reportId, json(assertStatus(200, owner.send("GET", "/nutrition/weekly-reports/latest?timeZone=UTC", null, false))).get("id").asString());
        assertEquals(1, json(assertStatus(200, owner.send("GET", "/nutrition/weekly-reports?limit=8", null, false))).size());
        assertEquals(404, other.send("POST", "/nutrition/weekly-reports/" + reportId + "/apply", mutation(1), true).statusCode());
        if ("READY".equals(latestReport.get("status").asString())) {
            var applied = json(assertStatus(200, owner.send("POST", "/nutrition/weekly-reports/" + reportId + "/apply", mutation(1), true)));
            assertFalse(applied.get("appliedAt").isNull());
            assertEquals(applied.get("recommendedTargets").get("caloriesKcal").asInt(),
                json(owner.send("GET", "/nutrition/profile?timeZone=UTC", null, false)).get("targetCaloriesKcal").asInt());
        } else {
            var dismissed = json(assertStatus(200, owner.send("POST", "/nutrition/weekly-reports/" + reportId + "/dismiss", mutation(1), true)));
            assertFalse(dismissed.get("dismissedAt").isNull());
        }
    }

    private static Map<String, Object> weightInput(double weightKg, long version, String notes) {
        var body = new HashMap<String, Object>();
        body.put("operationId", UUID.randomUUID().toString());
        body.put("occurredAt", Instant.now().toString());
        body.put("weightKg", weightKg);
        body.put("notes", notes);
        body.put("version", version);
        return body;
    }

    private static Map<String, Object> mutation(long version) {
        var body = new HashMap<String, Object>();
        body.put("operationId", UUID.randomUUID().toString());
        body.put("occurredAt", Instant.now().toString());
        body.put("version", version);
        return body;
    }

    private static Map<String, Object> mealWithCalories(LocalDate date, int calories) {
        var item = new HashMap<String, Object>();
        item.put("name", "自适应测试餐");
        item.put("estimatedGrams", 300);
        item.put("portionLabel", "1 份");
        item.put("caloriesKcal", calories);
        item.put("proteinG", 40);
        item.put("carbsG", 280);
        item.put("fatG", 80);
        item.put("baseCaloriesKcal", calories);
        item.put("baseFatG", 80);
        var body = new HashMap<String, Object>();
        body.put("operationId", UUID.randomUUID().toString());
        body.put("occurredAt", Instant.now().toString());
        body.put("mealDate", date.toString());
        body.put("mealType", "LUNCH");
        body.put("title", "自适应测试餐");
        body.put("oilLevel", "NORMAL");
        body.put("source", "MANUAL");
        body.put("confidence", null);
        body.put("rawInputSnapshot", null);
        body.put("workoutId", null);
        body.put("items", List.of(item));
        body.put("notes", "");
        body.put("eatenAt", Instant.now().toString());
        body.put("saveAsTemplate", false);
        body.put("templateName", "");
        body.put("version", 0);
        return body;
    }

    private static HttpResponse<String> assertStatus(int expected, HttpResponse<String> response) {
        assertEquals(expected, response.statusCode(), response.body());
        return response;
    }

    private static Map<String, Object> workoutCommand(long version, Instant occurredAt, String action, String setId,
                                                      Object values) {
        var cmd = new HashMap<String, Object>();
        cmd.put("operationId", UUID.randomUUID().toString());
        cmd.put("occurredAt", occurredAt.toString());
        cmd.put("version", version);
        cmd.put("action", action);
        if (setId != null) {
            cmd.put("setId", setId);
        }
        if (values != null) {
            cmd.put("values", values);
        }
        return cmd;
    }

    private static Map<String, Object> profileInput(long version) {
        var body = new HashMap<String, Object>();
        body.put("operationId", UUID.randomUUID().toString());
        body.put("occurredAt", Instant.now().toString());
        body.put("goal", "MAINTAIN");
        body.put("targetCaloriesKcal", 2200);
        body.put("targetProteinG", 150);
        body.put("targetCarbsG", 240);
        body.put("targetFatG", 65);
        body.put("trainingDayBonusEnabled", true);
        body.put("version", version);
        return body;
    }

    private static Map<String, Object> templateInput(String name, long version) {
        var item = new HashMap<String, Object>();
        item.put("name", "米饭");
        item.put("estimatedGrams", 200);
        item.put("portionLabel", "1 碗");
        item.put("caloriesKcal", 232);
        item.put("proteinG", 5);
        item.put("carbsG", 51.6);
        item.put("fatG", 0.6);
        item.put("baseCaloriesKcal", 232);
        item.put("baseFatG", 0.6);
        var body = new HashMap<String, Object>();
        body.put("operationId", UUID.randomUUID().toString());
        body.put("occurredAt", Instant.now().toString());
        body.put("name", name);
        body.put("defaultMealType", "LUNCH");
        body.put("oilLevel", "NORMAL");
        body.put("items", List.of(item));
        body.put("version", version);
        return body;
    }

    private static Map<String, Object> mealInput(LocalDate date, Instant eatenAt, long version, boolean saveAsTemplate) {
        var item = new HashMap<String, Object>();
        item.put("name", "米饭");
        item.put("estimatedGrams", 200);
        item.put("portionLabel", "1 碗");
        item.put("caloriesKcal", 232);
        item.put("proteinG", 5);
        item.put("carbsG", 51.6);
        item.put("fatG", 0.6);
        item.put("baseCaloriesKcal", 232);
        item.put("baseFatG", 0.6);
        var body = new HashMap<String, Object>();
        body.put("operationId", UUID.randomUUID().toString());
        body.put("occurredAt", Instant.now().toString());
        body.put("mealDate", date.toString());
        body.put("mealType", "LUNCH");
        body.put("title", "米饭");
        body.put("oilLevel", "NORMAL");
        body.put("source", "MANUAL");
        body.put("confidence", null);
        body.put("rawInputSnapshot", null);
        body.put("workoutId", null);
        body.put("items", List.of(item));
        body.put("notes", "");
        body.put("eatenAt", eatenAt.toString());
        body.put("saveAsTemplate", saveAsTemplate);
        body.put("templateName", saveAsTemplate ? "常吃米饭" : "");
        body.put("version", version);
        return body;
    }

    private static Map<String, Object> templateLogInput(LocalDate date) {
        var body = new HashMap<String, Object>();
        body.put("operationId", UUID.randomUUID().toString());
        body.put("occurredAt", Instant.now().toString());
        body.put("mealDate", date.toString());
        body.put("mealType", "DINNER");
        body.put("eatenAt", Instant.now().toString());
        body.put("saveAsTemplate", false);
        return body;
    }

    private class Browser {
        final CookieManager cookies = new CookieManager(null, CookiePolicy.ACCEPT_ALL);
        final HttpClient http = HttpClient.newBuilder().cookieHandler(cookies).connectTimeout(Duration.ofSeconds(5)).build();
        String access;

        void register() throws Exception {
            var response = send("POST", "/auth/register",
                Map.of("username", "nu_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12),
                    "password", "nutrition-password-123"), true);
            assertEquals(201, response.statusCode(), response.body());
            access = json(response).get("accessToken").asString();
        }

        HttpResponse<String> send(String method, String path, Object body, boolean csrf) throws Exception {
            var builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1" + path))
                .timeout(Duration.ofSeconds(30)).header("Accept-Language", "zh-CN");
            if (access != null) {
                builder.header("Authorization", "Bearer " + access);
            }
            if (csrf) {
                var token = json(send("GET", "/auth/csrf", null, false));
                builder.header(token.get("headerName").asString(), token.get("token").asString());
            }
            if (body != null) {
                builder.header("Content-Type", "application/json");
            }
            return http.send(builder.method(method, body == null
                    ? HttpRequest.BodyPublishers.noBody()
                    : HttpRequest.BodyPublishers.ofString(jsonMapper.writeValueAsString(body))).build(),
                HttpResponse.BodyHandlers.ofString());
        }
    }
}
