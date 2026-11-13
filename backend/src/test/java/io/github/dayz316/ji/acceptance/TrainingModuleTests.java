package io.github.dayz316.ji.acceptance;

import io.github.dayz316.ji.support.InfrastructureTestSupport;
import io.github.dayz316.ji.support.SqlStatementCounter;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.JsonNode;

import javax.sql.DataSource;
import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.*;
import java.util.concurrent.Executors;

import static org.junit.jupiter.api.Assertions.*;

@ActiveProfiles("dev")
@Import(SqlStatementCounter.Configuration.class)
class TrainingModuleTests extends InfrastructureTestSupport {
    private final Instant base = Instant.now().minusSeconds(600).truncatedTo(java.time.temporal.ChronoUnit.MILLIS);
    @Autowired
    DataSource dataSource;
    @Autowired
    SqlStatementCounter statements;
    @Autowired
    io.github.dayz316.ji.identity.internal.service.IdentityAdministration administration;

    @Test
    void completeTrainingPersistsActualRestPauseSnapshotsAndIdempotency() throws Exception {
        var a = new Browser();
        a.register();
        var b = new Browser();
        b.register();
        assertEquals(401, get("/api/v1/training-plans").statusCode());
        String exercise = a.exercise();
        var input = planInput(exercise, 2);
        var denied = a.send("POST", "/training-plans", input, false);
        assertEquals(403, denied.statusCode());
        var created = a.send("POST", "/training-plans", input, true);
        assertEquals(201, created.statusCode(), created.body());
        var plan = json(created);
        String planId = plan.get("id").asString();
        assertEquals(planId, json(a.send("POST", "/training-plans", input, true)).get("id").asString());
        assertEquals(404, b.send("GET", "/training-plans/" + planId, null, false).statusCode());
        var start = new HashMap<String, Object>(stamp(0, 1));
        start.remove("version");
        start.put("planId", planId);
        start.put("planVersion", 0);
        var began = a.send("POST", "/workouts", start, true);
        assertEquals(201, began.statusCode(), began.body());
        String id = json(began).get("id").asString();
        assertEquals(id, json(a.send("POST", "/workouts", start, true)).get("id").asString());
        var duplicate = new HashMap<>(start);
        duplicate.put("operationId", UUID.randomUUID());
        assertEquals(409, a.send("POST", "/workouts", duplicate, true).statusCode());
        assertEquals(404, b.send("GET", "/workouts/" + id, null, false).statusCode());
        var state = json(began);
        String first = set(state, 0).get("id").asString(), second = set(state, 1).get("id").asString();
        state = a.command(id, 0, 2, "START_SET", Map.of("setId", first));
        var completion = commandInput(1, 12, "COMPLETE_SET", Map.of("setId", first, "values", Map.of("reps", 7, "weight", 25)));
        state = a.commandBody(id, completion);
        assertEquals(1, state.get("rests").size());
        assertEquals(2, a.commandBody(id, completion).get("version").asInt());
        var altered = new HashMap<>(completion);
        altered.put("values", Map.of("reps", 9, "weight", 25));
        assertEquals(409, a.send("POST", "/workouts/" + id + "/commands", altered, true).statusCode());
        assertEquals(409, a.send("POST", "/workouts/" + id + "/commands", commandInput(1, 13, "PAUSE", Map.of()), true).statusCode());
        state = a.command(id, 2, 15, "PAUSE", Map.of());
        assertEquals("PAUSED", state.get("status").asString());
        assertEquals("PAUSED", json(a.send("GET", "/workouts/current", null, false)).get("status").asString());
        assertEquals(409, a.send("POST", "/workouts/" + id + "/commands", commandInput(3, 16, "START_SET", Map.of("setId", second)), true).statusCode());
        state = a.command(id, 3, 35, "RESUME", Map.of());
        state = a.command(id, 4, 47, "START_SET", Map.of("setId", second));
        assertEquals(15, state.get("rests").get(0).get("actualSeconds").asInt());
        assertEquals(10, state.get("rests").get(0).get("targetSeconds").asInt());
        state = a.command(id, 5, 57, "COMPLETE_SET", Map.of("setId", second, "values", Map.of("reps", 8, "weight", 27.5)));
        assertEquals(1, state.get("rests").size(), "Last set does not create another rest");
        state = a.command(id, 6, 58, "FINISH", Map.of());
        assertEquals("COMPLETED", state.get("status").asString());
        assertEquals(204, a.send("GET", "/workouts/current", null, false).statusCode());
        assertEquals(409, a.send("POST", "/workouts/" + id + "/commands", commandInput(7, 59, "NOTES", Map.of("notes", "改写历史")), true).statusCode());
        var edited = planInput(exercise, 1);
        edited.put("name", "后来改过的模板");
        edited.put("version", 0);
        assertEquals(200, a.send("PUT", "/training-plans/" + planId, edited, true).statusCode());
        var history = json(a.send("GET", "/workouts/" + id, null, false));
        assertEquals("训练模板", history.get("name").asString());
        assertEquals(2, history.get("exercises").get(0).get("sets").size());
        assertEquals(204, a.send("DELETE", "/training-plans/" + planId, stamp(1, 60), true).statusCode());
        assertTrue(json(a.send("GET", "/workouts/" + id, null, false)).get("planId").isNull());
        assertEquals(2, json(a.send("GET", "/workouts", null, false)).get("items").get(0).get("completedSets").asInt());
        statements.reset();
        var historyPage = json(a.send("GET", "/workouts", null, false));
        assertEquals(1, historyPage.get("items").size());
        // Two authentication lookups plus the history page and its one aggregate query.
        assertTrue(statements.count() <= 5, "history page should use at most five statements: " + statements.count());
    }

    @Test
    void completingSetsAllowsEmptyActualsAndKeepsExplicitClearsAndPlanTargets() throws Exception {
        var a = new Browser();
        a.register();
        String exercise = a.exercise();
        var input = planInput(exercise, 4);
        input.put("exercises", List.of(Map.of("exerciseId", exercise, "recordType", "WEIGHT_REPS", "restSeconds", 10, "notes", "",
            "sets", List.of(Map.of("values", Map.of("reps", 8, "weight", 20)), Map.of("values", Map.of()),
                Map.of("values", Map.of("reps", 8, "weight", 20)), Map.of("values", Map.of("reps", 8, "weight", 20))))));
        var plan = json(a.send("POST", "/training-plans", input, true));
        String planId = plan.get("id").asString();
        var start = new HashMap<String, Object>(stamp(0, 1));
        start.remove("version");
        start.put("planId", planId);
        start.put("planVersion", 0);
        var state = json(a.send("POST", "/workouts", start, true));
        String id = state.get("id").asString();
        long second = 2;
        for (int i = 0; i < 4; i++) {
            String setId = set(state, i).get("id").asString();
            state = a.command(id, state.get("version").asLong(), second++, "START_SET", Map.of("setId", setId));
            if (i == 2) {
                assertEquals(400, a.send("POST", "/workouts/" + id + "/commands", commandInput(state.get("version").asLong(), second, "COMPLETE_SET", Map.of("setId", setId, "values", Map.of("reps", 0))), true).statusCode());
                assertEquals(400, a.send("POST", "/workouts/" + id + "/commands", commandInput(state.get("version").asLong(), second, "COMPLETE_SET", Map.of("setId", setId, "values", Map.of("durationSeconds", 30))), true).statusCode());
            }
            Map<String, Object> fields = new HashMap<>();
            fields.put("setId", setId);
            if (i == 0) fields.put("values", Map.of("reps", 8, "weight", 20));
            if (i == 1) fields.put("values", Map.of());
            if (i == 2) fields.put("values", Map.of("reps", 6));
            var completion = commandInput(state.get("version").asLong(), second++, "COMPLETE_SET", fields);
            state = a.commandBody(id, completion);
            assertEquals(state.get("version").asLong(), a.commandBody(id, completion).get("version").asLong());
            assertEquals("COMPLETED", set(state, i).get("status").asString());
            if (i == 1) assertTrue(set(state, i).get("target").get("weight").isNull());
            else assertEquals(20, set(state, i).get("target").get("weight").asInt());
            if (i > 0) assertTrue(set(state, i).get("actual").get("weight").isNull());
            if (i == 1 || i == 3) assertTrue(set(state, i).get("actual").get("reps").isNull());
        }
        state = a.command(id, state.get("version").asLong(), second, "FINISH", Map.of());
        assertEquals("COMPLETED", state.get("status").asString());
        assertEquals(6, set(state, 2).get("actual").get("reps").asInt());
        assertEquals(4, json(a.send("GET", "/workouts", null, false)).get("items").get(0).get("completedSets").asInt());
        assertEquals(20, json(a.send("GET", "/training-plans/" + planId, null, false)).get("exercises").get(0).get("sets").get(0).get("values").get("weight").asInt());
    }

    @Test
    void limitsAreEnforcedAcrossConcurrentRequestsAndCopies() throws Exception {
        var a = new Browser();
        a.register();
        String exercise = a.exercise();
        var over = planInput(exercise, 31);
        assertEquals(400, a.send("POST", "/training-plans", over, true).statusCode());
        var fifty = planInput(exercise, 1);
        var item = ((List<?>) fifty.get("exercises")).getFirst();
        fifty.put("exercises", Collections.nCopies(50, item));
        var accepted = a.send("POST", "/training-plans", fifty, true);
        assertEquals(201, accepted.statusCode(), accepted.body());
        var fiftyOne = new HashMap<>(fifty);
        fiftyOne.put("operationId", UUID.randomUUID());
        fiftyOne.put("exercises", Collections.nCopies(51, item));
        assertEquals(400, a.send("POST", "/training-plans", fiftyOne, true).statusCode());
        for (int i = 0; i < 8; i++)
            assertEquals(201, a.send("POST", "/training-plans", planInput(exercise, 1), true).statusCode());
        a.freezeCsrf();
        try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            var one = executor.submit(() -> a.send("POST", "/training-plans", planInput(exercise, 1), true).statusCode());
            var two = executor.submit(() -> a.send("POST", "/training-plans", planInput(exercise, 1), true).statusCode());
            assertEquals(Set.of(201, 409), Set.of(one.get(), two.get()));
        }
        a.fixedCsrfHeader = null;
        a.fixedCsrfToken = null;
        String planId = json(accepted).get("id").asString();
        var copy = a.send("POST", "/training-plans/" + planId + "/copy", stamp(0, 70), true);
        assertEquals(409, copy.statusCode(), copy.body());
        assertEquals(10, json(a.send("GET", "/training-plans", null, false)).size());
        statements.reset();
        assertEquals(10, json(a.send("GET", "/training-plans", null, false)).size());
        // Two authentication lookups plus plan rows and the grouped action count.
        assertTrue(statements.count() <= 4, "plan summaries should use at most four statements: " + statements.count());
    }

    @Test
    void sourceLinksSurviveEditsFurtherCopiesAndWithdrawalWithoutExposingDrafts() throws Exception {
        var a = new Browser();
        a.register();
        var b = new Browser();
        b.register();
        String official = json(a.send("GET", "/exercises?view=OFFICIAL", null, false)).get("items").get(0).get("id").asString();
        assertEquals(404, a.send("PUT", "/exercises/" + official, ExerciseLibraryTests.input("篡改官方"), true).statusCode());
        var input = ExerciseLibraryTests.input("个人复制");
        input.put("copiedFromId", official);
        var copied = a.send("POST", "/exercises", input, true);
        assertEquals(201, copied.statusCode(), copied.body());
        String id = json(copied).get("id").asString();
        assertEquals(official, json(copied).get("provenance").get("officialSourceId").asString());
        assertEquals(200, a.send("PUT", "/exercises/" + id, ExerciseLibraryTests.input("改名后的个人动作"), true).statusCode());
        assertEquals(official, json(a.send("GET", "/exercises/" + id + "/source", null, false)).get("id").asString());
        assertEquals(404, b.send("PUT", "/exercises/" + id, ExerciseLibraryTests.input("越权"), true).statusCode());
        assertEquals(404, b.send("GET", "/exercises/" + id + "/source", null, false).statusCode());
        input.put("copiedFromId", id);
        var again = json(a.send("POST", "/exercises", input, true));
        assertEquals(id, again.get("provenance").get("copiedFromId").asString());
        assertEquals(official, again.get("provenance").get("officialSourceId").asString());
        var admin = new Browser();
        admin.register();
        administration.promote(admin.id);
        assertEquals(200, admin.send("PUT", "/admin/exercises/" + official + "/status", Map.of("status", "ARCHIVED"), true).statusCode());
        var source = json(a.send("GET", "/exercises/" + id + "/source", null, false));
        assertEquals("ARCHIVED", source.get("status").asString());
        assertNull(source.get("instructions"));
        assertEquals(404, a.send("GET", "/exercises/" + official, null, false).statusCode());
        // Restore the shared seed so other acceptance tests are independent.
        assertEquals(200, admin.send("PUT", "/admin/exercises/" + official + "/status", Map.of("status", "ACTIVE"), true).statusCode());
    }

    @Test
    void temporaryChangesPauseEarlyEndAndAbandonNeverChangeThePlan() throws Exception {
        var a = new Browser();
        a.register();
        String exercise = a.exercise();
        var p = json(a.send("POST", "/training-plans", planInput(exercise, 1), true));
        String planId = p.get("id").asString();
        var start = new HashMap<String, Object>(stamp(0, 1));
        start.remove("version");
        start.put("planId", planId);
        start.put("planVersion", 0);
        var state = json(a.send("POST", "/workouts", start, true));
        String id = state.get("id").asString();
        String entry = state.get("exercises").get(0).get("id").asString();
        state = a.command(id, 0, 2, "ADD_SET", Map.of("exerciseId", entry, "target", Map.of("values", Map.of())));
        assertEquals(2, state.get("exercises").get(0).get("sets").size());
        assertEquals(1, json(a.send("GET", "/training-plans/" + planId, null, false)).get("exercises").get(0).get("sets").size());
        state = a.command(id, 1, 3, "REMOVE_SET", Map.of("setId", set(state, 1).get("id").asString()));
        state = a.command(id, 2, 4, "START_SET", Map.of("setId", set(state, 0).get("id").asString()));
        state = a.command(id, 3, 5, "PAUSE", Map.of());
        state = a.command(id, 4, 8, "END_EARLY", Map.of());
        assertEquals("ENDED_EARLY", state.get("status").asString());
        assertEquals("UNFINISHED", set(state, 0).get("status").asString());
        assertFalse(state.get("pauses").get(0).get("endedAt").isNull());
        start.put("operationId", UUID.randomUUID());
        start.put("occurredAt", base.plusSeconds(9).toString());
        state = json(a.send("POST", "/workouts", start, true));
        id = state.get("id").asString();
        state = a.command(id, 0, 10, "SKIP_EXERCISE", Map.of("exerciseId", state.get("exercises").get(0).get("id").asString()));
        assertEquals("SKIPPED", set(state, 0).get("status").asString());
        state = a.command(id, 1, 11, "ABANDON", Map.of());
        assertEquals("ABANDONED", state.get("status").asString());
    }

    @Test
    void deletingHistoryChecksOwnershipVersionAndStateAndCascadesOnlyTheWorkout() throws Exception {
        var a = new Browser();
        a.register();
        var b = new Browser();
        b.register();
        var plan = json(a.send("POST", "/training-plans", planInput(a.exercise(), 2), true));
        String planId = plan.get("id").asString();
        var start = new HashMap<String, Object>(stamp(0, 1));
        start.remove("version");
        start.put("planId", planId);
        start.put("planVersion", 0);
        var state = json(a.send("POST", "/workouts", start, true));
        String id = state.get("id").asString();
        assertEquals(409, a.send("DELETE", "/workouts/" + id, stamp(0, 2), true).statusCode());
        state = a.command(id, 0, 3, "PAUSE", Map.of());
        assertEquals(409, a.send("DELETE", "/workouts/" + id, stamp(1, 4), true).statusCode());
        state = a.command(id, 1, 5, "RESUME", Map.of());
        state = a.command(id, 2, 6, "START_SET", Map.of("setId", set(state, 0).get("id").asString()));
        state = a.command(id, 3, 7, "COMPLETE_SET", Map.of("setId", set(state, 0).get("id").asString(), "values", Map.of("reps", 8, "weight", 20)));
        state = a.command(id, 4, 8, "PAUSE", Map.of());
        state = a.command(id, 5, 9, "END_EARLY", Map.of());
        assertFalse(state.get("rests").isEmpty());
        assertFalse(state.get("pauses").isEmpty());
        String entry = state.get("exercises").get(0).get("id").asString();
        assertEquals(403, a.send("DELETE", "/workouts/" + id, stamp(6, 10), false).statusCode());
        assertEquals(404, b.send("DELETE", "/workouts/" + id, stamp(6, 10), true).statusCode());
        assertEquals(409, a.send("DELETE", "/workouts/" + id, stamp(5, 10), true).statusCode());
        var deletion = stamp(6, 10);
        var removed = a.send("DELETE", "/workouts/" + id, deletion, true);
        assertEquals(204, removed.statusCode(), removed.body());
        assertEquals(204, a.send("DELETE", "/workouts/" + id, deletion, true).statusCode());
        var altered = new HashMap<>(deletion);
        altered.put("version", 7);
        assertEquals(409, a.send("DELETE", "/workouts/" + id, altered, true).statusCode());
        assertEquals(404, a.send("GET", "/workouts/" + id, null, false).statusCode());
        assertEquals(0, json(a.send("GET", "/workouts", null, false)).get("totalElements").asInt());
        assertEquals(200, a.send("GET", "/training-plans/" + planId, null, false).statusCode());
        try (var connection = dataSource.getConnection()) {
            for (String table : List.of("workout_exercise", "workout_rest", "workout_pause")) {
                try (var query = connection.prepareStatement("select count(*) from " + table + " where workout_id=?")) {
                    query.setObject(1, UUID.fromString(id));
                    try (var rows = query.executeQuery()) {
                        rows.next();
                        assertEquals(0, rows.getInt(1), table);
                    }
                }
            }
            try (var query = connection.prepareStatement("select count(*) from workout_set where workout_exercise_id=?")) {
                query.setObject(1, UUID.fromString(entry));
                try (var rows = query.executeQuery()) {
                    rows.next();
                    assertEquals(0, rows.getInt(1));
                }
            }
        }
        for (String action : List.of("FINISH", "ABANDON")) {
            start.put("operationId", UUID.randomUUID());
            start.put("occurredAt", base.plusSeconds(20).toString());
            state = json(a.send("POST", "/workouts", start, true));
            id = state.get("id").asString();
            long version = 0;
            if (action.equals("FINISH")) {
                state = a.command(id, 0, 21, "SKIP_EXERCISE", Map.of("exerciseId", state.get("exercises").get(0).get("id").asString()));
                version = 1;
            }
            state = a.command(id, version, 22, action, Map.of());
            assertEquals(204, a.send("DELETE", "/workouts/" + id, stamp(state.get("version").asLong(), 23), true).statusCode());
        }
    }

    @Test
    void calendarAggregatesWholeMonthsAndDayPagesWithoutLeakingOtherUsersOrOpenWorkouts() throws Exception {
        var a = new Browser();
        a.register();
        var b = new Browser();
        b.register();
        String month = "/workouts/calendar?month=2024-02&timeZone=Asia%2FShanghai";
        assertEquals(401, get("/api/v1" + month).statusCode());
        assertEquals(0, json(a.send("GET", month, null, false)).get("days").size());
        seedWorkout(a.id, "2024-01-31T15:59:59Z", 2);
        seedWorkout(a.id, "2024-01-31T16:00:00Z", 2);
        seedWorkout(a.id, "2024-02-28T15:59:59Z", 2);
        UUID completed = seedWorkout(a.id, "2024-02-28T16:00:00Z", 2);
        seedWorkout(a.id, "2024-02-29T10:00:00Z", 3);
        UUID abandoned = seedWorkout(a.id, "2024-02-29T15:59:59Z", 4);
        seedWorkout(a.id, "2024-02-29T16:00:00Z", 2);
        seedWorkout(a.id, "2024-02-29T12:00:00Z", 1);
        seedWorkout(b.id, "2024-02-29T10:00:00Z", 2);
        for (int i = 0; i < 12; i++) seedWorkout(a.id, "2024-02-29T03:00:" + String.format("%02d", i) + "Z", 2);
        try (var connection = dataSource.getConnection()) {
            UUID entry = UUID.randomUUID();
            try (var insert = connection.prepareStatement("insert into workout_exercise(id,workout_id,exercise_id,position,name,record_type,snapshot,rest_seconds) values(?,?,?,0,'历史动作',0,'{}',0)")) {
                insert.setObject(1, entry);
                insert.setObject(2, completed);
                insert.setObject(3, UUID.fromString(a.exercise()));
                insert.executeUpdate();
            }
            for (int i = 0; i < 3; i++)
                try (var insert = connection.prepareStatement("insert into workout_set(id,workout_exercise_id,position,status,rest_seconds) values(?,?,?,?,0)")) {
                    insert.setObject(1, UUID.randomUUID());
                    insert.setObject(2, entry);
                    insert.setInt(3, i);
                    insert.setInt(4, new int[]{2, 3, 0}[i]);
                    insert.executeUpdate();
                }
        }
        var calendar = json(a.send("GET", month, null, false));
        assertEquals("2024-02", calendar.get("month").asString());
        assertEquals("Asia/Shanghai", calendar.get("timeZone").asString());
        assertEquals(3, calendar.get("days").size());
        assertEquals("2024-02-01", calendar.get("days").get(0).get("date").asString());
        var day = calendar.get("days").get(2);
        assertEquals("2024-02-29", day.get("date").asString());
        assertEquals(15, day.get("recordCount").asInt());
        assertEquals(13, day.get("completed").asInt());
        assertEquals(1, day.get("endedEarly").asInt());
        assertEquals(1, day.get("abandoned").asInt());
        assertEquals(1, day.get("completedSets").asInt());
        String query = "/workouts?date=2024-02-29&timeZone=Asia%2FShanghai&size=10";
        var first = json(a.send("GET", query, null, false));
        var second = json(a.send("GET", query + "&page=1", null, false));
        assertEquals(15, first.get("totalElements").asInt());
        assertEquals(2, first.get("totalPages").asInt());
        assertEquals(10, first.get("items").size());
        assertEquals(5, second.get("items").size());
        assertEquals(abandoned.toString(), first.get("items").get(0).get("id").asString());
        assertEquals(19, json(a.send("GET", "/workouts", null, false)).get("totalElements").asInt());
        assertEquals(1, json(b.send("GET", query, null, false)).get("totalElements").asInt());
        assertEquals(204, a.send("DELETE", "/workouts/" + completed, stamp(0, 1), true).statusCode());
        day = json(a.send("GET", month, null, false)).get("days").get(2);
        assertEquals(14, day.get("recordCount").asInt());
        assertEquals(0, day.get("completedSets").asInt());
        assertEquals(14, json(a.send("GET", query, null, false)).get("totalElements").asInt());
        String emptyDay = "/workouts?date=2024-02-01&timeZone=Asia%2FShanghai";
        String only = json(a.send("GET", emptyDay, null, false)).get("items").get(0).get("id").asString();
        assertEquals(204, a.send("DELETE", "/workouts/" + only, stamp(0, 2), true).statusCode());
        assertEquals(0, json(a.send("GET", emptyDay, null, false)).get("totalElements").asInt());
        assertEquals(2, json(a.send("GET", month, null, false)).get("days").size());
    }

    @Test
    void historyDateBoundariesHandleDstRepeatedHoursAndYearChanges() throws Exception {
        var a = new Browser();
        a.register();
        for (String at : List.of("2024-03-10T04:59:59Z", "2024-03-10T05:00:00Z", "2024-03-11T03:59:59Z", "2024-03-11T04:00:00Z",
            "2024-11-03T03:59:59Z", "2024-11-03T04:00:00Z", "2024-11-03T05:30:00Z", "2024-11-03T06:30:00Z", "2024-11-04T04:59:59Z", "2024-11-04T05:00:00Z"))
            seedWorkout(a.id, at, 2);
        assertEquals(2, json(a.send("GET", "/workouts?date=2024-03-10&timeZone=America%2FNew_York", null, false)).get("totalElements").asInt());
        assertEquals(4, json(a.send("GET", "/workouts?date=2024-11-03&timeZone=America%2FNew_York", null, false)).get("totalElements").asInt());
        for (String month : List.of("2024-03", "2024-11")) {
            var days = json(a.send("GET", "/workouts/calendar?month=" + month + "&timeZone=America%2FNew_York", null, false)).get("days");
            assertEquals(3, days.size());
            assertEquals(month.equals("2024-03") ? 2 : 4, days.get(1).get("recordCount").asInt());
        }
        seedWorkout(a.id, "2024-12-31T15:59:59Z", 2);
        seedWorkout(a.id, "2024-12-31T16:00:00Z", 2);
        var january = json(a.send("GET", "/workouts/calendar?month=2025-01&timeZone=Asia%2FShanghai", null, false)).get("days");
        assertEquals(1, january.size());
        assertEquals("2025-01-01", january.get(0).get("date").asString());
    }

    @Test
    void calendarAndDayFiltersRejectInvalidOrIncompleteParameters() throws Exception {
        var a = new Browser();
        a.register();
        for (String query : List.of("/workouts/calendar", "/workouts/calendar?month=2024-13&timeZone=UTC",
            "/workouts/calendar?month=2024-2&timeZone=UTC", "/workouts/calendar?month=0000-01&timeZone=UTC",
            "/workouts/calendar?month=2024-02&timeZone=invalid", "/workouts/calendar?month=2024-02&timeZone=",
            "/workouts?date=2024-02-29", "/workouts?timeZone=UTC", "/workouts?date=2023-02-29&timeZone=UTC",
            "/workouts?date=2024-02-30&timeZone=UTC", "/workouts?date=2024-2-01&timeZone=UTC",
            "/workouts?date=2024-02-29&timeZone=invalid", "/workouts?date=2024-02-29&timeZone=UTC&page=-1")) {
            assertEquals(400, a.send("GET", query, null, false).statusCode(), query);
        }
    }

    private UUID seedWorkout(UUID user, String at, int status) throws Exception {
        UUID id = UUID.randomUUID();
        var start = Instant.parse(at);
        var end = status < 2 ? null : start.plusSeconds(7200);
        try (var connection = dataSource.getConnection(); var insert = connection.prepareStatement("insert into workout(id,user_id,name,status,started_at,ended_at,last_event_at,received_at) values(?,?,'月历记录',?,?,?,?,?)")) {
            insert.setObject(1, id);
            insert.setObject(2, user);
            insert.setInt(3, status);
            insert.setObject(4, start.atOffset(ZoneOffset.UTC));
            insert.setObject(5, end == null ? null : end.atOffset(ZoneOffset.UTC));
            insert.setObject(6, (end == null ? start : end).atOffset(ZoneOffset.UTC));
            insert.setObject(7, start.atOffset(ZoneOffset.UTC));
            insert.executeUpdate();
        }
        return id;
    }

    private Map<String, Object> stamp(long version, long second) {
        var body = new HashMap<String, Object>();
        body.put("operationId", UUID.randomUUID());
        body.put("occurredAt", base.plusSeconds(second).toString());
        body.put("version", version);
        return body;
    }

    private Map<String, Object> planInput(String exercise, int sets) {
        var body = stamp(0, 0);
        body.put("name", "训练模板");
        body.put("notes", "原模板备注");
        body.put("exercises", List.of(Map.of("exerciseId", exercise, "recordType", "WEIGHT_REPS", "restSeconds", 10, "notes", "",
            "sets", Collections.nCopies(sets, Map.of("values", Map.of("reps", 8, "weight", 20))))));
        return body;
    }

    private Map<String, Object> commandInput(long version, long second, String action, Map<String, Object> fields) {
        var body = stamp(version, second);
        body.put("action", action);
        body.putAll(fields);
        return body;
    }

    private JsonNode set(JsonNode session, int index) {
        return session.get("exercises").get(0).get("sets").get(index);
    }

    private class Browser {
        final CookieManager cookies = new CookieManager(null, CookiePolicy.ACCEPT_ALL);
        final HttpClient http = HttpClient.newBuilder().cookieHandler(cookies).connectTimeout(Duration.ofSeconds(5)).build();
        String access;
        UUID id;
        String fixedCsrfHeader, fixedCsrfToken;

        void freezeCsrf() throws Exception {
            var token = json(send("GET", "/auth/csrf", null, false));
            fixedCsrfHeader = token.get("headerName").asString();
            fixedCsrfToken = token.get("token").asString();
        }

        void register() throws Exception {
            var response = send("POST", "/auth/register", Map.of("username", "tr_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12), "password", "training-password-123"), true);
            assertEquals(201, response.statusCode(), response.body());
            access = json(response).get("accessToken").asString();
            id = UUID.fromString(json(send("GET", "/users/me", null, false)).get("id").asString());
        }

        String exercise() throws Exception {
            var response = send("POST", "/exercises", ExerciseLibraryTests.input("个人训练动作"), true);
            assertEquals(201, response.statusCode(), response.body());
            return json(response).get("id").asString();
        }

        HttpResponse<String> send(String method, String path, Object body, boolean csrf) throws Exception {
            var builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1" + path)).timeout(Duration.ofSeconds(30)).header("Accept-Language", "zh-CN");
            if (access != null) builder.header("Authorization", "Bearer " + access);
            if (csrf) {
                if (fixedCsrfToken != null) builder.header(fixedCsrfHeader, fixedCsrfToken);
                else {
                    var token = json(send("GET", "/auth/csrf", null, false));
                    builder.header(token.get("headerName").asString(), token.get("token").asString());
                }
            }
            if (body != null) builder.header("Content-Type", "application/json");
            return http.send(builder.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(jsonMapper.writeValueAsString(body))).build(), HttpResponse.BodyHandlers.ofString());
        }

        JsonNode command(String id, long version, long second, String action, Map<String, Object> fields) throws Exception {
            return commandBody(id, commandInput(version, second, action, fields));
        }

        JsonNode commandBody(String id, Map<String, Object> body) throws Exception {
            var response = send("POST", "/workouts/" + id + "/commands", body, true);
            assertEquals(200, response.statusCode(), response.body());
            return json(response);
        }
    }
}
