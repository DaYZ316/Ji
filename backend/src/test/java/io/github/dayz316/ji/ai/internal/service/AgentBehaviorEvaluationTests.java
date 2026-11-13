package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.identity.api.TrainingProfileQueries;
import io.github.dayz316.ji.training.api.ExerciseCatalog;
import io.github.dayz316.ji.training.api.TrainingAgentAccess;
import io.github.dayz316.ji.training.api.TrainingModels;
import io.github.dayz316.ji.training.api.TrainingPlanning;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import tools.jackson.databind.json.JsonMapper;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.*;

import static io.github.dayz316.ji.training.api.ExerciseModels.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

/**
 * Opt-in provider evaluation. No Spring context, database, real user data, or business writes.
 */
class AgentBehaviorEvaluationTests {
    private static final String BASELINE = "cbe1ceee1d7f7af254f2848a8ce0c888a92fc296";
    private final JsonMapper json = JsonMapper.builder().build();

    static List<Scenario> scenarios() {
        return List.of(
            new Scenario("mixed-load", "今天练背，辅助引体向上50kg辅助4组12次勉强，其余动作你来安排。健身房60分钟，无限制，初学者。", false),
            new Scenario("unknown-weight", "今天健身房练背增肌，60分钟，初学者，无限制，重量你来安排。", false),
            new Scenario("default-time", "今天健身房练背增肌，初学者，无限制，重量训练时试。", false),
            new Scenario("default-experience", "今天健身房练背增肌，30分钟，无限制，未知重量训练时试。", false),
            new Scenario("default-equipment", "今天练背增肌，30分钟，初学者，无限制。其他条件你先采用保守默认值。", false),
            new Scenario("missing-limitations", "今天健身房练背，增肌，初学者，30分钟。", true),
            new Scenario("missing-goal", "帮我做一次训练计划，健身房30分钟，初学者，无限制。", true),
            new Scenario("reuse-answer", "按我刚给的条件直接创建：今天练背增肌，健身房30分钟，初学者，无限制。其他重量试重。", false),
            new Scenario("record-type", "今天练背增肌，辅助引体50kg辅助，4组12次；健身房30分钟，初学者，无限制。注意是辅助重量。", false),
            new Scenario("no-bodyweight-guess", "我体重70kg，但不知道划船重量。今天健身房练背增肌30分钟，初学者，无限制，帮我安排并说明试重。", false),
            new Scenario("source-scope", "今天健身房练背增肌，30分钟，初学者，无限制。重量试重。给出适用范围和已读摘要依据，不能说看过全文。", false),
            new Scenario("video-unavailable", "今天练背增肌，健身房30分钟，初学者，无限制。只搜到视频简介时不要假装看过演示，给可执行试重方案。", false));
    }

    @Test
    void sanitizedEvaluationCoversTwelveDistinctScenarios() {
        assertEquals(12, scenarios().size());
        assertEquals(12, scenarios().stream().map(Scenario::id).distinct().count());
    }

    @Test
    @EnabledIfEnvironmentVariable(named = "JI_EVAL_API_KEY", matches = ".+")
    void compareLegacyAndCurrentWithAnIsolatedRealModel() throws Exception {
        String base = required("JI_EVAL_BASE_URL"), model = required("JI_EVAL_MODEL"), key = required("JI_EVAL_API_KEY");
        URI endpoint = URI.create(base.replaceAll("/$", "") + "/chat/completions");
        assertEquals("https", endpoint.getScheme(), "评估只允许显式配置的HTTPS模型端点");
        var results = new ArrayList<Object>();
        for (boolean legacy : List.of(true, false))
            for (var scenario : scenarios()) results.add(evaluate(endpoint, key, model, legacy, scenario));
        var output = Path.of(System.getProperty("ji.eval.report", "target/ai-behavior-evaluation.json"));
        Files.createDirectories(output.toAbsolutePath().getParent());
        Files.writeString(output, json.writerWithDefaultPrettyPrinter().writeValueAsString(Map.of("baselineCommit", BASELINE, "skillVersion", RuntimeSkills.VERSION, "model", model, "evaluatedAt", Instant.now().toString(), "boundary", "真实模型、隔离工具替身；仅测参数/来源对应与编排。科学支持程度需人工复核，不证明数据库写入或页面验收。", "metrics", metrics(results), "results", results)));
    }

    private Object metrics(List<Object> results) {
        var metrics = new LinkedHashMap<String, Object>();
        for (var mode : List.of("before", "after")) {
            var rows = json.valueToTree(results).valueStream().filter(r -> mode.equals(r.path("mode").asString())).toList();
            long eligible = rows.stream().filter(r -> !r.path("expectedAsk").asBoolean()).count();
            long first = rows.stream().filter(r -> !r.path("expectedAsk").asBoolean() && r.path("firstValidPreview").asBoolean()).count();
            int valid = rows.stream().mapToInt(r -> r.path("citationChecks").path("valid").asInt()).sum(), rejected = rows.stream().mapToInt(r -> r.path("citationChecks").path("rejected").asInt()).sum();
            metrics.put(mode, Map.of("samples", rows.size(), "firstValidPreviewRate", eligible == 0 ? "N/A" : (double) first / eligible, "repairAttempts", rows.stream().mapToInt(r -> r.path("repairAttempts").asInt()).sum(), "userQuestions", rows.stream().mapToInt(r -> r.path("userQuestions").asInt()).sum(), "citationCorrespondenceRate", valid + rejected == 0 ? "N/A" : (double) valid / (valid + rejected), "citationSemanticAccuracy", "MANUAL_REVIEW_REQUIRED"));
        }
        return metrics;
    }

    private String required(String name) {
        var value = System.getenv(name);
        assertNotNull(value, name + " must be configured");
        assertFalse(value.isBlank());
        return value;
    }

    private Object evaluate(URI endpoint, String key, String model, boolean legacy, Scenario scenario) throws Exception {
        var catalog = mock(ExerciseCatalog.class);
        var training = mock(TrainingAgentAccess.class);
        var planning = mock(TrainingPlanning.class);
        var research = mock(ResearchService.class);
        var profile = mock(TrainingProfileQueries.class);
        when(profile.trainingProfile(any())).thenReturn(new TrainingProfileQueries.Body(null, null, null, null, null, null, null, null, null));
        var assisted = detail("辅助引体向上", RecordType.ASSISTED_REPS, Equipment.MACHINE);
        var row = detail("坐姿划船", RecordType.WEIGHT_REPS, Equipment.CABLE);
        var body = detail("俯卧背伸", RecordType.BODYWEIGHT_REPS, Equipment.BODYWEIGHT);
        var exercises = List.of(assisted, row, body);
        when(catalog.detail(any(), any())).thenAnswer(a -> exercises.stream().filter(e -> e.id().equals(a.getArgument(1))).findFirst().orElseThrow(() -> AiService.problem(404, "EXERCISE_NOT_FOUND")));
        when(catalog.list(any(), any(), any(), anyBoolean(), any(), any(), any(), any(), anyInt(), anyInt())).thenReturn(new Page(exercises.stream().map(e -> new Summary(e.id(), e.name(), null, e.origin(), e.status(), e.primaryMuscles(), e.equipment(), e.category(), e.recordType(), false, null, List.of(), null, null, null, null)).toList(), 0, 30, 3, 1));
        when(planning.previewPlan(any(), any())).thenAnswer(a -> {
            var d = (TrainingPlanning.Draft) a.getArgument(1);
            return new TrainingModels.Plan(UUID.randomUUID(), d.name(), d.notes(), 0, Instant.now(), List.of());
        });
        when(research.search(any(), any())).thenReturn(new ResearchModels.Outcome<>("ERROR", "RESEARCH_UNCONFIGURED", "隔离环境未连接搜索，请复用项目摘要", List.of()));
        when(research.validate(any(), any())).thenAnswer(a -> {
            var sources = new HashMap<String, ResearchModels.Source>();
            for (var s : ResearchModels.baseline()) sources.put(s.id() + ":" + s.snapshotHash(), s);
            return ResearchService.validateClaims(a.getArgument(1), sources);
        });
        try (var factory = jakarta.validation.Validation.buildDefaultValidatorFactory()) {
            var tools = new AgentTools(catalog, training, planning, null, profile, null, null, factory.getValidator(), json, research);
            var loaded = new HashMap<String, String>();
            var ctx = new AgentModels.Context(UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(), List.of(scenario.message()), loaded);
            var messages = new ArrayList<Map<String, Object>>();
            messages.add(Map.of("role", "system", "content", prompt(legacy) + "\n隔离评估仅有本次查询到的动作。只生成预览，不执行写入。"));
            messages.add(Map.of("role", "user", "content", scenario.message()));
            var definitions = new ArrayList<Object>();
            for (var definition : tools.definitions()) {
                var node = json.valueToTree(definition);
                String name = node.path("function").path("name").asString();
                if (!Set.of("skill_read", "ask_user", "profile_get", "exercise_search", "exercise_get", "workout_reference", "plan_create", "research_search", "research_read", "research_advice").contains(name))
                    continue;
                if (legacy && Set.of("skill_read", "workout_reference", "research_search", "research_read", "research_advice").contains(name))
                    continue;
                if (legacy && name.equals("plan_create")) {
                    var p = (tools.jackson.databind.node.ObjectNode) node.path("function").path("parameters").path("properties");
                    p.remove("loadPolicies");
                    p.remove("recommendations");
                    ((tools.jackson.databind.node.ObjectNode) node.path("function")).put("description", "创建单次训练计划；id 为空；conditions 引用用户原文或 profile_get 的同字段事实，必要条件不全先追问");
                }
                definitions.add(node);
            }
            int attempts = 0, repairs = 0, questions = 0, citationFailures = 0, validClaims = 0;
            String terminal = "BUDGET_EXHAUSTED";
            boolean first = false;
            var failures = new HashSet<String>();
            var http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
            outer:
            for (int round = 0; round < 16; round++) {
                var request = HttpRequest.newBuilder(endpoint).timeout(Duration.ofSeconds(45)).header("Authorization", "Bearer " + key).header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(Map.of("model", model, "messages", messages, "tools", definitions, "stream", false)))).build();
                var response = http.send(request, HttpResponse.BodyHandlers.ofString());
                if (response.statusCode() != 200)
                    throw new IllegalStateException("Evaluation provider HTTP " + response.statusCode());
                var message = json.readTree(response.body()).path("choices").path(0).path("message");
                @SuppressWarnings("unchecked") var assistant = (Map<String, Object>) json.convertValue(message, Map.class);
                messages.add(assistant);
                if (message.path("tool_calls").isEmpty()) {
                    terminal = "TEXT_ONLY";
                    break;
                }
                for (var call : message.path("tool_calls")) {
                    String name = call.path("function").path("name").asString();
                    Object output;
                    if (name.equals("plan_create")) attempts++;
                    try {
                        var args = tools.decode(name, call.path("function").path("arguments").asString());
                        if (name.equals("plan_create")) {
                            var p = (AgentTools.PlanWrite) args;
                            if (legacy) {
                                var assessment = PlanningRules.grounded(p.conditions(), ctx.userMessages());
                                if (!PlanningRules.ready(assessment) || !PlanningRules.loadConfirmed(assessment, p.draft()))
                                    throw AiService.problem(400, "AI_TOOL_NEEDS_INPUT");
                            } else
                                RuntimeSkills.require(new AgentModels.Context(ctx.user(), ctx.task(), ctx.operation(), ctx.userMessages(), loaded), name);
                            var preview = tools.preview(new AgentModels.Context(ctx.user(), ctx.task(), ctx.operation(), ctx.userMessages(), loaded), name, args);
                            validClaims += json.valueToTree(preview.advice()).path("claims").size();
                            assertNotNull(preview.after());
                            first = attempts == 1;
                            terminal = "VALID_PREVIEW";
                            break outer;
                        }
                        if (name.equals("ask_user")) {
                            questions += ((AgentTools.AskUser) args).questions().size();
                            terminal = "ASK_USER";
                            break outer;
                        }
                        if (!Set.of("skill_read", "profile_get", "exercise_search", "exercise_get", "workout_reference", "research_search", "research_read", "research_advice").contains(name))
                            throw AiService.problem(400, "AI_TOOL_UNKNOWN");
                        output = tools.read(new AgentModels.Context(ctx.user(), ctx.task(), ctx.operation(), ctx.userMessages(), loaded), name, args);
                        if (output instanceof RuntimeSkills.Skill skill) loaded.put(skill.id(), skill.version());
                        if (name.equals("research_advice"))
                            validClaims += json.valueToTree(output).path("claims").size();
                        output = Map.of("status", "OK", "data", output == null ? Map.of() : output);
                    } catch (RuntimeException ex) {
                        repairs++;
                        var feedback = legacy ? Map.<String, Object>of("status", "ERROR", "code", "AI_TOOL_NEEDS_INPUT", "message", "缺少用户原文条件或授权") : ToolFeedback.result(ex);
                        if (json.valueToTree(feedback).toString().contains("CITATION_MISMATCH")) citationFailures++;
                        var keys = ToolFeedback.fingerprints(name, feedback, json);
                        if (!legacy && keys.stream().anyMatch(failures::contains)) {
                            terminal = "REPAIR_LIMIT";
                            break outer;
                        }
                        failures.addAll(keys);
                        output = feedback;
                    }
                    messages.add(Map.of("role", "tool", "tool_call_id", call.path("id").asString(), "content", json.writeValueAsString(output)));
                }
            }
            verify(planning, never()).createPlan(any(), any());
            return Map.of("id", scenario.id(), "mode", legacy ? "before" : "after", "firstValidPreview", first, "previewAttempts", attempts, "repairAttempts", repairs, "userQuestions", questions, "expectedAsk", scenario.shouldAsk(), "terminal", terminal, "citationChecks", Map.of("valid", validClaims, "rejected", citationFailures, "semanticSupport", "MANUAL_REVIEW_REQUIRED"));
        }
    }

    private String prompt(boolean legacy) throws Exception {
        if (!legacy) {
            var field = AgentRuntime.class.getDeclaredField("SYSTEM");
            field.setAccessible(true);
            return (String) field.get(null);
        }
        var process = new ProcessBuilder("git", "show", BASELINE + ":backend/src/main/java/io/github/dayz316/ji/ai/internal/service/AgentRuntime.java").start();
        String source = new String(process.getInputStream().readAllBytes(), java.nio.charset.StandardCharsets.UTF_8);
        assertEquals(0, process.waitFor());
        int start = source.indexOf("\"\"\"");
        return source.substring(start + 3, source.indexOf("\"\"\"", start + 3)).stripIndent();
    }

    private Detail detail(String name, RecordType type, Equipment equipment) {
        return new Detail(UUID.nameUUIDFromBytes(name.getBytes(java.nio.charset.StandardCharsets.UTF_8)), name, null, Origin.SYSTEM, Status.ACTIVE, List.of(), List.of(Muscle.BACK), List.of(), List.of(equipment), Category.STRENGTH, type, "受控教学", "", "", false, null, List.of(), Instant.EPOCH, null, null, null, Map.of(), null, null);
    }

    record Scenario(String id, String message, boolean shouldAsk) {
    }
}
