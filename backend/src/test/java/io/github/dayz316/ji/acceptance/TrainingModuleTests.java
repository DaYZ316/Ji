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
import java.time.LocalDate;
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

    @Test
    void setTypeRpePreviousCommandsSummaryStatsAndDailyBriefWorkEndToEnd() throws Exception {
        var a = new Browser();
        a.register();
        var b = new Browser();
        b.register();

        // Auth checks for new GET endpoints
        assertEquals(401, get("/api/v1/workouts/daily-brief").statusCode());
        assertEquals(401, get("/api/v1/workouts/stats/muscles").statusCode());
        assertEquals(401, get("/api/v1/workouts/" + UUID.randomUUID() + "/summary").statusCode());
        assertEquals(401, get("/api/v1/exercises/" + UUID.randomUUID() + "/stats").statusCode());

        String chestExercise = a.exercise("哑铃卧推", List.of("CHEST"), List.of("TRICEPS"));
        String backExercise = a.exercise("杠铃划船", List.of("BACK"), List.of("BICEPS"));
        String thirdExercise = a.exercise("高位下拉", List.of("BACK"), List.of());

        // Plan with setType & RPE + copy preservation
        var chestPlanInput = stamp(0, 0);
        chestPlanInput.put("name", "推日计划");
        chestPlanInput.put("notes", "");
        chestPlanInput.put("exercises", List.of(Map.of(
            "exerciseId", chestExercise, "recordType", "WEIGHT_REPS", "restSeconds", 90, "notes", "",
            "sets", List.of(
                Map.of("values", Map.of("reps", 10, "weight", 40), "setType", "WARMUP", "rpe", 6.0),
                Map.of("values", Map.of("reps", 8, "weight", 80), "setType", "NORMAL", "rpe", 8.5),
                Map.of("values", Map.of("reps", 8, "weight", 80), "setType", "FAILURE")
            ))));
        var createdPlan = a.send("POST", "/training-plans", chestPlanInput, true);
        assertEquals(201, createdPlan.statusCode(), createdPlan.body());
        var chestPlan = json(createdPlan);
        String chestPlanId = chestPlan.get("id").asString();
        assertEquals("WARMUP", chestPlan.get("exercises").get(0).get("sets").get(0).get("setType").asString());
        assertEquals(6.0, chestPlan.get("exercises").get(0).get("sets").get(0).get("rpe").asDouble(), 0.01);

        var copiedResp = a.send("POST", "/training-plans/" + chestPlanId + "/copy", stamp(0, 1), true);
        assertEquals(201, copiedResp.statusCode(), copiedResp.body());
        var copiedPlan = json(copiedResp);
        assertEquals("FAILURE", copiedPlan.get("exercises").get(0).get("sets").get(2).get("setType").asString());
        assertEquals(8.5, copiedPlan.get("exercises").get(0).get("sets").get(1).get("rpe").asDouble(), 0.01);

        var backPlanInput = stamp(0, 2);
        backPlanInput.put("name", "拉日计划");
        backPlanInput.put("notes", "");
        backPlanInput.put("exercises", List.of(Map.of(
            "exerciseId", backExercise, "recordType", "WEIGHT_REPS", "restSeconds", 90, "notes", "",
            "sets", List.of(Map.of("values", Map.of("reps", 8, "weight", 60))))));
        String backPlanId = json(a.send("POST", "/training-plans", backPlanInput, true)).get("id").asString();

        // Daily brief before any workout
        var initialBrief = json(a.send("GET", "/workouts/daily-brief?timeZone=UTC", null, false));
        assertTrue(initialBrief.get("activeWorkout").isNull());
        assertTrue(initialBrief.get("daysSinceLastWorkout").isNull());
        assertEquals("FIRST_PLAN", initialBrief.get("recommendedPlan").get("reasonCode").asString());
        assertFalse(initialBrief.get("briefText").asString().endsWith("。"));

        // Start Workout 1
        var start1 = new HashMap<String, Object>(stamp(0, 3));
        start1.remove("version");
        start1.put("planId", chestPlanId);
        start1.put("planVersion", 0);
        var w1 = json(a.send("POST", "/workouts", start1, true));
        String w1Id = w1.get("id").asString();
        assertEquals("WARMUP", set(w1, 0).get("setType").asString());
        assertTrue(set(w1, 0).get("rpe").isNull());

        // Daily brief while active
        var activeBrief = json(a.send("GET", "/workouts/daily-brief?timeZone=UTC", null, false));
        assertEquals(w1Id, activeBrief.get("activeWorkout").get("id").asString());

        // Validation: invalid RPE returns 400; SET_RPE on PENDING set returns 400
        String s0 = set(w1, 0).get("id").asString();
        String s1 = set(w1, 1).get("id").asString();
        String s2 = set(w1, 2).get("id").asString();
        assertEquals(400, a.send("POST", "/workouts/" + w1Id + "/commands",
            commandInput(w1.get("version").asLong(), 4, "SET_RPE", Map.of("setId", s0, "rpe", 8.0)), true).statusCode());
        assertEquals(400, a.send("POST", "/workouts/" + w1Id + "/commands",
            commandInput(w1.get("version").asLong(), 4, "SET_RPE", Map.of("setId", s0, "rpe", 4.5)), true).statusCode());
        assertEquals(400, a.send("POST", "/workouts/" + w1Id + "/commands",
            commandInput(w1.get("version").asLong(), 4, "SET_RPE", Map.of("setId", s0, "rpe", 10.5)), true).statusCode());

        // Complete s0 as WARMUP with heavier weight (120kg x 10) -> must be EXCLUDED from PRs, volume, e1RM, muscles!
        w1 = a.command(w1Id, w1.get("version").asLong(), 5, "START_SET", Map.of("setId", s0));
        w1 = a.command(w1Id, w1.get("version").asLong(), 6, "COMPLETE_SET",
            Map.of("setId", s0, "values", Map.of("reps", 10, "weight", 120), "rpe", 6.0));
        assertEquals(6.0, set(w1, 0).get("rpe").asDouble(), 0.01);

        // Complete s1 as NORMAL (80kg x 8, rpe 8.5), then toggle setType and clear/re-set RPE
        w1 = a.command(w1Id, w1.get("version").asLong(), 7, "START_SET", Map.of("setId", s1));
        w1 = a.command(w1Id, w1.get("version").asLong(), 8, "COMPLETE_SET",
            Map.of("setId", s1, "values", Map.of("reps", 8, "weight", 80), "rpe", 8.5));
        w1 = a.command(w1Id, w1.get("version").asLong(), 9, "SET_TYPE", Map.of("setId", s1, "setType", "DROP"));
        assertEquals("DROP", set(w1, 1).get("setType").asString());
        w1 = a.command(w1Id, w1.get("version").asLong(), 10, "SET_TYPE", Map.of("setId", s1, "setType", "NORMAL"));
        // Clear RPE with null then set back to 8.0
        var clearRpe = commandInput(w1.get("version").asLong(), 11, "SET_RPE", new HashMap<>());
        clearRpe.put("setId", s1);
        clearRpe.put("rpe", null);
        w1 = a.commandBody(w1Id, clearRpe);
        assertTrue(set(w1, 1).get("rpe").isNull());
        w1 = a.command(w1Id, w1.get("version").asLong(), 12, "SET_RPE", Map.of("setId", s1, "rpe", 8.0));
        assertEquals(8.0, set(w1, 1).get("rpe").asDouble(), 0.01);

        // ADJUST_REMAINING_SETS updates only PENDING set s2
        String w1ItemId = w1.get("exercises").get(0).get("id").asString();
        w1 = a.command(w1Id, w1.get("version").asLong(), 13, "ADJUST_REMAINING_SETS",
            Map.of("exerciseId", w1ItemId, "target", Map.of("values", Map.of("reps", 10, "weight", 75), "restSeconds", 120)));
        assertEquals(75, set(w1, 2).get("target").get("weight").asInt());
        assertEquals(120, set(w1, 2).get("restSeconds").asInt());
        assertEquals(80, set(w1, 1).get("target").get("weight").asInt());

        // Complete s2 with 75kg x 10 (volume 750 > 640, e1RM 75*(1+10/30)=100.0 vs 80*(1+8/30)=101.3)
        w1 = a.command(w1Id, w1.get("version").asLong(), 14, "START_SET", Map.of("setId", s2));
        w1 = a.command(w1Id, w1.get("version").asLong(), 15, "COMPLETE_SET",
            Map.of("setId", s2, "values", Map.of("reps", 10, "weight", 75)));
        // No PENDING sets left -> ADJUST_REMAINING_SETS returns 400
        assertEquals(400, a.send("POST", "/workouts/" + w1Id + "/commands",
            commandInput(w1.get("version").asLong(), 16, "ADJUST_REMAINING_SETS",
                Map.of("exerciseId", w1ItemId, "target", Map.of("values", Map.of("reps", 8, "weight", 70)))), true).statusCode());

        w1 = a.command(w1Id, w1.get("version").asLong(), 17, "FINISH", Map.of());
        assertEquals("COMPLETED", w1.get("status").asString());

        // Summary for Workout 1 (PRs ignore 120kg warmup; effectiveSets=2, completedSets=3, volume=640+750=1390)
        assertEquals(404, b.send("GET", "/workouts/" + w1Id + "/summary", null, false).statusCode());
        var report1 = json(a.send("GET", "/workouts/" + w1Id + "/summary", null, false));
        assertEquals(3, report1.get("completedSets").asInt());
        assertEquals(2, report1.get("effectiveSets").asInt());
        assertEquals(0, new java.math.BigDecimal("1390").compareTo(report1.get("totalVolumeKg").decimalValue()));
        assertEquals(3, report1.get("prs").size());
        var prs1 = new HashMap<String, JsonNode>();
        for (var pr : report1.get("prs")) {
            prs1.put(pr.get("kind").asString(), pr);
        }
        assertEquals(0, new java.math.BigDecimal("80").compareTo(prs1.get("MAX_WEIGHT").get("newValue").decimalValue()));
        assertEquals(0, new java.math.BigDecimal("101.3").compareTo(prs1.get("MAX_E1RM").get("newValue").decimalValue()));
        assertEquals(0, new java.math.BigDecimal("750").compareTo(prs1.get("MAX_SET_VOLUME").get("newValue").decimalValue()));
        assertEquals("CHEST", report1.get("muscleSets").get(0).get("muscle").asString());
        assertEquals(2, report1.get("muscleSets").get(0).get("primarySets").asInt());

        // Daily brief after Workout 1 -> recommends NEXT_ROTATION (拉日计划)
        var afterW1Brief = json(a.send("GET", "/workouts/daily-brief?timeZone=UTC", null, false));
        assertEquals(0, afterW1Brief.get("daysSinceLastWorkout").asInt());
        assertEquals(backPlanId, afterW1Brief.get("recommendedPlan").get("id").asString());
        assertEquals("NEXT_ROTATION", afterW1Brief.get("recommendedPlan").get("reasonCode").asString());

        // Start Workout 2 using chestPlan -> verify `previous` backfill & REPLACE_EXERCISE
        var start2 = new HashMap<String, Object>(stamp(0, 20));
        start2.remove("version");
        start2.put("planId", chestPlanId);
        start2.put("planVersion", 0);
        var w2 = json(a.send("POST", "/workouts", start2, true));
        String w2Id = w2.get("id").asString();
        assertEquals(120, set(w2, 0).get("previous").get("values").get("weight").asInt());
        assertEquals(80, set(w2, 1).get("previous").get("values").get("weight").asInt());
        assertEquals(8.0, set(w2, 1).get("previous").get("rpe").asDouble(), 0.01);
        assertEquals(75, set(w2, 2).get("previous").get("values").get("weight").asInt());

        // Add backExercise so we can test REPLACE_EXERCISE Case 1 (all PENDING) and Case 2 (partial completed + later shift)
        w2 = a.command(w2Id, w2.get("version").asLong(), 21, "ADD_EXERCISE", Map.of("exercise", Map.of(
            "exerciseId", backExercise, "recordType", "WEIGHT_REPS", "restSeconds", 90, "notes", "",
            "sets", List.of(Map.of("values", Map.of("reps", 10, "weight", 50))))));
        String addedItemId = w2.get("exercises").get(1).get("id").asString();
        // Case 1: replace all-PENDING item at position 1 with thirdExercise in-place
        w2 = a.command(w2Id, w2.get("version").asLong(), 22, "REPLACE_EXERCISE", Map.of(
            "exerciseId", addedItemId,
            "exercise", Map.of("exerciseId", thirdExercise, "recordType", "WEIGHT_REPS", "restSeconds", 60, "notes", "替换",
                "sets", List.of(Map.of("values", Map.of("reps", 12, "weight", 45))))));
        assertEquals(2, w2.get("exercises").size());
        assertEquals(thirdExercise, w2.get("exercises").get(1).get("exerciseId").asString());
        assertEquals(addedItemId, w2.get("exercises").get(1).get("id").asString());

        // Now complete set 0 of chestExercise (position 0) with PR weight 90 x 8 (beats 80, 101.3->114.0, 750->720 no PR on vol),
        // then REPLACE_EXERCISE Case 2 on position 0 -> skips remaining sets of chestExercise, shifts thirdExercise to pos 2, inserts backExercise at pos 1!
        String w2ChestItemId = w2.get("exercises").get(0).get("id").asString();
        String w2s0 = set(w2, 0).get("id").asString();
        w2 = a.command(w2Id, w2.get("version").asLong(), 23, "SET_TYPE", Map.of("setId", w2s0, "setType", "NORMAL"));
        w2 = a.command(w2Id, w2.get("version").asLong(), 24, "START_SET", Map.of("setId", w2s0));
        w2 = a.command(w2Id, w2.get("version").asLong(), 25, "COMPLETE_SET",
            Map.of("setId", w2s0, "values", Map.of("reps", 8, "weight", 90)));
        w2 = a.command(w2Id, w2.get("version").asLong(), 26, "REPLACE_EXERCISE", Map.of(
            "exerciseId", w2ChestItemId,
            "exercise", Map.of("exerciseId", backExercise, "recordType", "WEIGHT_REPS", "restSeconds", 90, "notes", "",
                "sets", List.of(Map.of("values", Map.of("reps", 10, "weight", 60))))));
        assertEquals(3, w2.get("exercises").size());
        assertEquals("SKIPPED", set(w2, 1).get("status").asString());
        assertEquals("SKIPPED", set(w2, 2).get("status").asString());
        assertEquals(backExercise, w2.get("exercises").get(1).get("exerciseId").asString());
        assertEquals(thirdExercise, w2.get("exercises").get(2).get("exerciseId").asString());

        // Skip remaining pending sets of items 1 & 2 and finish Workout 2
        w2 = a.command(w2Id, w2.get("version").asLong(), 27, "SKIP_EXERCISE",
            Map.of("exerciseId", w2.get("exercises").get(1).get("id").asString()));
        w2 = a.command(w2Id, w2.get("version").asLong(), 28, "SKIP_EXERCISE",
            Map.of("exerciseId", w2.get("exercises").get(2).get("id").asString()));
        w2 = a.command(w2Id, w2.get("version").asLong(), 29, "FINISH", Map.of());

        var report2 = json(a.send("GET", "/workouts/" + w2Id + "/summary", null, false));
        var prs2 = new HashMap<String, JsonNode>();
        for (var pr : report2.get("prs")) {
            prs2.put(pr.get("kind").asString(), pr);
        }
        assertEquals(2, prs2.size());
        assertEquals(0, new java.math.BigDecimal("80").compareTo(prs2.get("MAX_WEIGHT").get("previousValue").decimalValue()));
        assertEquals(0, new java.math.BigDecimal("90").compareTo(prs2.get("MAX_WEIGHT").get("newValue").decimalValue()));
        assertEquals(0, new java.math.BigDecimal("101.3").compareTo(prs2.get("MAX_E1RM").get("previousValue").decimalValue()));
        assertEquals(0, new java.math.BigDecimal("114.0").compareTo(prs2.get("MAX_E1RM").get("newValue").decimalValue()));

        // Exercise stats endpoint + access control + bounds check
        assertEquals(404, b.send("GET", "/exercises/" + chestExercise + "/stats", null, false).statusCode());
        assertEquals(400, a.send("GET", "/exercises/" + chestExercise + "/stats?days=3", null, false).statusCode());
        assertEquals(400, a.send("GET", "/exercises/" + chestExercise + "/stats?days=366", null, false).statusCode());
        var exStats = json(a.send("GET", "/exercises/" + chestExercise + "/stats?days=90", null, false));
        assertEquals(0, new java.math.BigDecimal("90").compareTo(exStats.get("bestWeight").decimalValue()));
        assertEquals(0, new java.math.BigDecimal("114.0").compareTo(exStats.get("bestE1rm").decimalValue()));
        assertEquals(0, new java.math.BigDecimal("750").compareTo(exStats.get("bestSetVolume").decimalValue()));
        assertEquals(3, exStats.get("totalEffectiveSets").asInt());
        assertEquals(2, exStats.get("e1rmTrend").size());
        assertEquals(0, new java.math.BigDecimal("101.3").compareTo(exStats.get("e1rmTrend").get(0).get("e1rm").decimalValue()));
        assertEquals(0, new java.math.BigDecimal("114.0").compareTo(exStats.get("e1rmTrend").get(1).get("e1rm").decimalValue()));
        assertEquals(4, exStats.get("recentSets").size());
        assertEquals("WARMUP", exStats.get("recentSets").get(3).get("setType").asString());

        // Muscle distribution endpoint + validation
        assertEquals(400, a.send("GET", "/workouts/stats/muscles?days=14&timeZone=UTC", null, false).statusCode());
        assertEquals(400, a.send("GET", "/workouts/stats/muscles?days=7&timeZone=invalid", null, false).statusCode());
        var muscleStats = json(a.send("GET", "/workouts/stats/muscles?days=7&timeZone=UTC", null, false));
        assertEquals(7, muscleStats.get("days").asInt());
        assertEquals(3, muscleStats.get("totalEffectiveSets").asInt());
        assertEquals(2, muscleStats.get("workoutCount").asInt());
        assertEquals("CHEST", muscleStats.get("muscles").get(0).get("muscle").asString());
        assertEquals(3, muscleStats.get("muscles").get(0).get("primarySets").asInt());
        assertEquals("TRICEPS", muscleStats.get("muscles").get(1).get("muscle").asString());
        assertEquals(3, muscleStats.get("muscles").get(1).get("secondarySets").asInt());

        // REPLACE_EXERCISE rejected when all sets are COMPLETED/SKIPPED, and ABANDONED workout has empty PRs
        var start3 = new HashMap<String, Object>(stamp(0, 30));
        start3.remove("version");
        start3.put("planId", backPlanId);
        start3.put("planVersion", 0);
        var w3 = json(a.send("POST", "/workouts", start3, true));
        String w3Id = w3.get("id").asString();
        String w3ItemId = w3.get("exercises").get(0).get("id").asString();
        String w3Set0 = set(w3, 0).get("id").asString();
        w3 = a.command(w3Id, w3.get("version").asLong(), 31, "START_SET", Map.of("setId", w3Set0));
        w3 = a.command(w3Id, w3.get("version").asLong(), 32, "COMPLETE_SET",
            Map.of("setId", w3Set0, "values", Map.of("reps", 12, "weight", 150)));
        assertEquals(400, a.send("POST", "/workouts/" + w3Id + "/commands",
            commandInput(w3.get("version").asLong(), 33, "REPLACE_EXERCISE", Map.of(
                "exerciseId", w3ItemId,
                "exercise", Map.of("exerciseId", thirdExercise, "recordType", "WEIGHT_REPS", "restSeconds", 60, "notes", "",
                    "sets", List.of(Map.of("values", Map.of("reps", 10, "weight", 40)))))), true).statusCode());
        w3 = a.command(w3Id, w3.get("version").asLong(), 34, "ABANDON", Map.of());
        assertEquals("ABANDONED", w3.get("status").asString());
        var abandonedReport = json(a.send("GET", "/workouts/" + w3Id + "/summary", null, false));
        assertTrue(abandonedReport.get("prs").isEmpty());

        // Verify daily-brief recovery statuses: CHEST trained just now -> FATIGUED, QUADRICEPS 40h ago -> RECOVERING, CALVES 90h ago -> FRESH
        String quadExercise = a.exercise("深蹲", List.of("QUADRICEPS"), List.of());
        String calfExercise = a.exercise("提踵", List.of("CALVES"), List.of());
        seedEffectiveMuscleSet(a.id, Instant.now().minus(Duration.ofHours(40)), quadExercise, "QUADRICEPS");
        seedEffectiveMuscleSet(a.id, Instant.now().minus(Duration.ofHours(90)), calfExercise, "CALVES");
        var recoveryBrief = json(a.send("GET", "/workouts/daily-brief?timeZone=UTC", null, false));
        var recoveryByMuscle = new HashMap<String, JsonNode>();
        for (var mr : recoveryBrief.get("muscleRecovery")) {
            recoveryByMuscle.put(mr.get("muscle").asString(), mr);
        }
        assertEquals("FATIGUED", recoveryByMuscle.get("CHEST").get("status").asString());
        assertEquals("RECOVERING", recoveryByMuscle.get("QUADRICEPS").get("status").asString());
        assertEquals("FRESH", recoveryByMuscle.get("CALVES").get("status").asString());
    }

    @Test
    void exerciseStatsUsesTimeZoneForTrendDatesAndValidatesTimeZone() throws Exception {
        var a = new Browser();
        a.register();
        String exerciseId = a.exercise("时区卧推", List.of("CHEST"), List.of());

        LocalDate utcDate = LocalDate.now(ZoneOffset.UTC).minusDays(2);
        Instant utcEvening = utcDate.atTime(18, 0).toInstant(ZoneOffset.UTC);
        seedEffectiveMuscleSet(a.id, utcEvening, exerciseId, "CHEST");

        assertEquals(400, a.send("GET", "/exercises/" + exerciseId + "/stats?days=7&timeZone=invalid", null, false).statusCode());

        var defaultStats = json(a.send("GET", "/exercises/" + exerciseId + "/stats?days=7", null, false));
        assertEquals(1, defaultStats.get("e1rmTrend").size());
        assertEquals(utcDate.toString(), defaultStats.get("e1rmTrend").get(0).get("date").asString());

        var blankTzStats = json(a.send("GET", "/exercises/" + exerciseId + "/stats?days=7&timeZone=", null, false));
        assertEquals(utcDate.toString(), blankTzStats.get("e1rmTrend").get(0).get("date").asString());

        var shanghaiStats = json(a.send("GET", "/exercises/" + exerciseId + "/stats?days=7&timeZone=Asia%2FShanghai", null, false));
        assertEquals(1, shanghaiStats.get("e1rmTrend").size());
        assertEquals(utcDate.plusDays(1).toString(), shanghaiStats.get("e1rmTrend").get(0).get("date").asString());
    }

    private void seedEffectiveMuscleSet(UUID user, Instant at, String exerciseId, String primaryMuscle) throws Exception {
        UUID workoutId = seedWorkout(user, at.toString(), 2);
        UUID entryId = UUID.randomUUID();
        String snapshot = "{\"primaryMuscles\":[\"" + primaryMuscle + "\"],\"secondaryMuscles\":[]}";
        try (var connection = dataSource.getConnection()) {
            try (var insert = connection.prepareStatement(
                "insert into workout_exercise(id,workout_id,exercise_id,position,name,record_type,snapshot,rest_seconds) values(?,?,?,0,'恢复测试',0,?,60)")) {
                insert.setObject(1, entryId);
                insert.setObject(2, workoutId);
                insert.setObject(3, UUID.fromString(exerciseId));
                insert.setString(4, snapshot);
                insert.executeUpdate();
            }
            try (var insert = connection.prepareStatement(
                "insert into workout_set(id,workout_exercise_id,position,status,reps,weight,rest_seconds,set_type,completed_at) values(?,?,0,2,8,50,60,0,?)")) {
                insert.setObject(1, UUID.randomUUID());
                insert.setObject(2, entryId);
                insert.setObject(3, at.plusSeconds(60).atOffset(ZoneOffset.UTC));
                insert.executeUpdate();
            }
        }
    }

    @Test
    void recentExercisesExcludeExercisesWithoutE1rmTrend() throws Exception {
        var a = new Browser();
        a.register();
        String weightedWithTrend = a.exercise("杠铃卧推", List.of("CHEST"), List.of("TRICEPS"));
        var bodyweightBody = ExerciseLibraryTests.input("弹力带外旋");
        bodyweightBody.put("recordType", "BODYWEIGHT_REPS");
        String bodyweight = json(a.send("POST", "/exercises", bodyweightBody, true)).get("id").asString();
        String warmupOnly = a.exercise("热身动作", List.of("SHOULDERS"), List.of());

        var planBody = stamp(0, 0);
        planBody.put("name", "趋势过滤测试");
        planBody.put("notes", "");
        planBody.put("exercises", List.of(
            Map.of("exerciseId", weightedWithTrend, "recordType", "WEIGHT_REPS", "restSeconds", 60, "notes", "",
                "sets", List.of(Map.of("values", Map.of("reps", 8, "weight", 60)))),
            Map.of("exerciseId", bodyweight, "recordType", "BODYWEIGHT_REPS", "restSeconds", 60, "notes", "",
                "sets", List.of(Map.of("values", Map.of("reps", 15)))),
            Map.of("exerciseId", warmupOnly, "recordType", "WEIGHT_REPS", "restSeconds", 60, "notes", "",
                "sets", List.of(Map.of("setType", "WARMUP", "values", Map.of("reps", 10, "weight", 20))))
        ));
        String planId = json(a.send("POST", "/training-plans", planBody, true)).get("id").asString();
        var start = new HashMap<String, Object>(stamp(0, 1));
        start.remove("version");
        start.put("planId", planId);
        start.put("planVersion", 0);
        var state = json(a.send("POST", "/workouts", start, true));
        String workoutId = state.get("id").asString();
        long second = 2;
        for (int i = 0; i < 3; i++) {
            String setId = state.get("exercises").get(i).get("sets").get(0).get("id").asString();
            state = a.command(workoutId, state.get("version").asLong(), second++, "START_SET", Map.of("setId", setId));
            Map<String, Object> values = i == 1 ? Map.of("reps", 15) : Map.of("reps", i == 0 ? 8 : 10, "weight", i == 0 ? 60 : 20);
            state = a.command(workoutId, state.get("version").asLong(), second++, "COMPLETE_SET", Map.of("setId", setId, "values", values));
        }
        a.command(workoutId, state.get("version").asLong(), second, "FINISH", Map.of());

        var recent = json(a.send("GET", "/exercises/recent?limit=6", null, false));
        assertEquals(1, recent.size());
        assertEquals(weightedWithTrend, recent.get(0).get("id").asString());
    }

    @Test
    void weeklyScheduleLifecyclePermissionsAndDailyBriefIntegration() throws Exception {
        var anon = new Browser();
        assertEquals(401, anon.send("GET", "/training-schedule?timeZone=UTC", null, false).statusCode());

        var a = new Browser();
        a.register();
        var b = new Browser();
        b.register();

        String aEx = a.exercise("深蹲", List.of("QUADRICEPS"), List.of("GLUTES"));
        String bEx = b.exercise("卧推", List.of("CHEST"), List.of());
        String aPlan = json(a.send("POST", "/training-plans", planInput(aEx, 2), true)).get("id").asString();
        String bPlan = json(b.send("POST", "/training-plans", planInput(bEx, 2), true)).get("id").asString();

        var initial = json(a.send("GET", "/training-schedule?timeZone=UTC", null, false));
        assertFalse(initial.get("exists").asBoolean());
        assertEquals(0L, initial.get("version").asLong());
        assertEquals(7, initial.get("days").size());
        int todayDow = initial.get("todayDayOfWeek").asInt();
        int restDow = (todayDow % 7) + 1;

        var days = new ArrayList<Map<String, Object>>();
        for (int dow = 1; dow <= 7; dow++) {
            if (dow == todayDow || dow == ((todayDow + 1) % 7) + 1) {
                var dayMap = new HashMap<String, Object>();
                dayMap.put("dayOfWeek", dow);
                dayMap.put("dayType", "TRAINING");
                dayMap.put("planId", aPlan);
                dayMap.put("label", "下肢日");
                dayMap.put("notes", "");
                days.add(dayMap);
            } else {
                var dayMap = new HashMap<String, Object>();
                dayMap.put("dayOfWeek", dow);
                dayMap.put("dayType", "REST");
                dayMap.put("planId", null);
                dayMap.put("label", "");
                dayMap.put("notes", "");
                days.add(dayMap);
            }
        }

        // Cross-user plan binding is rejected.
        var foreignBody = stamp(0, 1);
        foreignBody.put("name", "非法引用");
        foreignBody.put("notes", "");
        foreignBody.put("days", days.stream().map(d -> "TRAINING".equals(d.get("dayType")) ? Map.of("dayOfWeek", d.get("dayOfWeek"), "dayType", "TRAINING", "planId", bPlan, "label", "", "notes", "") : d).toList());
        assertEquals(404, a.send("PUT", "/training-schedule", foreignBody, true).statusCode());

        // Missing CSRF token is rejected.
        var saveBody = stamp(0, 2);
        saveBody.put("name", "本周双练");
        saveBody.put("notes", "腿部优先");
        saveBody.put("days", days);
        assertEquals(403, a.send("PUT", "/training-schedule", saveBody, false).statusCode());

        var saved = json(a.send("PUT", "/training-schedule", saveBody, true));
        assertTrue(saved.get("exists").asBoolean());
        assertEquals(1L, saved.get("version").asLong());
        assertEquals(2, saved.get("plannedTrainingDays").asInt());
        assertEquals(0, saved.get("completedTrainingDays").asInt());

        // Same operationId replays idempotently; stale version conflicts.
        assertEquals(1L, json(a.send("PUT", "/training-schedule", saveBody, true)).get("version").asLong());
        var conflictBody = stamp(0, 3);
        conflictBody.put("name", "旧版本");
        conflictBody.put("notes", "");
        conflictBody.put("days", days);
        assertEquals(409, a.send("PUT", "/training-schedule", conflictBody, true).statusCode());

        // Daily brief prioritizes today's scheduled plan.
        var briefToday = json(a.send("GET", "/workouts/daily-brief?timeZone=UTC", null, false));
        assertEquals(aPlan, briefToday.get("recommendedPlan").get("id").asString());
        assertEquals("SCHEDULED_TODAY", briefToday.get("recommendedPlan").get("reasonCode").asString());
        assertEquals("TRAINING", briefToday.get("todaySchedule").get("dayType").asString());

        // Complete a workout today -> completedTrainingDays updates and brief stops pushing today's plan.
        var startBody = new HashMap<String, Object>(stamp(0, 4));
        startBody.remove("version");
        startBody.put("planId", aPlan);
        startBody.put("planVersion", 0);
        var workout = json(a.send("POST", "/workouts", startBody, true));
        String wid = workout.get("id").asString();
        String s0 = workout.get("exercises").get(0).get("sets").get(0).get("id").asString();
        workout = a.command(wid, workout.get("version").asLong(), 5, "START_SET", Map.of("setId", s0));
        workout = a.command(wid, workout.get("version").asLong(), 6, "COMPLETE_SET", Map.of("setId", s0, "values", Map.of("reps", 8, "weight", 60)));
        a.command(wid, workout.get("version").asLong(), 7, "END_EARLY", Map.of());

        var afterWorkout = json(a.send("GET", "/training-schedule?timeZone=UTC", null, false));
        assertEquals(1, afterWorkout.get("completedTrainingDays").asInt());
        assertTrue(afterWorkout.get("days").get(todayDow - 1).get("completedThisWeek").asBoolean());

        // Switch today to REST day -> daily-brief recommends no workout on rest day.
        var restDays = new ArrayList<Map<String, Object>>();
        for (int dow = 1; dow <= 7; dow++) {
            var dayMap = new HashMap<String, Object>();
            dayMap.put("dayOfWeek", dow);
            if (dow == restDow) {
                dayMap.put("dayType", "TRAINING");
                dayMap.put("planId", aPlan);
                dayMap.put("label", "次日");
                dayMap.put("notes", "");
            } else {
                dayMap.put("dayType", "REST");
                dayMap.put("planId", null);
                dayMap.put("label", "休息");
                dayMap.put("notes", "");
            }
            restDays.add(dayMap);
        }
        var updateBody = stamp(1, 8);
        updateBody.put("name", "休息日切换");
        updateBody.put("notes", "");
        updateBody.put("days", restDays);
        var updated = json(a.send("PUT", "/training-schedule", updateBody, true));
        assertEquals(2L, updated.get("version").asLong());
        var briefRest = json(a.send("GET", "/workouts/daily-brief?timeZone=UTC", null, false));
        assertTrue(briefRest.get("recommendedPlan").isNull());
        assertEquals("REST", briefRest.get("todaySchedule").get("dayType").asString());

        // Deleting linked plan marks schedule day planMissing=true and bumps schedule version.
        assertEquals(204, a.send("DELETE", "/training-plans/" + aPlan, stamp(0, 9), true).statusCode());
        var afterDeletePlan = json(a.send("GET", "/training-schedule?timeZone=UTC", null, false));
        assertEquals(3L, afterDeletePlan.get("version").asLong());
        assertTrue(afterDeletePlan.get("days").get(restDow - 1).get("planMissing").asBoolean());

        // Deleting weekly schedule removes schedule cleanly.
        assertEquals(204, a.send("DELETE", "/training-schedule", stamp(3, 10), true).statusCode());
        assertFalse(json(a.send("GET", "/training-schedule?timeZone=UTC", null, false)).get("exists").asBoolean());
    }

    @Test
    void batchCommandsExecuteAtomicallyWithCsrfAndRollbackOnMidBatchFailure() throws Exception {
        var a = new Browser();
        a.register();
        String exercise = a.exercise();
        var plan = json(a.send("POST", "/training-plans", planInput(exercise, 2), true));
        var start = new HashMap<String, Object>(stamp(0, 1));
        start.remove("version");
        start.put("planId", plan.get("id").asString());
        start.put("planVersion", 0);
        var state = json(a.send("POST", "/workouts", start, true));
        String workoutId = state.get("id").asString();
        String set1 = set(state, 0).get("id").asString();
        String set2 = set(state, 1).get("id").asString();

        // Missing CSRF is rejected.
        var badBatch = Map.of("commands", List.of(
            commandInput(0, 2, "START_SET", Map.of("setId", set1)),
            commandInput(1, 3, "FINISH", Map.of())
        ));
        assertEquals(403, a.send("POST", "/workouts/" + workoutId + "/commands/batch", badBatch, false).statusCode());

        // Mid-batch TRAINING_INCOMPLETE rolls back the entire transaction so set1 stays PENDING at version 0.
        assertEquals(409, a.send("POST", "/workouts/" + workoutId + "/commands/batch", badBatch, true).statusCode());
        var afterRollback = json(a.send("GET", "/workouts/" + workoutId, null, false));
        assertEquals(0L, afterRollback.get("version").asLong());
        assertEquals("IN_PROGRESS", afterRollback.get("status").asString());
        assertEquals("PENDING", set(afterRollback, 0).get("status").asString());

        // Valid batch completes all sets and finishes the workout in one transaction.
        var validBatch = Map.of("commands", List.of(
            commandInput(0, 4, "START_SET", Map.of("setId", set1)),
            commandInput(1, 5, "COMPLETE_SET", Map.of("setId", set1, "values", Map.of("reps", 8, "weight", 60))),
            commandInput(2, 6, "START_SET", Map.of("setId", set2)),
            commandInput(3, 7, "COMPLETE_SET", Map.of("setId", set2, "values", Map.of("reps", 8, "weight", 60))),
            commandInput(4, 8, "FINISH", Map.of())
        ));
        var completed = a.send("POST", "/workouts/" + workoutId + "/commands/batch", validBatch, true);
        assertEquals(200, completed.statusCode(), completed.body());
        var completedJson = json(completed);
        assertEquals(5L, completedJson.get("version").asLong());
        assertEquals("COMPLETED", completedJson.get("status").asString());
        assertEquals(204, a.send("GET", "/workouts/current", null, false).statusCode());

        // Replaying the exact same batch returns the finished state idempotently.
        var replayed = a.send("POST", "/workouts/" + workoutId + "/commands/batch", validBatch, true);
        assertEquals(200, replayed.statusCode(), replayed.body());
        assertEquals(5L, json(replayed).get("version").asLong());
    }

    @Test
    void fastSubstitutesEndpointsEnforceAuthIsolationAndReturnPool() throws Exception {
        var a = new Browser();
        a.register();
        var b = new Browser();
        b.register();

        String primaryExercise = a.exercise("杠铃卧推", List.of("CHEST"), List.of("TRICEPS"));
        String altExercise = a.exercise("哑铃卧推", List.of("CHEST"), List.of("TRICEPS"));

        var plan = json(a.send("POST", "/training-plans", planInput(primaryExercise, 1), true));
        var start = new HashMap<String, Object>(stamp(0, 1));
        start.remove("version");
        start.put("planId", plan.get("id").asString());
        start.put("planVersion", 0);
        var began = json(a.send("POST", "/workouts", start, true));
        String workoutId = began.get("id").asString();
        String workoutExerciseId = began.get("exercises").get(0).get("id").asString();

        assertEquals(401, get("/api/v1/workouts/" + workoutId + "/substitutes").statusCode());
        assertEquals(404, b.send("GET", "/workouts/" + workoutId + "/substitutes", null, false).statusCode());

        var batchResp = a.send("GET", "/workouts/" + workoutId + "/substitutes", null, false);
        assertEquals(200, batchResp.statusCode(), batchResp.body());
        var options = json(batchResp).get("exercises").get(workoutExerciseId);
        assertNotNull(options);
        assertTrue(options.size() >= 1);
        assertTrue(hasExerciseOption(options, altExercise));

        var singleResp = a.send("GET", "/workouts/" + workoutId + "/exercises/" + workoutExerciseId + "/substitutes", null, false);
        assertEquals(200, singleResp.statusCode(), singleResp.body());
        assertTrue(hasExerciseOption(json(singleResp).get("options"), altExercise));

        a.command(workoutId, 0, 2, "ABANDON", Map.of());
        assertEquals(409, a.send("GET", "/workouts/" + workoutId + "/substitutes", null, false).statusCode());
        assertEquals(409, a.send("GET", "/workouts/" + workoutId + "/exercises/" + workoutExerciseId + "/substitutes", null, false).statusCode());
    }

    private static boolean hasExerciseOption(JsonNode options, String exerciseId) {
        for (var opt : options) {
            if (exerciseId.equals(opt.get("exerciseId").asString())) {
                return true;
            }
        }
        return false;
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
            return exercise("个人训练动作", List.of("CHEST"), List.of());
        }

        String exercise(String name, List<String> primary, List<String> secondary) throws Exception {
            var body = ExerciseLibraryTests.input(name);
            body.put("primaryMuscles", primary);
            body.put("secondaryMuscles", secondary);
            var response = send("POST", "/exercises", body, true);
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
