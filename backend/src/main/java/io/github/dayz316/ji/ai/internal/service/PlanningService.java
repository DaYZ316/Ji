package io.github.dayz316.ji.ai.internal.service;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper;
import io.github.dayz316.ji.ai.internal.entity.AiPlanOperation;
import io.github.dayz316.ji.ai.internal.entity.AiPlanSession;
import io.github.dayz316.ji.ai.internal.mapper.AiPlanOperationMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiPlanSessionMapper;
import io.github.dayz316.ji.identity.api.TrainingProfileQueries;
import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.training.api.ExerciseCatalog;
import io.github.dayz316.ji.training.api.TrainingAdjustments;
import io.github.dayz316.ji.training.api.TrainingModels.Plan;
import io.github.dayz316.ji.training.api.TrainingModels.PlanInput;
import io.github.dayz316.ji.training.api.TrainingPlanning;
import jakarta.validation.Validator;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.Duration;
import java.util.*;

import static io.github.dayz316.ji.ai.internal.service.AiService.problem;
import static io.github.dayz316.ji.ai.internal.service.PlanningModels.*;

@Service
public class PlanningService {
    private final AiPlanSessionMapper sessions;
    private final AiPlanOperationMapper operations;
    private final UserDirectory users;
    private final TrainingProfileQueries profiles;
    private final TrainingPlanning training;
    private final ExerciseCatalog catalog;
    private final AiService ai;
    private final Validator validator;
    private final JsonMapper json;
    private final Clock clock;
    private final TransactionTemplate tx;
    private final TaskHistory historyLog;
    private final AiMemoryService memories;
    private final TrainingAdjustments adjustments;
    private final ChatUpdates chat;

    public PlanningService(AiPlanSessionMapper sessions, AiPlanOperationMapper operations, UserDirectory users,
                           TrainingProfileQueries profiles, TrainingPlanning training, ExerciseCatalog catalog, AiService ai,
                           Validator validator, JsonMapper json, Clock clock, PlatformTransactionManager manager,
                           TaskHistory historyLog, AiMemoryService memories, TrainingAdjustments adjustments, ChatUpdates chat) {
        this.sessions = sessions;
        this.operations = operations;
        this.users = users;
        this.profiles = profiles;
        this.training = training;
        this.catalog = catalog;
        this.ai = ai;
        this.validator = validator;
        this.json = json;
        this.clock = clock;
        this.tx = new TransactionTemplate(manager);
        this.historyLog = historyLog;
        this.memories = memories;
        this.adjustments = adjustments;
        this.chat = chat;
    }

    private static Assessment emptyAssessment() {
        return new Assessment(Map.of(), List.of(), List.of(), List.of(), List.of());
    }

    private static ApiProblem conflict() {
        return problem(409, "AI_PLANNING_CONFLICT");
    }

    public Session current(UUID user) {
        var row = sessions.selectOne(new QueryWrapper<AiPlanSession>().eq("user_id", user).eq("status", 0).eq("task_type", 0)
            .orderByDesc("updated_at", "id").last("LIMIT 1"));
        return row == null ? null : view(row);
    }

    public Session get(UUID user, UUID id) {
        return view(owned(user, id));
    }

    public Session create(UUID user, Mutation input) {
        ai.requireUse(user);
        return tx.execute(s -> {
            users.lockExisting(user);
            var replay = replay(user, input.operationId(), null, "CREATE", input);
            if (replay != null) {
                return view(owned(user, replay.sessionId));
            }
            if (input.version() != 0) {
                throw conflict();
            }
            var row = new AiPlanSession();
            row.id = UUID.randomUUID();
            row.userId = user;
            row.status = 0;
            row.version = 0L;
            row.taskType = 0;
            row.trustLevel = 1;
            row.title = "制定训练计划";
            row.assessment = json.writeValueAsString(emptyAssessment());
            row.questions = "[]";
            row.rationale = "";
            row.createdAt = clock.instant();
            row.updatedAt = row.createdAt;
            sessions.insert(row);
            var op = record(user, row.id, input.operationId(), "CREATE", input, "");
            done(op, null);
            return view(row);
        });
    }

    public Session turn(UUID user, UUID id, TurnInput input) {
        if (!claim(user, id, input, false)) {
            return get(user, id);
        }
        return processTurn(user, id, input);
    }

    boolean claim(UUID user, UUID id, TurnInput input, boolean queued) {
        return claim(user, id, input, queued, Duration.ofSeconds(150));
    }

    boolean claim(UUID user, UUID id, TurnInput input, boolean queued, Duration lease) {
        return claim(user, id, input, queued, lease, input.message()).claimed();
    }

    record ClaimResult(boolean claimed, UUID userEntryId) {
    }

    ClaimResult claim(UUID user, UUID id, TurnInput input, boolean queued, Duration lease, Object userEntryContent) {
        var result = tx.execute(s -> {
            users.lockExisting(user);
            var old = replay(user, input.operationId(), id, "TURN", input);
            if (old != null) {
                if (old.status == 2) {
                    throw new ApiProblem(old.errorStatus == null ? 502 : old.errorStatus, old.errorCode,
                        old.errorMessageKey == null ? "problem.ai.AI_UPSTREAM_FAILED" : old.errorMessageKey);
                }
                return new ClaimResult(false, null);
            }
            var row = editable(user, id, input.version());
            if (running(row)) {
                throw conflict();
            }
            expire(row);
            var op = record(user, id, input.operationId(), "TURN", input, input.message().strip());
            operations.update(null, new UpdateWrapper<AiPlanOperation>().eq("id", op.id).set("stage", queued ? "QUEUED" : "ASSESS"));
            row.processingOperationId = op.id;
            row.processingUntil = clock.instant().plus(lease);
            row.lastTurnOperationId = op.id;
            UUID entryId = historyLog.entry(row, "USER", userEntryContent);
            touch(row);
            return new ClaimResult(true, entryId);
        });
        return result == null ? new ClaimResult(false, null) : result;
    }

    Session processTurn(UUID user, UUID id, TurnInput input) {
        long deadline = System.nanoTime() + 120_000_000_000L;
        try {
            var row = owned(user, id);
            var turns = operations.selectList(new QueryWrapper<AiPlanOperation>().eq("session_id", id).eq("kind", "TURN")
                .orderByDesc("created_at", "id").last("LIMIT 12"));
            Collections.reverse(turns);
            var messages = new ArrayList<>(turns.stream().map(o -> o.message).toList());
            json.readValue(row.assessment, Assessment.class).facts().values().forEach(f -> messages.add(f.evidence()));
            var history = training.planningHistory(user);
            var profile = profiles.trainingProfile(user);
            var profileFacts = PlanningRules.profileFacts(profile);
            var context = new LinkedHashMap<String, Object>();
            context.put("body", profile);
            context.put("profileConditions", profileFacts);
            context.put("history", history);
            context.put("units", Map.of("weight", "kg", "durationSeconds", "seconds", "distanceMeters", "meters"));
            context.put("confirmedMemories", memories.list(user));
            context.put("establishedConditions", json.readTree(row.assessment));
            if (row.contextPlanId != null) {
                context.put("referencePlan", adjustments.planningContext(user, row.contextPlanId));
            }
            context.put("conversation", turns.stream().map(o -> {
                var item = new LinkedHashMap<String, Object>();
                item.put("turnId", o.id);
                item.put("user", o.message);
                item.put("assistant", o.response == null ? null : json.readValue(o.response, Proposal.class));
                return item;
            }).toList());
            context.put("currentDraft", row.draft == null ? null : json.readValue(row.draft, TrainingPlanning.Draft.class));
            var target = ai.selectedTarget(user);
            var assessment = ai.generate(user, target, prompt(PlanningPrompts.ASSESS, context), deadline,
                content -> PlanningRules.grounded(decode(content, Assessment.class), messages, profileFacts), id);
            Proposal proposal;
            Plan preview = null;
            var questions = PlanningRules.questions(assessment);
            if (!questions.isEmpty()) {
                proposal = new Proposal(questions, null, "");
            } else {
                var preferred = history.stream().flatMap(h -> h.exercises().stream()).map(TrainingPlanning.HistoryExercise::exerciseId).distinct().toList();
                var pool = catalog.planningCandidates(user, assessment.equipment(), assessment.muscles(), assessment.exerciseNames(), preferred);
                if (!pool.unresolvedNames().isEmpty()) {
                    proposal = new Proposal(List.of(new Question("exercise",
                        "这些动作未能在当前条件下唯一匹配，请说明具体动作和官方／个人来源，或调整需求：" + String.join("、", pool.unresolvedNames().stream().limit(2).toList()), List.of())), null, "");
                } else if (pool.items().isEmpty()) {
                    proposal = new Proposal(List.of(new Question("candidates",
                        "当前动作库没有符合这些条件的可用动作，你愿意怎样调整器械或训练部位？", List.of())), null, "");
                } else {
                    context.put("assessment", assessment);
                    context.put("candidates", pool.items());
                    stage(input.operationId(), "GENERATE");
                    proposal = ai.generate(user, target, prompt(PlanningPrompts.PROPOSE, context), deadline, content -> decode(content, Proposal.class), id);
                    if (proposal.questions().isEmpty()) {
                        if (proposal.draft() == null) {
                            throw problem(502, "AI_RESPONSE_INVALID");
                        }
                        var ids = pool.items().stream().map(ExerciseCatalog.PlanningCandidate::id).collect(java.util.stream.Collectors.toSet());
                        if (proposal.draft().exercises().stream().anyMatch(e -> !ids.contains(e.exerciseId()))) {
                            throw problem(502, "AI_RESPONSE_INVALID");
                        }
                        if (!PlanningRules.loadConfirmed(assessment, proposal.draft())) {
                            proposal = new Proposal(List.of(PlanningRules.loadQuestion()), null, "");
                        } else {
                            preview = training.previewPlan(user, proposal.draft());
                        }
                    } else {
                        proposal = new Proposal(proposal.questions(), null, proposal.rationale(), proposal.memories());
                    }
                }
            }
            if (System.nanoTime() > deadline) {
                throw problem(504, "AI_UPSTREAM_TIMEOUT");
            }
            var result = proposal;
            var generated = preview;
            return tx.execute(s -> {
                users.lockExisting(user);
                var latest = owned(user, id);
                if (latest.status != 0 || !input.operationId().equals(latest.processingOperationId)
                    || !clock.instant().isBefore(latest.processingUntil)) {
                    return view(latest);
                }
                latest.assessment = json.writeValueAsString(assessment);
                latest.questions = json.writeValueAsString(result.questions());
                if (generated != null) {
                    latest.draft = json.writeValueAsString(result.draft());
                    latest.preview = json.writeValueAsString(generated);
                    latest.rationale = result.rationale();
                    latest.title = generated.name();
                    historyLog.artifact(latest, "MODEL", generated);
                }
                historyLog.entry(latest, "ASSISTANT", new TaskModels.Reply(result.questions(), result.rationale(), memories.offers(user, result.memories(), messages)));
                clearProcessing(latest);
                touch(latest);
                done(operations.selectById(input.operationId()), json.writeValueAsString(result));
                return view(latest);
            });
        } catch (RuntimeException error) {
            var failure = error instanceof ApiProblem p ? p : problem(502, "AI_UPSTREAM_FAILED");
            failTurn(user, id, input.operationId(), failure);
            throw failure;
        }
    }

    public Session draft(UUID user, UUID id, DraftInput input) {
        return tx.execute(s -> {
            users.lockExisting(user);
            if (replay(user, input.operationId(), id, "DRAFT", input) != null) {
                return get(user, id);
            }
            var row = editable(user, id, input.version());
            if (!view(row).canSave()) {
                throw conflict();
            }
            var assessment = json.readValue(row.assessment, Assessment.class);
            if (!PlanningRules.ready(assessment)) {
                throw problem(400, "AI_PLANNING_NEEDS_ANSWERS");
            }
            var preview = training.previewPlan(user, input.draft());
            historyLog.artifact(row, "USER", preview);
            historyLog.entry(row, "EDIT", Map.of("artifactRevisionId", row.currentArtifactId));
            row.draft = json.writeValueAsString(input.draft());
            row.preview = json.writeValueAsString(preview);
            touch(row);
            done(record(user, id, input.operationId(), "DRAFT", input, ""), null);
            return view(row);
        });
    }

    public Plan save(UUID user, UUID id, Mutation input) {
        return tx.execute(s -> {
            users.lockExisting(user);
            var replay = replay(user, input.operationId(), id, "SAVE", input);
            if (replay != null) {
                return json.readValue(replay.response, Plan.class);
            }
            var row = editable(user, id, input.version());
            if (!view(row).canSave()) {
                throw problem(400, "AI_PLANNING_NEEDS_ANSWERS");
            }
            if (row.trustLevel != null && row.trustLevel == 0) {
                throw problem(403, "AI_TOOL_FORBIDDEN");
            }
            var draft = json.readValue(row.draft, TrainingPlanning.Draft.class);
            // Recheck active records immediately before the existing transactional plan write.
            training.previewPlan(user, draft);
            var plan = training.createPlan(user, new PlanInput(input.operationId(), clock.instant(), 0, draft.name(), draft.notes(), draft.exercises()));
            row.status = 1;
            row.savedPlanId = plan.id();
            touch(row);
            historyLog.entry(row, "APPLY", Map.of("planId", plan.id(), "artifactRevisionId", row.currentArtifactId));
            done(record(user, id, input.operationId(), "SAVE", input, ""), json.writeValueAsString(plan));
            return plan;
        });
    }

    public void discard(UUID user, UUID id, Mutation input) {
        tx.executeWithoutResult(s -> {
            users.lockExisting(user);
            if (replay(user, input.operationId(), id, "DISCARD", input) != null) {
                return;
            }
            var row = editable(user, id, input.version());
            expire(row);
            row.status = 2;
            clearProcessing(row);
            touch(row);
            historyLog.entry(row, "CANCEL", Map.of());
            done(record(user, id, input.operationId(), "DISCARD", input, ""), null);
        });
    }

    public void cleanup() {
        tx.executeWithoutResult(s -> {
            var rows = sessions.selectList(new QueryWrapper<AiPlanSession>().isNotNull("processing_operation_id")
                .le("processing_until", clock.instant()).orderByAsc("processing_until", "id").last("LIMIT 100"));
            for (var row : rows) {
                users.lockExisting(row.userId);
                var latest = owned(row.userId, row.id);
                if (latest.processingUntil != null && !clock.instant().isBefore(latest.processingUntil)) {
                    expire(latest);
                    touch(latest);
                }
            }
        });
    }

    private Session view(AiPlanSession row) {
        boolean running = running(row);
        var questions = readQuestions(row);
        var turns = turnRows(row.id).stream().map(o -> new Turn(o.id, o.message,
            o.response == null ? null : json.readValue(o.response, Proposal.class),
            o.status == 0 && !running ? "AI_PLANNING_INTERRUPTED" : o.errorCode, o.status == 0 && running, o.createdAt)).toList();
        var assessment = json.readValue(row.assessment, Assessment.class);
        var last = turns.isEmpty() ? null : turns.getLast();
        return new Session(row.id, row.version, List.of("ACTIVE", "SAVED", "DISCARDED").get(row.status), turns, questions,
            row.preview == null ? null : json.readValue(row.preview, Plan.class), row.rationale,
            row.status == 0 && row.draft != null && row.processingOperationId == null && questions.isEmpty() && PlanningRules.ready(assessment)
                && last != null && last.errorCode() == null && last.response() != null && last.response().questions().isEmpty(),
            running, running ? row.processingUntil : null, row.savedPlanId, row.updatedAt);
    }

    private List<AiPlanOperation> turnRows(UUID id) {
        return operations.selectList(new QueryWrapper<AiPlanOperation>().eq("session_id", id).eq("kind", "TURN").orderByAsc("created_at", "id"));
    }

    private List<Question> readQuestions(AiPlanSession row) {
        return Arrays.asList(json.readValue(row.questions, Question[].class));
    }

    private boolean running(AiPlanSession row) {
        return row.processingOperationId != null && clock.instant().isBefore(row.processingUntil);
    }

    AiPlanSession owned(UUID user, UUID id) {
        var row = sessions.selectOne(new QueryWrapper<AiPlanSession>().eq("id", id).eq("user_id", user));
        if (row == null) {
            throw problem(404, "AI_PLANNING_NOT_FOUND");
        }
        return row;
    }

    AiPlanSession editable(UUID user, UUID id, long version) {
        var row = owned(user, id);
        if (row.status != 0 || row.version != version) {
            throw conflict();
        }
        return row;
    }

    private AiPlanOperation replay(UUID user, UUID opId, UUID session, String kind, Object input) {
        var op = operations.selectById(opId);
        if (op != null && (!op.userId.equals(user) || !op.kind.equals(kind) || (session != null && !op.sessionId.equals(session)) || !op.requestHash.equals(hash(input)))) {
            throw conflict();
        }
        return op;
    }

    private AiPlanOperation record(UUID user, UUID session, UUID id, String kind, Object input, String message) {
        var op = new AiPlanOperation();
        op.id = id;
        op.userId = user;
        op.sessionId = session;
        op.kind = kind;
        op.requestHash = hash(input);
        op.message = message;
        op.status = 0;
        op.stage = "ASSESS";
        op.createdAt = clock.instant();
        operations.insert(op);
        return op;
    }

    private void done(AiPlanOperation op, String response) {
        operations.update(null, new UpdateWrapper<AiPlanOperation>().eq("id", op.id).set("status", 1)
            .set("response", response).set("stage", "DONE").set("error_code", null).set("completed_at", clock.instant()));
    }

    void failTurn(UUID user, UUID id, UUID operation, ApiProblem error) {
        tx.executeWithoutResult(s -> {
            users.lockExisting(user);
            var row = sessions.selectOne(new QueryWrapper<AiPlanSession>().eq("id", id).eq("user_id", user));
            if (row == null) {
                return;
            }
            if (row.status != 0 || !operation.equals(row.processingOperationId)) {
                return;
            }
            operations.update(null, new UpdateWrapper<AiPlanOperation>().eq("id", operation).eq("status", 0)
                .set("status", 2).set("error_code", error.code).set("error_status", error.status)
                .set("stage", "DONE").set("error_message_key", error.messageKey).set("completed_at", clock.instant()));
            historyLog.entry(row, "ERROR", Map.of("code", error.code));
            chat.interrupt(row, operation);
            chat.terminal(row, operation, true);
            clearProcessing(row);
            touch(row);
            chat.changed(row, operation);
        });
    }

    private void expire(AiPlanSession row) {
        if (row.processingOperationId != null) {
            var operation = row.processingOperationId;
            operations.update(null, new UpdateWrapper<AiPlanOperation>().eq("id", row.processingOperationId).eq("status", 0)
                .set("status", 2).set("error_code", "AI_PLANNING_INTERRUPTED").set("error_status", 504)
                .set("error_message_key", "problem.ai.AI_PLANNING_INTERRUPTED").set("completed_at", clock.instant()));
            chat.interrupt(row, operation);
            chat.terminal(row, operation, true);
            clearProcessing(row);
            chat.changed(row, operation);
        }
    }

    void clearProcessing(AiPlanSession row) {
        row.processingOperationId = null;
        row.processingUntil = null;
    }

    void touch(AiPlanSession row) {
        row.version++;
        row.updatedAt = clock.instant();
        sessions.update(row, new UpdateWrapper<AiPlanSession>().eq("id", row.id).eq("user_id", row.userId));
    }

    private String hash(Object input) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(json.writeValueAsBytes(input)));
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    <T> T decode(String content, Class<T> type) {
        try {
            String value = content.strip();
            if (value.startsWith("```")) {
                int start = value.indexOf('\n');
                if (start < 0 || !value.endsWith("```")) {
                    throw problem(502, "AI_RESPONSE_INVALID");
                }
                value = value.substring(start + 1, value.length() - 3).strip();
            }
            var strict = json.rebuild().enable(tools.jackson.databind.DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
                .enable(tools.jackson.databind.DeserializationFeature.FAIL_ON_TRAILING_TOKENS).build();
            var result = strict.readValue(value, type);
            if (result == null || !validator.validate(result).isEmpty()) {
                throw problem(502, "AI_RESPONSE_INVALID");
            }
            return result;
        } catch (RuntimeException e) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
    }

    List<AiUpstream.Message> prompt(String system, Object context) {
        var value = json.writeValueAsString(context);
        if (value.getBytes(StandardCharsets.UTF_8).length > 524288) {
            throw problem(400, "AI_PLANNING_CONTEXT_LIMIT");
        }
        return List.of(new AiUpstream.Message("system", system), new AiUpstream.Message("user", value));
    }

    void stage(UUID operation, String stage) {
        operations.update(null, new UpdateWrapper<AiPlanOperation>().eq("id", operation).eq("status", 0).set("stage", stage));
    }
}
