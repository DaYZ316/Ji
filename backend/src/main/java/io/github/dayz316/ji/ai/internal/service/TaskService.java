package io.github.dayz316.ji.ai.internal.service;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import io.github.dayz316.ji.ai.internal.entity.AiPlanOperation;
import io.github.dayz316.ji.ai.internal.entity.AiPlanSession;
import io.github.dayz316.ji.ai.internal.mapper.AiPlanOperationMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiPlanSessionMapper;
import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.training.api.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

import java.time.Clock;
import java.util.*;

import static io.github.dayz316.ji.ai.internal.service.AiService.problem;
import static io.github.dayz316.ji.ai.internal.service.PlanningModels.*;
import static io.github.dayz316.ji.ai.internal.service.TaskModels.*;

@Service
public class TaskService {
    private final AiPlanSessionMapper tasks;
    private final AiPlanOperationMapper operations;
    private final PlanningService planning;
    private final TrainingPlanning training;
    private final TrainingAdjustments adjustments;
    private final TaskHistory history;
    private final AiMemoryService memories;
    private final UserDirectory users;
    private final AiService ai;
    private final ExerciseCatalog catalog;
    private final io.github.dayz316.ji.identity.api.TrainingProfileQueries profiles;
    private final Clock clock;
    private final JsonMapper json;
    private final TransactionTemplate tx;
    private final AgentRuntime agent;
    private final org.springframework.context.MessageSource messages;

    public TaskService(AiPlanSessionMapper tasks, AiPlanOperationMapper operations, PlanningService planning, TrainingPlanning training,
                       TrainingAdjustments adjustments, TaskHistory history, AiMemoryService memories, UserDirectory users, AiService ai, ExerciseCatalog catalog,
                       io.github.dayz316.ji.identity.api.TrainingProfileQueries profiles, Clock clock, JsonMapper json, PlatformTransactionManager manager, AgentRuntime agent, org.springframework.context.MessageSource messages) {
        this.tasks = tasks;
        this.operations = operations;
        this.planning = planning;
        this.training = training;
        this.adjustments = adjustments;
        this.history = history;
        this.memories = memories;
        this.users = users;
        this.ai = ai;
        this.catalog = catalog;
        this.profiles = profiles;
        this.clock = clock;
        this.json = json;
        this.tx = new TransactionTemplate(manager);
        this.agent = agent;
        this.messages = messages;
    }

    public Slice<Card> list(UUID user, String filter, int page) {
        var query = new QueryWrapper<AiPlanSession>().eq("user_id", user);
        switch (filter) {
            case "OPEN" -> query.eq("status", 0);
            case "WAITING" ->
                query.eq("status", 0).isNull("processing_operation_id").and(q -> q.ne("questions", "[]").or().inSql("last_turn_operation_id", "select id from ai_task_operation where stage in ('WAITING','CLIENT')"));
            case "COMPLETED" -> query.eq("status", 1);
            case "ALL" -> {
            }
            default -> throw problem(400, "AI_RESPONSE_INVALID");
        }
        var found = tasks.selectPage(new Page<>(page + 1, 10), query.orderByDesc("updated_at", "id"));
        var ids = found.getRecords().stream().map(t -> t.lastTurnOperationId).filter(Objects::nonNull).toList();
        var latest = new HashMap<UUID, AiPlanOperation>();
        if (!ids.isEmpty()) {
            for (var op : operations.selectList(new QueryWrapper<AiPlanOperation>().select("id", "session_id", "status", "stage", "case when agent_state is null then null else '{}' end as agent_state").in("id", ids))) {
                latest.putIfAbsent(op.sessionId, op);
            }
        }
        return new Slice<>(found.getRecords().stream().map(t -> new Card(t.id, type(t), t.title, status(t), state(t, latest.get(t.id)),
            questions(t).isEmpty() ? t.rationale : questions(t).getFirst().text(), t.updatedAt)).toList(), page, (int) found.getPages(), found.getTotal());
    }

    public Task create(UUID user, Create input) {
        ai.requireUse(user);
        return tx.execute(s -> {
            users.lockExisting(user);
            var replay = history.replay(user, input.operationId(), null, "CREATE", input);
            if (replay != null) {
                return get(user, UUID.fromString(json.readTree(replay.response).asString()));
            }
            if (input.version() != 0) {
                throw problem(409, "AI_PLANNING_CONFLICT");
            }
            AiPlanSession parent = input.parentTaskId() == null ? null : planning.owned(user, input.parentTaskId());
            if (input.type() == TaskType.WORKOUT_ADJUSTMENT) {
                if (input.workoutId() == null) {
                    throw problem(400, "AI_RESPONSE_INVALID");
                }
                var workout = adjustments.adjustmentContext(user, input.workoutId());
                if (!workout.status().open()) {
                    throw problem(409, "AI_TASK_WORKOUT_FINISHED");
                }
            } else if (input.workoutId() != null) {
                adjustments.adjustmentContext(user, input.workoutId());
            }
            if (input.planId() != null) {
                adjustments.planningContext(user, input.planId());
            }
            var row = new AiPlanSession();
            row.id = UUID.randomUUID();
            row.userId = user;
            row.status = 0;
            row.version = 0L;
            row.taskType = switch (input.type()) {
                case TRAINING_PLAN -> 0;
                case WORKOUT_ADJUSTMENT -> 1;
                case AGENT -> 2;
            };
            row.trustLevel = AgentModels.Trust.TRUSTED.code();
            row.title = switch (input.type()) {
                case TRAINING_PLAN -> "制定训练计划";
                case WORKOUT_ADJUSTMENT -> "调整本次训练";
                case AGENT -> "和小迹对话";
            };
            if (row.taskType == 2) {
                row.titleAttempted = false;
            }
            row.workoutId = input.workoutId();
            row.contextPlanId = input.planId();
            row.parentTaskId = input.parentTaskId();
            row.assessment = "{\"facts\":{},\"questions\":[],\"muscles\":[],\"equipment\":[],\"exerciseNames\":[]}";
            row.questions = "[]";
            row.rationale = "";
            row.createdAt = clock.instant();
            row.updatedAt = row.createdAt;
            if (parent != null && parent.taskType == 0 && row.taskType == 0) {
                row.draft = parent.draft;
                row.preview = parent.preview;
                row.assessment = parent.assessment;
            }
            tasks.insert(row);
            if (row.preview != null) {
                history.artifact(row, "USER", json.readTree(row.preview));
                planning.touch(row);
            }
            history.done(user, input.operationId(), null, "CREATE", input, row.id);
            return get(user, row.id);
        });
    }

    public Task get(UUID user, UUID id) {
        var row = planning.owned(user, id);
        var last = latest(id);
        boolean running = row.processingOperationId != null && clock.instant().isBefore(row.processingUntil);
        boolean isAgent = row.taskType == 2 || (last != null && last.agentState != null);
        boolean ready = !isAgent && row.status == 0 && !running && row.processingOperationId == null && row.currentArtifactId != null && questions(row).isEmpty()
            && last != null && last.status == 1;
        String workoutName = row.workoutId == null ? null : adjustments.workoutName(user, row.workoutId);
        String planName = row.contextPlanId == null ? null : adjustments.planName(user, row.contextPlanId);
        return new Task(row.id, row.version, type(row), row.title, status(row), state(row, last),
            row.workoutId, workoutName, row.contextPlanId, planName, row.parentTaskId,
            row.savedPlanId, row.currentArtifactId, tree(row.draft), tree(row.preview), isAgent ? List.of() : questions(row), row.rationale, running, ready,
            row.processingOperationId, row.lastTurnOperationId, last != null && last.status == 2 ? last.errorCode : null, row.updatedAt,
            AgentModels.Trust.TRUSTED, isAgent,
            row.taskType == 2 && Boolean.TRUE.equals(row.titleGenerating),
            last != null && last.status == 2 ? messages.getMessage(last.errorMessageKey == null ? "problem.ai.AI_UPSTREAM_FAILED" : last.errorMessageKey, null, org.springframework.context.i18n.LocaleContextHolder.getLocale()) : null);
    }

    public Slice<Entry> entries(UUID user, UUID id, int page) {
        planning.owned(user, id);
        return history.entries(id, page);
    }

    public Slice<Artifact> artifacts(UUID user, UUID id, int page) {
        planning.owned(user, id);
        return history.artifacts(id, page);
    }

    public FeedbackUpdate feedback(UUID user, UUID id, UUID entryId, FeedbackUpdate input) {
        planning.owned(user, id);
        return history.feedback(user, id, entryId, input);
    }

    public Task submit(UUID user, UUID id, TurnInput input) {
        agent.submit(user, id, input);
        return get(user, id);
    }

    public Task resubmit(UUID user, UUID id, UUID entryId, Resubmit input) {
        agent.resubmit(user, id, entryId, input);
        return get(user, id);
    }

    public Task draft(UUID user, UUID id, DraftUpdate input) {
        if (planning.owned(user, id).taskType == 0) {
            if (input.plan() == null || input.adjustment() != null) {
                throw problem(400, "AI_RESPONSE_INVALID");
            }
            planning.draft(user, id, new DraftInput(input.operationId(), input.version(), input.plan()));
            return get(user, id);
        }
        return tx.execute(s -> {
            users.lockExisting(user);
            if (history.replay(user, input.operationId(), id, "DRAFT", input) != null) {
                return get(user, id);
            }
            var row = planning.editable(user, id, input.version());
            if (!get(user, id).canApply() || input.adjustment() == null || input.plan() != null) {
                throw problem(409, "AI_PLANNING_CONFLICT");
            }
            var preview = adjustments.previewAdjustment(user, row.workoutId, input.adjustment());
            row.draft = json.writeValueAsString(input.adjustment());
            row.preview = json.writeValueAsString(preview);
            history.artifact(row, "USER", preview);
            history.entry(row, "EDIT", Map.of("artifactRevisionId", row.currentArtifactId));
            planning.touch(row);
            history.done(user, input.operationId(), id, "DRAFT", input, null);
            return get(user, id);
        });
    }

    public Task apply(UUID user, UUID id, Apply input) {
        return tx.execute(s -> {
            users.lockExisting(user);
            if (history.replay(user, input.operationId(), id, "SAVE", input) != null) {
                return get(user, id);
            }
            var row = planning.editable(user, id, input.version());
            if (!input.artifactRevisionId().equals(row.currentArtifactId) || !get(user, id).canApply()) {
                throw problem(409, "AI_PLANNING_CONFLICT");
            }
            if (row.trustLevel == 0) {
                throw problem(403, "AI_TOOL_FORBIDDEN");
            }
            Object result;
            if (row.taskType == 0) {
                var draft = json.readValue(row.draft, TrainingPlanning.Draft.class);
                training.previewPlan(user, draft);
                var plan = training.createPlan(user, new TrainingModels.PlanInput(input.operationId(), clock.instant(), 0, draft.name(), draft.notes(), draft.exercises()));
                row.savedPlanId = plan.id();
                result = Map.of("planId", plan.id(), "artifactRevisionId", row.currentArtifactId);
            } else {
                if (row.workoutId == null) {
                    throw problem(404, "AI_PLANNING_NOT_FOUND");
                }
                var workout = adjustments.applyAdjustment(user, row.workoutId, input.operationId(), clock.instant(), json.readValue(row.draft, TrainingAdjustments.Adjustment.class));
                result = Map.of("workoutId", workout.id(), "workoutVersion", workout.version(), "artifactRevisionId", row.currentArtifactId);
            }
            row.status = 1;
            planning.touch(row);
            history.entry(row, "APPLY", result);
            history.done(user, input.operationId(), id, "SAVE", input, result);
            return get(user, id);
        });
    }

    public Task cancel(UUID user, UUID id, Mutation input) {
        planning.discard(user, id, input);
        return get(user, id);
    }

    public void delete(UUID user, UUID id, Delete input) {
        tx.executeWithoutResult(s -> {
            users.lockExisting(user);
            var row = tasks.selectOne(new QueryWrapper<AiPlanSession>().eq("id", id).eq("user_id", user));
            var replayInput = List.of(id, input);
            if (history.replay(user, input.operationId(), null, "DELETE", replayInput) != null) {
                return;
            }
            if (row == null) {
                throw problem(404, "AI_PLANNING_NOT_FOUND");
            }
            if (row.version != input.version()) {
                throw problem(409, "AI_PLANNING_CONFLICT");
            }
            if (input.deleteMemories()) {
                memories.deleteFromTask(user, id);
            }
            tasks.deleteById(id);
            history.done(user, input.operationId(), null, "DELETE", replayInput, null);
        });
    }

    public Task memoryDecision(UUID user, UUID id, MemoryDecision input) {
        return tx.execute(s -> {
            users.lockExisting(user);
            if (history.replay(user, input.operationId(), id, "MEMORY", input) != null) {
                return get(user, id);
            }
            var row = planning.owned(user, id);
            if (row.version != input.version() || row.processingOperationId != null) {
                throw problem(409, "AI_PLANNING_CONFLICT");
            }
            if (input.accept() && row.trustLevel == 0) {
                throw problem(403, "AI_TOOL_FORBIDDEN");
            }
            var entry = history.ownedEntry(user, id, input.entryId());
            if (!"ASSISTANT".equals(entry.kind) || history.decided(id, entry.id, input.proposalId())) {
                throw problem(409, "AI_PLANNING_CONFLICT");
            }
            var reply = json.readValue(entry.content, Reply.class);
            var offer = reply.memories().stream().filter(m -> m.id().equals(input.proposalId())).findFirst().orElseThrow(() -> problem(400, "AI_RESPONSE_INVALID"));
            if (input.accept()) {
                memories.accept(user, id, offer);
            }
            history.entry(row, "MEMORY", Map.of("entryId", entry.id, "proposalId", offer.id(), "accepted", input.accept()));
            planning.touch(row);
            history.done(user, input.operationId(), id, "MEMORY", input, null);
            return get(user, id);
        });
    }

    void process(UUID user, UUID id, TurnInput input) {
        if (operations.selectById(input.operationId()).agentState != null) {
            agent.process(user, id, input.operationId());
            return;
        }
        if (planning.owned(user, id).taskType == 0) {
            planning.processTurn(user, id, input);
            return;
        }
        long deadline = System.nanoTime() + 120_000_000_000L;
        try {
            var row = planning.owned(user, id);
            if (row.workoutId == null) {
                throw problem(404, "AI_PLANNING_NOT_FOUND");
            }
            var workout = adjustments.adjustmentContext(user, row.workoutId);
            if (!workout.status().open()) {
                throw problem(409, "AI_TASK_WORKOUT_FINISHED");
            }
            var turns = operations.selectList(new QueryWrapper<AiPlanOperation>().eq("session_id", id).eq("kind", "TURN").orderByDesc("created_at", "id").last("LIMIT 12"));
            Collections.reverse(turns);
            var pool = catalog.planningCandidates(user, List.of(), List.of(), List.of(), workout.exercises().stream().map(TrainingModels.WorkoutItem::exerciseId).toList());
            var context = new LinkedHashMap<String, Object>();
            context.put("workout", workout);
            context.put("profile", profiles.trainingProfile(user));
            context.put("confirmedMemories", memories.list(user));
            context.put("conversation", turns.stream().map(t -> Map.of("user", t.message, "assistant", t.response == null ? "" : t.response)).toList());
            context.put("currentDraft", tree(row.draft));
            context.put("candidates", pool.items());
            planning.stage(input.operationId(), "GENERATE");
            var target = ai.selectedTarget(user);
            var proposal = ai.generate(user, target, planning.prompt(AdjustmentPrompts.PROPOSE, context), deadline, c -> planning.decode(c, AdjustmentProposal.class), id);
            TrainingAdjustments.Preview preview = null;
            if (proposal.questions().isEmpty()) {
                if (proposal.adjustment() == null || proposal.adjustment().workoutVersion() != workout.version()) {
                    throw problem(502, "AI_RESPONSE_INVALID");
                }
                var allowed = new HashSet<>(pool.items().stream().map(ExerciseCatalog.PlanningCandidate::id).toList());
                allowed.addAll(workout.exercises().stream().map(TrainingModels.WorkoutItem::exerciseId).toList());
                if (proposal.adjustment().exercises().stream().anyMatch(e -> !allowed.contains(e.exerciseId()))) {
                    throw problem(502, "AI_RESPONSE_INVALID");
                }
                validateLoads(workout, proposal, turns.stream().map(t -> t.message).toList());
                preview = adjustments.previewAdjustment(user, row.workoutId, proposal.adjustment());
            }
            if (System.nanoTime() > deadline) {
                throw problem(504, "AI_UPSTREAM_TIMEOUT");
            }
            var generated = preview;
            tx.executeWithoutResult(s -> {
                users.lockExisting(user);
                var latest = tasks.selectOne(new QueryWrapper<AiPlanSession>().eq("id", id).eq("user_id", user));
                if (latest == null || latest.status != 0 || !input.operationId().equals(latest.processingOperationId) || !clock.instant().isBefore(latest.processingUntil)) {
                    return;
                }
                latest.questions = json.writeValueAsString(proposal.questions());
                latest.rationale = proposal.rationale();
                if (generated != null) {
                    latest.draft = json.writeValueAsString(proposal.adjustment());
                    latest.preview = json.writeValueAsString(generated);
                    history.artifact(latest, "MODEL", generated);
                }
                history.entry(latest, "ASSISTANT", new Reply(proposal.questions(), proposal.rationale(), memories.offers(user, proposal.memories(), turns.stream().map(t -> t.message).toList())));
                planning.clearProcessing(latest);
                planning.touch(latest);
                operations.update(null, new com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper<AiPlanOperation>().eq("id", input.operationId())
                    .set("status", 1).set("stage", "DONE").set("response", json.writeValueAsString(proposal)).set("completed_at", clock.instant()));
            });
        } catch (RuntimeException ex) {
            planning.failTurn(user, id, input.operationId(), ex instanceof ApiProblem p ? p : problem(502, "AI_UPSTREAM_FAILED"));
        }
    }

    private void validateLoads(TrainingModels.Session workout, AdjustmentProposal proposal, List<String> messages) {
        var original = new HashMap<UUID, TrainingModels.SetView>();
        var parents = new HashMap<UUID, UUID>();
        workout.exercises().forEach(e -> e.sets().forEach(s -> original.put(s.id(), s)));
        workout.exercises().forEach(e -> e.sets().forEach(s -> parents.put(s.id(), e.exerciseId())));
        for (var item : proposal.adjustment().exercises()) {
            for (var set : item.sets()) {
                var weight = set.target().values() == null ? null : set.target().values().weight();
                var old = set.setId() == null ? null : original.get(set.setId());
                boolean weighted = Set.of(ExerciseModels.RecordType.WEIGHT_REPS, ExerciseModels.RecordType.ASSISTED_REPS, ExerciseModels.RecordType.WEIGHT_DURATION).contains(item.recordType());
                if (!weighted) {
                    continue;
                }
                if (old != null && item.exerciseId().equals(parents.get(set.setId())) && (weight == null ? old.target().weight() == null : old.target().weight() != null && weight.compareTo(old.target().weight()) == 0)) {
                    continue;
                }
                var fact = proposal.load();
                var conditions = new Assessment(fact == null ? Map.of() : Map.of("load", fact), List.of(), List.of(), List.of(), List.of());
                var draft = new TrainingPlanning.Draft("本次调整", "", List.of(new TrainingModels.PlanItemInput(item.exerciseId(), item.recordType(), item.restSeconds(), item.notes(), List.of(set.target()))));
                if (fact == null || messages.stream().noneMatch(m -> m.contains(fact.evidence())) || !PlanningRules.loadConfirmed(conditions, draft)) {
                    throw problem(502, "AI_RESPONSE_INVALID");
                }
            }
        }
    }

    private Object tree(String value) {
        return value == null ? null : json.readTree(value);
    }

    private List<Question> questions(AiPlanSession row) {
        return Arrays.asList(json.readValue(row.questions, Question[].class));
    }

    private TaskType type(AiPlanSession row) {
        return switch (row.taskType) {
            case 0 -> TaskType.TRAINING_PLAN;
            case 1 -> TaskType.WORKOUT_ADJUSTMENT;
            default -> TaskType.AGENT;
        };
    }

    private String status(AiPlanSession row) {
        return List.of("OPEN", "COMPLETED", "CANCELLED").get(row.status);
    }

    private AiPlanOperation latest(UUID id) {
        var task = tasks.selectById(id);
        return task == null || task.lastTurnOperationId == null ? null : operations.selectById(task.lastTurnOperationId);
    }

    private String state(AiPlanSession row, AiPlanOperation last) {
        if (row.status != 0) {
            return status(row);
        }
        if (row.processingOperationId != null) {
            return clock.instant().isBefore(row.processingUntil) ? last != null && "QUEUED".equals(last.stage) ? "QUEUED" : "GENERATING" : "FAILED";
        }
        if (last != null && last.status == 2) {
            return "FAILED";
        }
        if (last != null && "STOPPED".equals(last.stage)) {
            return "STOPPED";
        }
        if (last != null && Set.of("WAITING", "CLIENT", "QUESTIONS").contains(last.stage)) {
            return "WAITING";
        }
        if (last != null && last.agentState != null) {
            return "ANSWERED";
        }
        if (!questions(row).isEmpty()) {
            return "WAITING";
        }
        return row.currentArtifactId == null ? "NEW" : "READY";
    }
}
