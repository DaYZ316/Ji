package io.github.dayz316.ji.ai.internal.service;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper;
import io.github.dayz316.ji.ai.internal.config.AiProperties;
import io.github.dayz316.ji.ai.internal.entity.AiEditProposal;
import io.github.dayz316.ji.ai.internal.mapper.AiEditProposalMapper;
import io.github.dayz316.ji.ai.internal.service.AiEditModels.*;
import io.github.dayz316.ji.ai.internal.service.AiModels.Source;
import io.github.dayz316.ji.ai.internal.service.AiModels.Target;
import io.github.dayz316.ji.ai.internal.service.AiModels.Workload;
import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.nutrition.api.NutritionAgentAccess;
import io.github.dayz316.ji.nutrition.api.NutritionModels.*;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.shared.api.RequestIds;
import io.github.dayz316.ji.training.api.ExerciseCatalog;
import io.github.dayz316.ji.training.api.ExerciseCatalog.PlanningCandidate;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import io.github.dayz316.ji.training.api.TrainingAdjustments;
import io.github.dayz316.ji.training.api.TrainingAdjustments.ExercisePatch;
import io.github.dayz316.ji.training.api.TrainingAdjustments.Patch;
import io.github.dayz316.ji.training.api.TrainingAdjustments.SetPatch;
import io.github.dayz316.ji.training.api.TrainingAgentAccess;
import io.github.dayz316.ji.training.api.TrainingModels;
import io.github.dayz316.ji.training.api.TrainingModels.*;
import jakarta.validation.Validator;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.i18n.LocaleContext;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.DateTimeException;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Future;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.Function;
import java.util.stream.Collectors;

import static io.github.dayz316.ji.ai.internal.service.AiService.problem;

/**
 * Ephemeral, lightweight AI edit proposals with before/after preview and immediate physical
 * destruction upon confirmation or discard. Never writes to ai_task or permanent chat history.
 */
@Service
public class AiEditService {
    private static final Logger log = LoggerFactory.getLogger(AiEditService.class);
    private static final int MAX_ACTIVE_PER_USER = 5;
    private static final int MAX_TURNS = 6;
    private static final Duration PROPOSAL_TTL = Duration.ofHours(24);
    private static final Duration GENERATING_STALE_TIMEOUT = Duration.ofMinutes(15);
    private static final BigDecimal NINE = new BigDecimal("9");
    private static final LocalDate MIN_DATE = LocalDate.of(2000, 1, 1);

    private final AiService ai;
    private final AiProperties properties;
    private final AiEditProposalMapper proposals;
    private final TrainingAgentAccess training;
    private final TrainingAdjustments adjustments;
    private final ExerciseCatalog catalog;
    private final NutritionAgentAccess nutrition;
    private final UserDirectory users;
    private final ChatUpdates chatUpdates;
    private final Validator validator;
    private final JsonMapper json;
    private final JsonMapper strictJson;
    private final Clock clock;
    private final TransactionTemplate tx;
    private final ExecutorService taskExecutor;
    private final ConcurrentHashMap<UUID, RunningGeneration> running = new ConcurrentHashMap<>();

    public AiEditService(AiService ai,
                         AiProperties properties,
                         AiEditProposalMapper proposals,
                         TrainingAgentAccess training,
                         TrainingAdjustments adjustments,
                         ExerciseCatalog catalog,
                         NutritionAgentAccess nutrition,
                         UserDirectory users,
                         ChatUpdates chatUpdates,
                         Validator validator,
                         JsonMapper json,
                         Clock clock,
                         PlatformTransactionManager manager,
                         @Qualifier("aiTaskExecutor") ExecutorService taskExecutor) {
        this.ai = ai;
        this.properties = properties;
        this.proposals = proposals;
        this.training = training;
        this.adjustments = adjustments;
        this.catalog = catalog;
        this.nutrition = nutrition;
        this.users = users;
        this.chatUpdates = chatUpdates;
        this.validator = validator;
        this.json = json;
        this.strictJson = json.rebuild()
            .enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
            .enable(DeserializationFeature.FAIL_ON_TRAILING_TOKENS)
            .build();
        this.clock = clock;
        this.tx = new TransactionTemplate(manager);
        this.taskExecutor = taskExecutor;
    }

    public EditProposalView submit(UUID user, CreateEditRequest request) {
        Target target = ensureAiReady(user);
        ZoneId zone = parseZone(request.timeZone());
        String instruction = request.instruction().strip();
        if (instruction.isEmpty()) {
            throw problem(400, "AI_INVALID");
        }
        EditTargetType targetType = request.targetType();
        UUID targetId = normalizeTargetId(targetType, request.targetId());
        String targetKey = targetKey(targetId);

        LoadedTarget loaded = loadTarget(user, targetType, targetId, zone, instruction);
        Instant now = now();
        Locale locale = resolveLocale(user);

        AiEditProposal row = tx.execute(status -> {
            users.lockExisting(user);
            markStaleGeneratingAsFailed(user, now);

            var existing = proposals.selectOne(new QueryWrapper<AiEditProposal>()
                .eq("user_id", user)
                .eq("target_type", targetType.code())
                .eq("target_key", targetKey));
            if (existing != null) {
                if (existing.status == EditProposalStatus.GENERATING.code()) {
                    throw problem(409, "AI_EDIT_GENERATING");
                }
                proposals.deleteById(existing.id);
            }

            long activeCount = proposals.selectCount(new QueryWrapper<AiEditProposal>()
                .eq("user_id", user)
                .gt("expires_at", now));
            if (activeCount >= MAX_ACTIVE_PER_USER) {
                throw problem(409, "AI_EDIT_LIMIT_REACHED");
            }

            var entity = new AiEditProposal();
            entity.id = UUID.randomUUID();
            entity.userId = user;
            entity.targetType = targetType.code();
            entity.targetId = targetId;
            entity.targetKey = targetKey;
            entity.targetName = truncate(loaded.targetName(), 120);
            entity.timeZone = zone.getId();
            entity.baseVersion = loaded.baseVersion();
            entity.status = EditProposalStatus.GENERATING.code();
            entity.turnCount = 1;
            entity.summary = "";
            entity.beforeJson = json.writeValueAsString(loaded.beforeSnapshot());
            entity.afterJson = null;
            entity.diffJson = null;
            entity.applyPayload = null;
            entity.turnsJson = json.writeValueAsString(List.of(
                new EditTurnView(1, instruction, "", now)));
            entity.failureCode = null;
            entity.createdAt = now;
            entity.updatedAt = now;
            entity.expiresAt = now.plus(PROPOSAL_TTL);
            proposals.insert(entity);
            return entity;
        });

        dispatchAsync(row.id, user, target, targetType, targetId, loaded, null,
            List.of(new EditTurnView(1, instruction, "", now)), zone, locale, now);
        return toView(row);
    }

    public EditProposalView refine(UUID user, UUID id, RefineEditRequest request) {
        Target target = ensureAiReady(user);
        String instruction = request.instruction().strip();
        if (instruction.isEmpty()) {
            throw problem(400, "AI_INVALID");
        }
        Instant now = now();
        Locale locale = resolveLocale(user);

        AiEditProposal updated = tx.execute(status -> {
            users.lockExisting(user);
            markStaleGeneratingAsFailed(user, now);
            var row = ownedProposal(user, id, now);
            if (row.status == EditProposalStatus.GENERATING.code()) {
                throw problem(409, "AI_EDIT_GENERATING");
            }
            if (row.turnCount >= MAX_TURNS) {
                throw problem(400, "AI_EDIT_TOO_MANY_TURNS");
            }
            var turns = new ArrayList<>(readTurns(row.turnsJson));
            int nextTurn = row.turnCount + 1;
            turns.add(new EditTurnView(nextTurn, instruction, "", now));

            String encodedTurns = json.writeValueAsString(turns);
            proposals.update(null, new UpdateWrapper<AiEditProposal>()
                .eq("id", id)
                .eq("user_id", user)
                .set("status", EditProposalStatus.GENERATING.code())
                .set("turn_count", nextTurn)
                .set("turns_json", encodedTurns)
                .set("failure_code", null)
                .set("updated_at", now)
                .set("expires_at", now.plus(PROPOSAL_TTL)));
            row.status = EditProposalStatus.GENERATING.code();
            row.turnCount = nextTurn;
            row.turnsJson = encodedTurns;
            row.failureCode = null;
            row.updatedAt = now;
            row.expiresAt = now.plus(PROPOSAL_TTL);
            return row;
        });

        EditTargetType targetType = EditTargetType.fromCode(updated.targetType);
        ZoneId zone = parseZone(updated.timeZone);
        List<EditTurnView> allTurns = readTurns(updated.turnsJson);
        String allInstructions = allTurns.stream()
            .map(EditTurnView::instruction)
            .collect(Collectors.joining("; "));
        LoadedTarget loaded = loadTarget(user, targetType, updated.targetId, zone, allInstructions);
        Object originalBefore = json.readTree(updated.beforeJson);
        LoadedTarget generationTarget = new LoadedTarget(
            updated.targetName, updated.baseVersion, loaded.routePath(),
            originalBefore, loaded.contextExtras(), loaded.candidates(), loaded.availablePlanIds(), loaded.workoutSession());
        Object previousDraft = updated.afterJson == null ? null : json.readTree(updated.afterJson);

        dispatchAsync(updated.id, user, target, targetType, updated.targetId, generationTarget, previousDraft,
            allTurns, zone, locale, updated.updatedAt);
        return toView(updated);
    }

    public EditProposalView rebase(UUID user, UUID id) {
        Target target = ensureAiReady(user);
        Instant now = now();
        Locale locale = resolveLocale(user);

        AiEditProposal row = tx.execute(status -> {
            users.lockExisting(user);
            markStaleGeneratingAsFailed(user, now);
            var found = ownedProposal(user, id, now);
            if (found.status == EditProposalStatus.GENERATING.code()) {
                throw problem(409, "AI_EDIT_GENERATING");
            }
            return found;
        });
        EditTargetType targetType = EditTargetType.fromCode(row.targetType);
        ZoneId zone = parseZone(row.timeZone);
        List<EditTurnView> existingTurns = readTurns(row.turnsJson);
        String combinedInstruction = existingTurns.stream()
            .map(EditTurnView::instruction)
            .collect(Collectors.joining("; "));
        LoadedTarget loaded = loadTarget(user, targetType, row.targetId, zone, combinedInstruction);

        AiEditProposal updated = tx.execute(status -> {
            users.lockExisting(user);
            markStaleGeneratingAsFailed(user, now);
            var locked = ownedProposal(user, id, now);
            if (locked.status == EditProposalStatus.GENERATING.code()) {
                throw problem(409, "AI_EDIT_GENERATING");
            }
            String encodedBefore = json.writeValueAsString(loaded.beforeSnapshot());
            String safeName = truncate(loaded.targetName(), 120);
            proposals.update(null, new UpdateWrapper<AiEditProposal>()
                .eq("id", id)
                .eq("user_id", user)
                .set("target_name", safeName)
                .set("base_version", loaded.baseVersion())
                .set("status", EditProposalStatus.GENERATING.code())
                .set("summary", "")
                .set("before_json", encodedBefore)
                .set("after_json", null)
                .set("diff_json", null)
                .set("apply_payload", null)
                .set("failure_code", null)
                .set("updated_at", now)
                .set("expires_at", now.plus(PROPOSAL_TTL)));
            locked.targetName = safeName;
            locked.baseVersion = loaded.baseVersion();
            locked.status = EditProposalStatus.GENERATING.code();
            locked.summary = "";
            locked.beforeJson = encodedBefore;
            locked.afterJson = null;
            locked.diffJson = null;
            locked.applyPayload = null;
            locked.failureCode = null;
            locked.updatedAt = now;
            locked.expiresAt = now.plus(PROPOSAL_TTL);
            return locked;
        });

        dispatchAsync(updated.id, user, target, targetType, updated.targetId, loaded, null,
            existingTurns, zone, locale, now);
        return toView(updated);
    }

    public ConfirmEditResponse confirm(UUID user, UUID id) {
        Instant now = now();
        AiEditProposal row = tx.execute(status -> {
            users.lockExisting(user);
            markStaleGeneratingAsFailed(user, now);
            var found = ownedProposal(user, id, now);
            if (found.status == EditProposalStatus.GENERATING.code()) {
                throw problem(409, "AI_EDIT_GENERATING");
            }
            if (found.status != EditProposalStatus.READY.code() || found.applyPayload == null) {
                throw problem(400, "AI_INVALID");
            }
            return found;
        });

        EditTargetType targetType = EditTargetType.fromCode(row.targetType);
        List<String> notices;
        try {
            notices = applyDomainEdit(user, row, targetType, now);
        } catch (ApiProblem ex) {
            if (ex.status == 409 && isVersionConflictCode(ex.code)) {
                throw problem(409, "AI_EDIT_STALE");
            }
            throw ex;
        }

        // Destroy all temporary dialogue turns and proposal artifacts immediately after domain write succeeds.
        tx.executeWithoutResult(status -> {
            users.lockExisting(user);
            proposals.delete(new QueryWrapper<AiEditProposal>().eq("id", id).eq("user_id", user));
            chatUpdates.aiEditEventInTx(user, id, targetType.name(), row.targetId, row.targetName, "APPLIED", null);
        });

        return new ConfirmEditResponse(
            targetType,
            row.targetId,
            row.targetName,
            routePathFor(targetType, row.targetId, row.beforeJson),
            notices);
    }

    public void discard(UUID user, UUID id) {
        Instant now = now();
        tx.executeWithoutResult(status -> {
            users.lockExisting(user);
            var row = proposals.selectOne(new QueryWrapper<AiEditProposal>()
                .eq("id", id)
                .eq("user_id", user));
            if (row == null || !row.expiresAt.isAfter(now)) {
                if (row != null) {
                    proposals.deleteById(row.id);
                }
                throw problem(404, "AI_EDIT_NOT_FOUND");
            }
            EditTargetType targetType = EditTargetType.fromCode(row.targetType);
            proposals.delete(new QueryWrapper<AiEditProposal>().eq("id", id).eq("user_id", user));
            chatUpdates.aiEditEventInTx(user, id, targetType.name(), row.targetId, row.targetName, "DISCARDED", null);
        });
        cancelRunning(id);
    }

    public StopEditResponse stop(UUID user, UUID id) {
        Instant now = now();
        StopEditResponse response = tx.execute(status -> {
            users.lockExisting(user);
            markStaleGeneratingAsFailed(user, now);
            var row = proposals.selectOne(new QueryWrapper<AiEditProposal>()
                .eq("id", id)
                .eq("user_id", user));
            if (row == null || !row.expiresAt.isAfter(now)) {
                if (row != null) {
                    proposals.deleteById(row.id);
                }
                return new StopEditResponse(false, null);
            }
            if (row.status != EditProposalStatus.GENERATING.code()) {
                return new StopEditResponse(false, toView(row));
            }
            EditTargetType targetType = EditTargetType.fromCode(row.targetType);
            boolean hasPreviousDraft = row.afterJson != null && row.diffJson != null && row.applyPayload != null;
            if (hasPreviousDraft) {
                var turns = new ArrayList<>(readTurns(row.turnsJson));
                if (turns.size() > 1 && (turns.getLast().summary() == null || turns.getLast().summary().isBlank())) {
                    turns.removeLast();
                }
                String encodedTurns = json.writeValueAsString(turns);
                Instant expiresAt = now.plus(PROPOSAL_TTL);
                proposals.update(null, new UpdateWrapper<AiEditProposal>()
                    .eq("id", id)
                    .eq("user_id", user)
                    .set("status", EditProposalStatus.READY.code())
                    .set("turn_count", turns.size())
                    .set("turns_json", encodedTurns)
                    .set("failure_code", null)
                    .set("updated_at", now)
                    .set("expires_at", expiresAt));
                row.status = EditProposalStatus.READY.code();
                row.turnCount = turns.size();
                row.turnsJson = encodedTurns;
                row.failureCode = null;
                row.updatedAt = now;
                row.expiresAt = expiresAt;
                chatUpdates.aiEditEventInTx(user, id, targetType.name(), row.targetId, row.targetName, "READY", null);
                return new StopEditResponse(true, toView(row));
            }
            proposals.delete(new QueryWrapper<AiEditProposal>().eq("id", id).eq("user_id", user));
            chatUpdates.aiEditEventInTx(user, id, targetType.name(), row.targetId, row.targetName, "DISCARDED", null);
            return new StopEditResponse(true, null);
        });
        cancelRunning(id);
        return response == null ? new StopEditResponse(false, null) : response;
    }

    public List<EditProposalView> listPending(UUID user) {
        Instant now = now();
        List<AiEditProposal> rows = tx.execute(status -> {
            markStaleGeneratingAsFailed(user, now);
            return proposals.selectList(new QueryWrapper<AiEditProposal>()
                .eq("user_id", user)
                .gt("expires_at", now)
                .orderByDesc("updated_at", "id"));
        });
        return rows == null ? List.of() : rows.stream().map(this::toView).toList();
    }

    public EditProposalView get(UUID user, UUID id) {
        Instant now = now();
        AiEditProposal row = tx.execute(status -> {
            markStaleGeneratingAsFailed(user, now);
            return ownedProposal(user, id, now);
        });
        return toView(row);
    }

    public void cleanup() {
        Instant now = now();
        for (int batch = 0; batch < 10; batch++) {
            var expired = proposals.selectList(new QueryWrapper<AiEditProposal>()
                .select("id")
                .le("expires_at", now)
                .orderByAsc("expires_at", "id")
                .last("LIMIT 500"));
            if (expired.isEmpty()) {
                return;
            }
            proposals.deleteByIds(expired.stream().map(r -> r.id).toList());
            if (expired.size() < 500) {
                return;
            }
        }
    }

    private void dispatchAsync(UUID proposalId,
                               UUID user,
                               Target target,
                               EditTargetType targetType,
                               UUID targetId,
                               LoadedTarget loaded,
                               Object previousDraft,
                               List<EditTurnView> turns,
                               ZoneId zone,
                               Locale locale,
                               Instant expectedUpdatedAt) {
        var run = new RunningGeneration(new AtomicBoolean(), new AtomicReference<>());
        var previous = running.put(proposalId, run);
        if (previous != null) {
            previous.cancel();
        }
        try {
            Future<?> submitted = taskExecutor.submit(RequestIds.wrap(() ->
                runGeneration(proposalId, user, target, targetType, targetId, loaded, previousDraft,
                    turns, zone, locale, expectedUpdatedAt, run)));
            run.future().set(submitted);
            if (run.stopRequested().get()) {
                submitted.cancel(true);
            }
        } catch (RejectedExecutionException ex) {
            running.remove(proposalId, run);
            markFailed(proposalId, user, targetType, targetId, loaded.targetName(), expectedUpdatedAt, "AI_UPSTREAM_BUSY");
            throw problem(503, "AI_UPSTREAM_BUSY").retryAfter(5);
        }
    }

    private void cancelRunning(UUID proposalId) {
        var active = running.remove(proposalId);
        if (active != null) {
            active.cancel();
        }
    }

    private void runGeneration(UUID proposalId,
                               UUID user,
                               Target target,
                               EditTargetType targetType,
                               UUID targetId,
                               LoadedTarget loaded,
                               Object previousDraft,
                               List<EditTurnView> turns,
                               ZoneId zone,
                               Locale locale,
                               Instant expectedUpdatedAt,
                               RunningGeneration run) {
        LocaleContext previousLocale = LocaleContextHolder.getLocaleContext();
        LocaleContextHolder.setLocale(locale);
        boolean english = "en".equalsIgnoreCase(locale.getLanguage());
        try {
            if (run.stopRequested().get() || Thread.currentThread().isInterrupted()) {
                return;
            }
            var context = new LinkedHashMap<String, Object>();
            context.put("today", now().atZone(zone).toLocalDate().toString());
            context.put("timeZone", zone.getId());
            context.put("originalState", loaded.beforeSnapshot());
            if (previousDraft != null) {
                context.put("previousDraft", previousDraft);
            }
            if (!loaded.contextExtras().isEmpty()) {
                context.putAll(loaded.contextExtras());
            }
            context.put("instructions", turns.stream().map(t -> Map.of(
                "turn", t.turn(),
                "instruction", t.instruction()
            )).toList());

            String system = AiEditPrompts.systemPrompt(targetType, english);
            var messages = List.of(
                new AiUpstream.Message("system", system),
                new AiUpstream.Message("user", json.writeValueAsString(context)));

            long deadline = System.nanoTime() + properties.tasks().activeTimeout().toNanos();
            GeneratedProposal generated = ai.generateFast(user, target, messages, deadline,
                content -> decodeAndBuildProposal(targetType, loaded, content, zone, english));

            if (generated.diffs().isEmpty()) {
                throw problem(400, "AI_EDIT_NO_CHANGES");
            }

            Instant now = now();
            var updatedTurns = new ArrayList<EditTurnView>(turns.size());
            for (int i = 0; i < turns.size(); i++) {
                var item = turns.get(i);
                if (i == turns.size() - 1) {
                    updatedTurns.add(new EditTurnView(item.turn(), item.instruction(), generated.summary(), now));
                } else {
                    updatedTurns.add(item);
                }
            }

            tx.executeWithoutResult(status -> {
                users.lockExisting(user);
                var current = proposals.selectOne(new QueryWrapper<AiEditProposal>()
                    .eq("id", proposalId)
                    .eq("user_id", user));
                if (current == null || !sameInstant(expectedUpdatedAt, current.updatedAt)
                    || current.status != EditProposalStatus.GENERATING.code()) {
                    return;
                }
                proposals.update(null, new UpdateWrapper<AiEditProposal>()
                    .eq("id", proposalId)
                    .eq("user_id", user)
                    .set("status", EditProposalStatus.READY.code())
                    .set("summary", truncate(generated.summary(), 400))
                    .set("after_json", json.writeValueAsString(generated.afterSnapshot()))
                    .set("diff_json", json.writeValueAsString(generated.diffs()))
                    .set("apply_payload", json.writeValueAsString(generated.applyPayload()))
                    .set("turns_json", json.writeValueAsString(updatedTurns))
                    .set("failure_code", null)
                    .set("updated_at", now)
                    .set("expires_at", now.plus(PROPOSAL_TTL)));
                chatUpdates.aiEditEventInTx(user, proposalId, targetType.name(), targetId,
                    current.targetName, "READY", null);
            });
        } catch (RuntimeException ex) {
            if (run.stopRequested().get() || Thread.currentThread().isInterrupted()) {
                log.debug("AI quick edit generation stopped for proposalId={}, targetType={}", proposalId, targetType);
                return;
            }
            if (ex instanceof ApiProblem p) {
                log.warn("AI quick edit generation failed for proposalId={}, targetType={}, code={}",
                    proposalId, targetType, p.code);
                markFailed(proposalId, user, targetType, targetId, loaded.targetName(), expectedUpdatedAt, p.code);
            } else {
                log.warn("AI quick edit generation failed for proposalId={}, targetType={}, code=AI_GENERATION_FAILED",
                    proposalId, targetType, ex);
                markFailed(proposalId, user, targetType, targetId, loaded.targetName(), expectedUpdatedAt, "AI_GENERATION_FAILED");
            }
        } finally {
            running.remove(proposalId, run);
            if (previousLocale == null) {
                LocaleContextHolder.resetLocaleContext();
            } else {
                LocaleContextHolder.setLocaleContext(previousLocale);
            }
        }
    }

    private void markFailed(UUID proposalId, UUID user, EditTargetType targetType, UUID targetId,
                            String targetName, Instant expectedUpdatedAt, String code) {
        Instant now = now();
        boolean interrupted = Thread.interrupted();
        try {
            tx.executeWithoutResult(status -> {
                users.lockExisting(user);
                var current = proposals.selectOne(new QueryWrapper<AiEditProposal>()
                    .eq("id", proposalId)
                    .eq("user_id", user));
                if (current == null || !sameInstant(expectedUpdatedAt, current.updatedAt)
                    || current.status != EditProposalStatus.GENERATING.code()) {
                    return;
                }
                proposals.update(null, new UpdateWrapper<AiEditProposal>()
                    .eq("id", proposalId)
                    .eq("user_id", user)
                    .set("status", EditProposalStatus.FAILED.code())
                    .set("failure_code", truncate(code, 80))
                    .set("updated_at", now)
                    .set("expires_at", now.plus(PROPOSAL_TTL)));
                chatUpdates.aiEditEventInTx(user, proposalId, targetType.name(), targetId, targetName, "FAILED", code);
            });
        } finally {
            if (interrupted) {
                Thread.currentThread().interrupt();
            }
        }
    }

    private void markStaleGeneratingAsFailed(UUID user, Instant now) {
        Instant cutoff = now.minus(GENERATING_STALE_TIMEOUT);
        proposals.update(null, new UpdateWrapper<AiEditProposal>()
            .eq("user_id", user)
            .eq("status", EditProposalStatus.GENERATING.code())
            .lt("updated_at", cutoff)
            .set("status", EditProposalStatus.FAILED.code())
            .set("failure_code", "AI_UPSTREAM_TIMEOUT")
            .set("updated_at", now));
    }

    // --- Target Loading ---

    private LoadedTarget loadTarget(UUID user, EditTargetType type, UUID targetId, ZoneId zone, String instruction) {
        return switch (type) {
            case TRAINING_PLAN -> loadTrainingPlan(user, targetId, instruction);
            case WEEKLY_SCHEDULE -> loadWeeklySchedule(user, zone);
            case ACTIVE_WORKOUT -> loadActiveWorkout(user, targetId, instruction);
            case WORKOUT_RECORD -> loadWorkoutRecord(user, targetId, zone);
            case MEAL -> loadMeal(user, targetId);
            case MEAL_TEMPLATE -> loadMealTemplate(user, targetId);
            case NUTRITION_PROFILE -> loadNutritionProfile(user, zone);
        };
    }

    private LoadedTarget loadTrainingPlan(UUID user, UUID planId, String instruction) {
        Plan plan = training.plan(user, planId);
        List<UUID> preferred = new ArrayList<>(plan.exercises().stream().map(PlanItem::exerciseId).toList());
        var candidates = collectExerciseCandidates(user, preferred, instruction);

        Map<String, Object> snapshot = snapshotPlan(plan.name(), plan.notes(), plan.exercises().stream().map(ex -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("exerciseId", ex.exerciseId());
            m.put("name", ex.name());
            m.put("recordType", ex.recordType());
            m.put("restSeconds", ex.restSeconds());
            m.put("notes", nz(ex.notes()));
            m.put("sets", ex.sets().stream().map(AiEditService::snapshotTarget).toList());
            return m;
        }).toList());

        Map<String, Object> extras = new LinkedHashMap<>();
        extras.put("current", snapshot);
        extras.put("candidates", candidates.values().stream().map(AiEditService::candidateSummary).toList());

        return new LoadedTarget(plan.name(), plan.version(), "/training/plans/" + planId + "/read",
            snapshot, extras, candidates, Set.of(), null);
    }

    private LoadedTarget loadWeeklySchedule(UUID user, ZoneId zone) {
        WeeklyScheduleView view = training.weeklySchedule(user, zone.getId());
        List<PlanSummary> plans = training.plans(user);
        Map<UUID, String> planNames = plans.stream().collect(Collectors.toMap(PlanSummary::id, PlanSummary::name, (a, b) -> a));

        String scheduleName = view.exists() ? view.name() : "每周训练计划";
        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("name", scheduleName);
        snapshot.put("notes", nz(view.notes()));
        snapshot.put("days", view.days().stream().map(day -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("dayOfWeek", day.dayOfWeek());
            m.put("dayType", day.dayType());
            m.put("planId", day.planId());
            m.put("planName", day.planId() == null ? "" : nz(day.planName(), planNames.getOrDefault(day.planId(), "")));
            m.put("label", nz(day.label()));
            m.put("notes", nz(day.notes()));
            return m;
        }).toList());

        Map<String, Object> extras = new LinkedHashMap<>();
        extras.put("current", snapshot);
        extras.put("availablePlans", plans.stream().map(p -> Map.of(
            "id", p.id(),
            "name", p.name(),
            "exerciseCount", p.exerciseCount(),
            "notes", nz(p.notes())
        )).toList());

        return new LoadedTarget(scheduleName, view.version(), "/training#schedule",
            snapshot, extras, Map.of(), planNames.keySet(), null);
    }

    private LoadedTarget loadActiveWorkout(UUID user, UUID workoutId, String instruction) {
        Session session = training.session(user, workoutId);
        if (!session.status().open()) {
            throw problem(409, "AI_TASK_WORKOUT_FINISHED");
        }
        List<UUID> preferred = new ArrayList<>(session.exercises().stream().map(WorkoutItem::exerciseId).toList());
        var candidates = collectExerciseCandidates(user, preferred, instruction);

        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("name", session.name());
        snapshot.put("status", session.status());
        snapshot.put("notes", nz(session.notes()));
        snapshot.put("exercises", session.exercises().stream().map(item -> {
            Map<String, Object> ex = new LinkedHashMap<>();
            ex.put("workoutExerciseId", item.id());
            ex.put("exerciseId", item.exerciseId());
            ex.put("name", item.name());
            ex.put("recordType", item.recordType());
            ex.put("restSeconds", item.restSeconds());
            ex.put("notes", nz(item.notes()));
            ex.put("sets", item.sets().stream().map(s -> {
                Map<String, Object> sm = new LinkedHashMap<>();
                sm.put("setId", s.id());
                sm.put("position", s.position());
                sm.put("status", s.status());
                sm.put("setType", s.setType());
                sm.put("restSeconds", s.restSeconds());
                sm.put("target", s.target());
                sm.put("actual", s.actual());
                sm.put("rpe", s.rpe());
                return sm;
            }).toList());
            return ex;
        }).toList());

        Map<String, Object> extras = new LinkedHashMap<>();
        extras.put("current", snapshot);
        extras.put("candidates", candidates.values().stream().map(AiEditService::candidateSummary).toList());

        return new LoadedTarget(session.name(), session.version(), "/training/workouts/" + workoutId,
            snapshot, extras, candidates, Set.of(), session);
    }

    private LoadedTarget loadWorkoutRecord(UUID user, UUID workoutId, ZoneId zone) {
        Session session = training.session(user, workoutId);
        if (session.status().open()) {
            throw problem(400, "AI_INVALID");
        }
        LocalDate date = session.startedAt().atZone(zone).toLocalDate();
        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("name", session.name());
        snapshot.put("status", session.status());
        snapshot.put("date", date.toString());
        snapshot.put("notes", nz(session.notes()));
        snapshot.put("exercises", session.exercises().stream().map(item -> {
            Map<String, Object> ex = new LinkedHashMap<>();
            ex.put("workoutExerciseId", item.id());
            ex.put("name", item.name());
            ex.put("recordType", item.recordType());
            ex.put("sets", item.sets().stream().map(s -> {
                Map<String, Object> sm = new LinkedHashMap<>();
                sm.put("setId", s.id());
                sm.put("position", s.position());
                sm.put("status", s.status());
                sm.put("setType", s.setType());
                sm.put("actual", s.actual());
                sm.put("rpe", s.rpe());
                return sm;
            }).toList());
            return ex;
        }).toList());

        Map<String, Object> extras = new LinkedHashMap<>();
        extras.put("current", snapshot);

        return new LoadedTarget(session.name(), session.version(), "/training/workouts/" + workoutId,
            snapshot, extras, Map.of(), Set.of(), session);
    }

    private LoadedTarget loadMeal(UUID user, UUID mealId) {
        MealView meal = nutrition.meal(user, mealId);
        Map<String, Object> snapshot = snapshotMeal(
            meal.title(), meal.mealType(), meal.oilLevel(), meal.mealDate(), meal.notes(),
            meal.totals(), meal.items().stream().map(item -> Map.<String, Object>of(
                "name", item.name(),
                "estimatedGrams", item.estimatedGrams(),
                "portionLabel", nz(item.portionLabel()),
                "caloriesKcal", item.caloriesKcal(),
                "proteinG", item.proteinG(),
                "carbsG", item.carbsG(),
                "fatG", item.fatG(),
                "baseCaloriesKcal", item.baseCaloriesKcal(),
                "baseFatG", item.baseFatG()
            )).toList());
        snapshot.put("source", meal.source());
        snapshot.put("confidence", meal.confidence());
        snapshot.put("rawInputSnapshot", meal.rawInputSnapshot());
        snapshot.put("workoutId", meal.workoutId());
        snapshot.put("eatenAt", meal.eatenAt());

        Map<String, Object> extras = new LinkedHashMap<>();
        extras.put("current", snapshot);

        return new LoadedTarget(meal.title(), meal.version(), "/nutrition?date=" + meal.mealDate(),
            snapshot, extras, Map.of(), Set.of(), null);
    }

    private LoadedTarget loadMealTemplate(UUID user, UUID templateId) {
        TemplateView template = nutrition.template(user, templateId);
        Map<String, Object> snapshot = snapshotTemplate(
            template.name(), template.defaultMealType(), template.oilLevel(),
            template.totals(), template.items().stream().map(item -> Map.<String, Object>of(
                "name", item.name(),
                "estimatedGrams", item.estimatedGrams(),
                "portionLabel", nz(item.portionLabel()),
                "caloriesKcal", item.caloriesKcal(),
                "proteinG", item.proteinG(),
                "carbsG", item.carbsG(),
                "fatG", item.fatG(),
                "baseCaloriesKcal", item.baseCaloriesKcal(),
                "baseFatG", item.baseFatG()
            )).toList());

        Map<String, Object> extras = new LinkedHashMap<>();
        extras.put("current", snapshot);

        return new LoadedTarget(template.name(), template.version(), "/nutrition",
            snapshot, extras, Map.of(), Set.of(), null);
    }

    private LoadedTarget loadNutritionProfile(UUID user, ZoneId zone) {
        ProfileView profile = nutrition.profile(user, zone.getId());
        Map<String, Object> snapshot = snapshotProfile(
            profile.goal(), profile.targetCaloriesKcal(), profile.targetProteinG(),
            profile.targetCarbsG(), profile.targetFatG(), profile.trainingDayBonusEnabled());

        Map<String, Object> extras = new LinkedHashMap<>();
        extras.put("current", snapshot);
        if (profile.recommendation() != null) {
            extras.put("formulaRecommendation", profile.recommendation());
        }

        return new LoadedTarget("营养目标", profile.version(), "/nutrition",
            snapshot, extras, Map.of(), Set.of(), null);
    }

    // --- Decoding, Validation & Diffing ---

    private GeneratedProposal decodeAndBuildProposal(EditTargetType type,
                                                     LoadedTarget loaded,
                                                     String content,
                                                     ZoneId zone,
                                                     boolean english) {
        return switch (type) {
            case TRAINING_PLAN -> buildTrainingPlanProposal(loaded, content, english);
            case WEEKLY_SCHEDULE -> buildWeeklyScheduleProposal(loaded, content, english);
            case ACTIVE_WORKOUT -> buildActiveWorkoutProposal(loaded, content, english);
            case WORKOUT_RECORD -> buildWorkoutRecordProposal(loaded, content, zone, english);
            case MEAL -> buildMealProposal(loaded, content, zone, english);
            case MEAL_TEMPLATE -> buildTemplateProposal(loaded, content, english);
            case NUTRITION_PROFILE -> buildProfileProposal(loaded, content, english);
        };
    }

    private GeneratedProposal buildTrainingPlanProposal(LoadedTarget loaded, String content, boolean english) {
        PlanEditAiOutput output = strictDecode(content, PlanEditAiOutput.class);
        String cleanName = output.name().strip();
        String cleanNotes = nz(output.notes()).strip();

        var itemInputs = new ArrayList<PlanItemInput>(output.exercises().size());
        var afterExercises = new ArrayList<Map<String, Object>>(output.exercises().size());
        for (var ex : output.exercises()) {
            PlanningCandidate candidate = loaded.candidates().get(ex.exerciseId());
            if (candidate == null) {
                throw problem(502, "AI_RESPONSE_INVALID");
            }
            List<TrainingModels.Target> sets = ex.sets().stream()
                .map(s -> toValidatedTarget(candidate.recordType(), s))
                .toList();
            itemInputs.add(new PlanItemInput(candidate.id(), candidate.recordType(), ex.restSeconds(), nz(ex.notes()).strip(), sets));
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("exerciseId", candidate.id());
            m.put("name", candidate.name());
            m.put("recordType", candidate.recordType());
            m.put("restSeconds", ex.restSeconds());
            m.put("notes", nz(ex.notes()).strip());
            m.put("sets", sets.stream().map(AiEditService::snapshotTarget).toList());
            afterExercises.add(m);
        }

        Map<String, Object> afterSnapshot = snapshotPlan(cleanName, cleanNotes, afterExercises);
        Map<String, Object> applyPayload = new LinkedHashMap<>();
        applyPayload.put("version", loaded.baseVersion());
        applyPayload.put("name", cleanName);
        applyPayload.put("notes", cleanNotes);
        applyPayload.put("exercises", itemInputs);

        List<DiffItem> diffs = diffTrainingPlan(toNode(loaded.beforeSnapshot()), toNode(afterSnapshot), english);
        return new GeneratedProposal(output.summary().strip(), afterSnapshot, diffs, applyPayload);
    }

    private GeneratedProposal buildWeeklyScheduleProposal(LoadedTarget loaded, String content, boolean english) {
        ScheduleEditAiOutput output = strictDecode(content, ScheduleEditAiOutput.class);
        String cleanName = output.name().strip();
        String cleanNotes = nz(output.notes()).strip();

        var byDow = new TreeMap<Integer, ScheduleDayAi>();
        for (var d : output.days()) {
            if (byDow.put(d.dayOfWeek(), d) != null) {
                throw problem(502, "AI_RESPONSE_INVALID");
            }
        }
        if (byDow.size() != 7) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> avail = (List<Map<String, Object>>) loaded.contextExtras().getOrDefault("availablePlans", List.of());
        Map<UUID, String> planNames = new LinkedHashMap<>();
        for (var p : avail) {
            planNames.put((UUID) p.get("id"), String.valueOf(p.get("name")));
        }

        var dayInputs = new ArrayList<ScheduleDayInput>(7);
        var afterDays = new ArrayList<Map<String, Object>>(7);
        for (int dow = 1; dow <= 7; dow++) {
            var d = byDow.get(dow);
            UUID planId = d.dayType() == ScheduleDayType.TRAINING ? d.planId() : null;
            if (d.dayType() == ScheduleDayType.TRAINING && (planId == null || !loaded.availablePlanIds().contains(planId))) {
                throw problem(502, "AI_RESPONSE_INVALID");
            }
            String label = nz(d.label()).strip();
            String notes = nz(d.notes()).strip();
            dayInputs.add(new ScheduleDayInput(dow, d.dayType(), planId, label, notes));
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("dayOfWeek", dow);
            m.put("dayType", d.dayType());
            m.put("planId", planId);
            m.put("planName", planId == null ? "" : planNames.getOrDefault(planId, ""));
            m.put("label", label);
            m.put("notes", notes);
            afterDays.add(m);
        }

        Map<String, Object> afterSnapshot = new LinkedHashMap<>();
        afterSnapshot.put("name", cleanName);
        afterSnapshot.put("notes", cleanNotes);
        afterSnapshot.put("days", afterDays);

        Map<String, Object> applyPayload = new LinkedHashMap<>();
        applyPayload.put("version", loaded.baseVersion());
        applyPayload.put("name", cleanName);
        applyPayload.put("notes", cleanNotes);
        applyPayload.put("days", dayInputs);

        List<DiffItem> diffs = diffWeeklySchedule(toNode(loaded.beforeSnapshot()), toNode(afterSnapshot), english);
        return new GeneratedProposal(output.summary().strip(), afterSnapshot, diffs, applyPayload);
    }

    private GeneratedProposal buildActiveWorkoutProposal(LoadedTarget loaded, String content, boolean english) {
        ActiveWorkoutEditAiOutput output = strictDecode(content, ActiveWorkoutEditAiOutput.class);
        Session session = loaded.workoutSession();
        Map<UUID, WorkoutItem> itemById = session.exercises().stream()
            .collect(Collectors.toMap(WorkoutItem::id, Function.identity()));

        List<UUID> removeExIds = output.removeExerciseIds() == null ? List.of() : output.removeExerciseIds();
        var removeExSet = new LinkedHashSet<UUID>();
        for (UUID exId : removeExIds) {
            var ex = itemById.get(exId);
            if (ex == null || !removeExSet.add(exId) || hasNonPendingSets(ex)) {
                throw problem(502, "AI_RESPONSE_INVALID");
            }
        }

        List<ActiveExercisePatchAi> rawUpdates = output.updates() == null ? List.of() : output.updates();
        var seenUpdateIds = new HashSet<UUID>();
        var patchUpdates = new ArrayList<ExercisePatch>(rawUpdates.size());

        for (var u : rawUpdates) {
            if (!seenUpdateIds.add(u.workoutExerciseId()) || removeExSet.contains(u.workoutExerciseId())) {
                throw problem(502, "AI_RESPONSE_INVALID");
            }
            var ex = itemById.get(u.workoutExerciseId());
            if (ex == null) {
                throw problem(502, "AI_RESPONSE_INVALID");
            }
            Map<UUID, SetView> setById = ex.sets().stream().collect(Collectors.toMap(SetView::id, Function.identity()));

            PlanItemInput replaceWith = null;
            if (u.replaceWith() != null) {
                if (hasNonPendingSets(ex)
                    || u.remainingSetsTarget() != null
                    || (u.setUpdates() != null && !u.setUpdates().isEmpty())
                    || (u.addSets() != null && !u.addSets().isEmpty())
                    || (u.removeSetIds() != null && !u.removeSetIds().isEmpty())) {
                    throw problem(502, "AI_RESPONSE_INVALID");
                }
                replaceWith = toPlanItemInput(u.replaceWith(), loaded.candidates());
            }

            RecordType activeType = ex.recordType();
            TrainingModels.Target remainingTarget = u.remainingSetsTarget() == null ? null
                : toValidatedTarget(activeType, u.remainingSetsTarget());

            List<SetPatch> setPatches = u.setUpdates() == null ? List.of() : u.setUpdates().stream().map(sp -> {
                var targetSet = setById.get(sp.setId());
                if (targetSet == null || targetSet.status() != SetStatus.PENDING) {
                    throw problem(502, "AI_RESPONSE_INVALID");
                }
                Values vals = sp.values() == null ? null : toValidatedValues(activeType, sp.values());
                return new SetPatch(sp.setId(), vals, sp.restSeconds(), sp.setType());
            }).toList();

            List<TrainingModels.Target> addSets = u.addSets() == null ? List.of()
                : u.addSets().stream().map(s -> toValidatedTarget(activeType, s)).toList();

            List<UUID> removeSetIds = u.removeSetIds() == null ? List.of() : u.removeSetIds();
            for (UUID sid : removeSetIds) {
                var targetSet = setById.get(sid);
                if (targetSet == null || targetSet.status() != SetStatus.PENDING) {
                    throw problem(502, "AI_RESPONSE_INVALID");
                }
            }

            String cleanNotes = u.notes() == null ? null : u.notes().strip();
            if (cleanNotes == null && u.restSeconds() == null && replaceWith == null
                && remainingTarget == null && setPatches.isEmpty() && addSets.isEmpty() && removeSetIds.isEmpty()) {
                continue;
            }
            patchUpdates.add(new ExercisePatch(u.workoutExerciseId(), u.restSeconds(), cleanNotes,
                replaceWith, remainingTarget, setPatches, addSets, removeSetIds));
        }

        List<PlanItemInput> addExercises = output.addExercises() == null ? List.of()
            : output.addExercises().stream().map(ex -> toPlanItemInput(ex, loaded.candidates())).toList();

        String cleanWorkoutNotes = output.workoutNotes() == null ? null : output.workoutNotes().strip();
        if (cleanWorkoutNotes != null && cleanWorkoutNotes.equals(nz(session.notes()))) {
            cleanWorkoutNotes = null;
        }
        if (cleanWorkoutNotes == null && patchUpdates.isEmpty() && addExercises.isEmpty() && removeExIds.isEmpty()) {
            throw problem(400, "AI_EDIT_NO_CHANGES");
        }

        Patch patch = new Patch(cleanWorkoutNotes, patchUpdates, addExercises, removeExIds);
        Map<String, Object> afterSnapshot = projectActiveWorkout(session, patch, loaded.candidates());
        List<DiffItem> diffs = diffActiveWorkout(session, patch, loaded.candidates(), english);

        Map<String, Object> applyPayload = Map.of("patch", patch);
        return new GeneratedProposal(output.summary().strip(), afterSnapshot, diffs, applyPayload);
    }

    private GeneratedProposal buildWorkoutRecordProposal(LoadedTarget loaded, String content, ZoneId zone, boolean english) {
        WorkoutRecordEditAiOutput output = strictDecode(content, WorkoutRecordEditAiOutput.class);
        Session session = loaded.workoutSession();
        LocalDate origDate = session.startedAt().atZone(zone).toLocalDate();
        LocalDate today = now().atZone(zone).toLocalDate();

        LocalDate nextDate = output.date() == null ? origDate : output.date();
        if (nextDate.isBefore(MIN_DATE) || nextDate.isAfter(today)) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }

        if (session.status() == WorkoutStatus.ABANDONED) {
            if (nextDate.equals(origDate)) {
                throw problem(400, "AI_EDIT_NO_CHANGES");
            }
            Map<String, Object> afterSnapshot = new LinkedHashMap<>(toMap(loaded.beforeSnapshot()));
            afterSnapshot.put("date", nextDate.toString());

            Map<String, Object> applyPayload = new LinkedHashMap<>();
            applyPayload.put("version", loaded.baseVersion());
            applyPayload.put("dateOnly", true);
            applyPayload.put("date", nextDate);
            applyPayload.put("timeZone", zone.getId());

            List<DiffItem> diffs = List.of(new DiffItem(
                english ? "Workout Date" : "训练日期",
                english ? "Date" : "日期",
                DiffKind.CHANGED,
                origDate.toString(),
                nextDate.toString(),
                List.of()));
            return new GeneratedProposal(output.summary().strip(), afterSnapshot, diffs, applyPayload);
        }

        Map<UUID, WorkoutItem> itemBySetId = new HashMap<>();
        Map<UUID, SetView> setById = new HashMap<>();
        for (var ex : session.exercises()) {
            for (var s : ex.sets()) {
                itemBySetId.put(s.id(), ex);
                setById.put(s.id(), s);
            }
        }

        var setCorrections = new ArrayList<SetCorrection>();
        var seenSetIds = new HashSet<UUID>();
        if (output.sets() != null) {
            for (var sc : output.sets()) {
                if (!seenSetIds.add(sc.setId())) {
                    throw problem(502, "AI_RESPONSE_INVALID");
                }
                var s = setById.get(sc.setId());
                var ex = itemBySetId.get(sc.setId());
                if (s == null || ex == null || s.status() != SetStatus.COMPLETED) {
                    throw problem(502, "AI_RESPONSE_INVALID");
                }
                SetType nextType = sc.setType() != null ? sc.setType() : s.setType();
                Values nextValues = sc.values() != null
                    ? toValidatedValues(ex.recordType(), sc.values())
                    : s.actual();
                BigDecimal nextRpe = nextType == SetType.WARMUP ? null : sc.rpe();
                setCorrections.add(new SetCorrection(sc.setId(), nextValues, nextType, nextRpe));
            }
        }

        String nextNotes = output.notes() == null ? nz(session.notes()) : output.notes().strip();
        Map<UUID, SetCorrection> correctionBySetId = setCorrections.stream()
            .collect(Collectors.toMap(SetCorrection::setId, Function.identity()));

        Map<String, Object> afterSnapshot = new LinkedHashMap<>();
        afterSnapshot.put("name", session.name());
        afterSnapshot.put("status", session.status());
        afterSnapshot.put("date", nextDate.toString());
        afterSnapshot.put("notes", nextNotes);
        afterSnapshot.put("exercises", session.exercises().stream().map(item -> {
            Map<String, Object> ex = new LinkedHashMap<>();
            ex.put("workoutExerciseId", item.id());
            ex.put("name", item.name());
            ex.put("recordType", item.recordType());
            ex.put("sets", item.sets().stream().map(s -> {
                var corr = correctionBySetId.get(s.id());
                Map<String, Object> sm = new LinkedHashMap<>();
                sm.put("setId", s.id());
                sm.put("position", s.position());
                sm.put("status", s.status());
                sm.put("setType", corr != null && corr.setType() != null ? corr.setType() : s.setType());
                sm.put("actual", corr != null && corr.values() != null ? corr.values() : s.actual());
                sm.put("rpe", corr != null ? corr.rpe() : s.rpe());
                return sm;
            }).toList());
            return ex;
        }).toList());

        List<DiffItem> diffs = diffWorkoutRecord(toNode(loaded.beforeSnapshot()), toNode(afterSnapshot), english);
        Map<String, Object> applyPayload = new LinkedHashMap<>();
        applyPayload.put("version", loaded.baseVersion());
        applyPayload.put("dateOnly", false);
        applyPayload.put("notes", nextNotes);
        applyPayload.put("date", nextDate.equals(origDate) ? null : nextDate);
        applyPayload.put("timeZone", nextDate.equals(origDate) ? null : zone.getId());
        applyPayload.put("sets", setCorrections);

        return new GeneratedProposal(output.summary().strip(), afterSnapshot, diffs, applyPayload);
    }

    private GeneratedProposal buildMealProposal(LoadedTarget loaded, String content, ZoneId zone, boolean english) {
        MealEditAiOutput output = strictDecode(content, MealEditAiOutput.class);
        LocalDate today = now().atZone(zone).toLocalDate();
        if (output.mealDate().isBefore(MIN_DATE) || output.mealDate().isAfter(today.plusDays(1))) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
        var normalized = normalizeMealItems(output.items(), output.oilLevel());
        Targets totals = sumMealItems(normalized);
        validateMealTotals(totals);

        JsonNode beforeNode = toNode(loaded.beforeSnapshot());
        Map<String, Object> afterSnapshot = snapshotMeal(
            output.title().strip(), output.mealType(), output.oilLevel(), output.mealDate(),
            nz(output.notes()).strip(), totals, normalized.itemSnapshots());

        Map<String, Object> applyPayload = new LinkedHashMap<>();
        applyPayload.put("version", loaded.baseVersion());
        applyPayload.put("mealDate", output.mealDate());
        applyPayload.put("mealType", output.mealType());
        applyPayload.put("title", output.title().strip());
        applyPayload.put("oilLevel", output.oilLevel());
        applyPayload.put("source", beforeNode.path("source").asString("MANUAL"));
        applyPayload.put("confidence", beforeNode.path("confidence").isNull() ? null : beforeNode.path("confidence").asString());
        applyPayload.put("rawInputSnapshot", beforeNode.path("rawInputSnapshot").isNull() ? null : beforeNode.path("rawInputSnapshot").asString());
        applyPayload.put("workoutId", beforeNode.path("workoutId").isNull() ? null : UUID.fromString(beforeNode.path("workoutId").asString()));
        applyPayload.put("items", normalized.inputs());
        applyPayload.put("notes", nz(output.notes()).strip());
        applyPayload.put("eatenAt", Instant.parse(beforeNode.path("eatenAt").asString()));

        List<DiffItem> diffs = diffMeal(beforeNode, toNode(afterSnapshot), english);
        return new GeneratedProposal(output.summary().strip(), afterSnapshot, diffs, applyPayload);
    }

    private GeneratedProposal buildTemplateProposal(LoadedTarget loaded, String content, boolean english) {
        TemplateEditAiOutput output = strictDecode(content, TemplateEditAiOutput.class);
        var normalized = normalizeMealItems(output.items(), output.oilLevel());
        Targets totals = sumMealItems(normalized);
        validateMealTotals(totals);

        Map<String, Object> afterSnapshot = snapshotTemplate(
            output.name().strip(), output.defaultMealType(), output.oilLevel(),
            totals, normalized.itemSnapshots());

        Map<String, Object> applyPayload = new LinkedHashMap<>();
        applyPayload.put("version", loaded.baseVersion());
        applyPayload.put("name", output.name().strip());
        applyPayload.put("defaultMealType", output.defaultMealType());
        applyPayload.put("oilLevel", output.oilLevel());
        applyPayload.put("items", normalized.inputs());

        List<DiffItem> diffs = diffTemplate(toNode(loaded.beforeSnapshot()), toNode(afterSnapshot), english);
        return new GeneratedProposal(output.summary().strip(), afterSnapshot, diffs, applyPayload);
    }

    private GeneratedProposal buildProfileProposal(LoadedTarget loaded, String content, boolean english) {
        NutritionProfileEditAiOutput output = strictDecode(content, NutritionProfileEditAiOutput.class);
        BigDecimal p = round1(output.targetProteinG());
        BigDecimal c = round1(output.targetCarbsG());
        BigDecimal f = round1(output.targetFatG());

        Map<String, Object> afterSnapshot = snapshotProfile(
            output.goal(), output.targetCaloriesKcal(), p, c, f, output.trainingDayBonusEnabled());

        Map<String, Object> applyPayload = new LinkedHashMap<>();
        applyPayload.put("version", loaded.baseVersion());
        applyPayload.put("goal", output.goal());
        applyPayload.put("targetCaloriesKcal", output.targetCaloriesKcal());
        applyPayload.put("targetProteinG", p);
        applyPayload.put("targetCarbsG", c);
        applyPayload.put("targetFatG", f);
        applyPayload.put("trainingDayBonusEnabled", output.trainingDayBonusEnabled());

        List<DiffItem> diffs = diffProfile(toNode(loaded.beforeSnapshot()), toNode(afterSnapshot), english);
        return new GeneratedProposal(output.summary().strip(), afterSnapshot, diffs, applyPayload);
    }

    // --- Apply Domain Edits ---

    private List<String> applyDomainEdit(UUID user, AiEditProposal row, EditTargetType type, Instant now) {
        JsonNode payload = json.readTree(row.applyPayload);
        UUID operationId = UUID.randomUUID();
        return switch (type) {
            case TRAINING_PLAN -> {
                long version = payload.path("version").asLong();
                String name = payload.path("name").asString();
                String notes = payload.path("notes").asString("");
                List<PlanItemInput> exercises = json.readValue(payload.path("exercises").toString(), new TypeReference<>() {});
                training.savePlan(user, row.targetId, new PlanInput(operationId, now, version, name, notes, exercises));
                yield List.of();
            }
            case WEEKLY_SCHEDULE -> {
                long version = payload.path("version").asLong();
                String name = payload.path("name").asString();
                String notes = payload.path("notes").asString("");
                List<ScheduleDayInput> days = json.readValue(payload.path("days").toString(), new TypeReference<>() {});
                training.saveWeeklySchedule(user, new WeeklyScheduleInput(operationId, now, version, name, notes, days));
                yield List.of();
            }
            case ACTIVE_WORKOUT -> {
                Patch patch = json.treeToValue(payload.path("patch"), Patch.class);
                var result = adjustments.applyPatch(user, row.targetId, operationId, now, patch);
                if (result.skippedSets() == null || result.skippedSets().isEmpty()) {
                    yield List.of();
                }
                yield List.of(String.valueOf(result.skippedSets().size()));
            }
            case WORKOUT_RECORD -> {
                long version = payload.path("version").asLong();
                boolean dateOnly = payload.path("dateOnly").asBoolean(false);
                if (dateOnly) {
                    LocalDate date = LocalDate.parse(payload.path("date").asString());
                    String tz = payload.path("timeZone").asString();
                    training.updateWorkoutDate(user, row.targetId, new WorkoutDateInput(operationId, now, version, date, tz));
                } else {
                    String notes = payload.path("notes").isNull() ? null : payload.path("notes").asString();
                    LocalDate date = payload.path("date").isNull() ? null : LocalDate.parse(payload.path("date").asString());
                    String tz = payload.path("timeZone").isNull() ? null : payload.path("timeZone").asString();
                    List<SetCorrection> sets = json.readValue(payload.path("sets").toString(), new TypeReference<>() {});
                    training.correctWorkoutRecord(user, row.targetId,
                        new RecordCorrection(operationId, now, version, notes, sets, date, tz));
                }
                yield List.of();
            }
            case MEAL -> {
                long version = payload.path("version").asLong();
                LocalDate mealDate = LocalDate.parse(payload.path("mealDate").asString());
                MealType mealType = MealType.valueOf(payload.path("mealType").asString());
                String title = payload.path("title").asString();
                OilLevel oilLevel = OilLevel.valueOf(payload.path("oilLevel").asString());
                MealEntrySource source = MealEntrySource.valueOf(payload.path("source").asString());
                NutritionConfidence confidence = payload.path("confidence").isNull() ? null
                    : NutritionConfidence.valueOf(payload.path("confidence").asString());
                String rawSnapshot = payload.path("rawInputSnapshot").isNull() ? null : payload.path("rawInputSnapshot").asString();
                UUID workoutId = payload.path("workoutId").isNull() ? null : UUID.fromString(payload.path("workoutId").asString());
                List<MealItemInput> items = json.readValue(payload.path("items").toString(), new TypeReference<>() {});
                String notes = payload.path("notes").asString("");
                Instant eatenAt = Instant.parse(payload.path("eatenAt").asString());
                nutrition.updateMeal(user, row.targetId, new MealInput(
                    operationId, now, mealDate, mealType, title, oilLevel, source, confidence,
                    rawSnapshot, workoutId, items, notes, eatenAt, false, "", version));
                yield List.of();
            }
            case MEAL_TEMPLATE -> {
                long version = payload.path("version").asLong();
                String name = payload.path("name").asString();
                MealType defaultMealType = MealType.valueOf(payload.path("defaultMealType").asString());
                OilLevel oilLevel = OilLevel.valueOf(payload.path("oilLevel").asString());
                List<MealItemInput> items = json.readValue(payload.path("items").toString(), new TypeReference<>() {});
                nutrition.updateTemplate(user, row.targetId, new TemplateInput(
                    operationId, now, name, defaultMealType, oilLevel, items, version));
                yield List.of();
            }
            case NUTRITION_PROFILE -> {
                long version = payload.path("version").asLong();
                NutritionGoal goal = NutritionGoal.valueOf(payload.path("goal").asString());
                int kcal = payload.path("targetCaloriesKcal").asInt();
                BigDecimal protein = payload.path("targetProteinG").decimalValue();
                BigDecimal carbs = payload.path("targetCarbsG").decimalValue();
                BigDecimal fat = payload.path("targetFatG").decimalValue();
                boolean bonus = payload.path("trainingDayBonusEnabled").asBoolean();
                nutrition.saveProfile(user, new ProfileInput(
                    operationId, now, goal, kcal, protein, carbs, fat, bonus, version), row.timeZone);
                yield List.of();
            }
        };
    }

    // --- Diff Builders ---

    private List<DiffItem> diffTrainingPlan(JsonNode before, JsonNode after, boolean english) {
        var diffs = new ArrayList<DiffItem>();
        String infoGroup = english ? "Plan Info" : "计划信息";
        compareTextField(diffs, infoGroup, english ? "Name" : "名称", before.path("name").asString(""), after.path("name").asString(""));
        compareTextField(diffs, infoGroup, english ? "Notes" : "备注", before.path("notes").asString(""), after.path("notes").asString(""));

        var bList = before.path("exercises");
        var aList = after.path("exercises");
        diffExerciseLists(diffs, bList, aList, english);
        return diffs;
    }

    private void diffExerciseLists(List<DiffItem> diffs, JsonNode bList, JsonNode aList, boolean english) {
        String exGroup = english ? "Exercises" : "动作编排";
        Map<UUID, Deque<JsonNode>> beforeByExId = new LinkedHashMap<>();
        for (var node : bList) {
            UUID id = UUID.fromString(node.path("exerciseId").asString());
            beforeByExId.computeIfAbsent(id, k -> new ArrayDeque<>()).addLast(node);
        }

        Set<JsonNode> matchedBefore = Collections.newSetFromMap(new IdentityHashMap<>());
        List<JsonNode[]> matchedPairs = new ArrayList<>();
        List<JsonNode> added = new ArrayList<>();

        for (var aNode : aList) {
            UUID id = UUID.fromString(aNode.path("exerciseId").asString());
            var q = beforeByExId.get(id);
            if (q != null && !q.isEmpty()) {
                var bNode = q.pollFirst();
                matchedBefore.add(bNode);
                matchedPairs.add(new JsonNode[]{bNode, aNode});
            } else {
                added.add(aNode);
            }
        }

        for (var bNode : bList) {
            if (!matchedBefore.contains(bNode)) {
                diffs.add(new DiffItem(exGroup, bNode.path("name").asString(), DiffKind.REMOVED,
                    summarizePlanExercise(bNode, english), "", List.of()));
            }
        }
        for (var pair : matchedPairs) {
            JsonNode b = pair[0];
            JsonNode a = pair[1];
            String bSummary = summarizePlanExercise(b, english);
            String aSummary = summarizePlanExercise(a, english);
            List<String> setDetails = describeSetListChanges(b.path("sets"), a.path("sets"), b.path("recordType").asString(), english);
            if (!bSummary.equals(aSummary) || !setDetails.isEmpty()) {
                diffs.add(new DiffItem(exGroup, a.path("name").asString(), DiffKind.CHANGED,
                    bSummary, aSummary, setDetails));
            }
        }
        for (var aNode : added) {
            diffs.add(new DiffItem(exGroup, aNode.path("name").asString(), DiffKind.ADDED,
                "", summarizePlanExercise(aNode, english), List.of()));
        }
    }

    private List<DiffItem> diffWeeklySchedule(JsonNode before, JsonNode after, boolean english) {
        var diffs = new ArrayList<DiffItem>();
        String infoGroup = english ? "Schedule Info" : "周计划信息";
        compareTextField(diffs, infoGroup, english ? "Name" : "名称", before.path("name").asString(""), after.path("name").asString(""));
        compareTextField(diffs, infoGroup, english ? "Notes" : "备注", before.path("notes").asString(""), after.path("notes").asString(""));

        String dayGroup = english ? "Weekly Days" : "每日排期";
        Map<Integer, JsonNode> bDays = new HashMap<>();
        for (var d : before.path("days")) {
            bDays.put(d.path("dayOfWeek").asInt(), d);
        }
        for (var aDay : after.path("days")) {
            int dow = aDay.path("dayOfWeek").asInt();
            var bDay = bDays.get(dow);
            String bDesc = describeScheduleDay(bDay, english);
            String aDesc = describeScheduleDay(aDay, english);
            if (!bDesc.equals(aDesc)) {
                diffs.add(new DiffItem(dayGroup, dayLabel(dow, english), DiffKind.CHANGED, bDesc, aDesc, List.of()));
            }
        }
        return diffs;
    }

    private List<DiffItem> diffActiveWorkout(Session session, Patch patch, Map<UUID, PlanningCandidate> candidates, boolean english) {
        var diffs = new ArrayList<DiffItem>();
        if (patch.workoutNotes() != null && !patch.workoutNotes().equals(nz(session.notes()))) {
            diffs.add(new DiffItem(
                english ? "Workout" : "本次训练",
                english ? "Notes" : "训练备注",
                DiffKind.CHANGED,
                nz(session.notes()),
                patch.workoutNotes(),
                List.of()));
        }
        String exGroup = english ? "Exercises (Unstarted Sets)" : "动作调整（仅未开始组）";
        Map<UUID, WorkoutItem> byId = session.exercises().stream()
            .collect(Collectors.toMap(WorkoutItem::id, Function.identity()));

        if (patch.removeExerciseIds() != null) {
            for (UUID id : patch.removeExerciseIds()) {
                var ex = byId.get(id);
                if (ex != null) {
                    diffs.add(new DiffItem(exGroup, ex.name(), DiffKind.REMOVED,
                        summarizeWorkoutExercise(ex, english), "", List.of()));
                }
            }
        }
        if (patch.updates() != null) {
            for (var u : patch.updates()) {
                var ex = byId.get(u.workoutExerciseId());
                if (ex == null) {
                    continue;
                }
                if (u.replaceWith() != null) {
                    var rep = candidates.get(u.replaceWith().exerciseId());
                    String newName = rep == null ? u.replaceWith().exerciseId().toString() : rep.name();
                    diffs.add(new DiffItem(exGroup, ex.name() + " → " + newName, DiffKind.CHANGED,
                        summarizeWorkoutExercise(ex, english),
                        summarizePlanItemInput(newName, u.replaceWith(), english),
                        List.of()));
                    continue;
                }
                List<String> details = new ArrayList<>();
                if (u.notes() != null && !u.notes().equals(nz(ex.notes()))) {
                    details.add((english ? "Notes: " : "备注：") + nz(ex.notes()) + " → " + u.notes());
                }
                if (u.restSeconds() != null && u.restSeconds() != ex.restSeconds()) {
                    details.add((english ? "Rest: " : "默认休息：") + ex.restSeconds() + "s → " + u.restSeconds() + "s");
                }
                if (u.remainingSetsTarget() != null) {
                    details.add((english ? "Remaining sets → " : "剩余待开始组 → ")
                        + formatTarget(ex.recordType(), u.remainingSetsTarget(), english));
                }
                if (u.setUpdates() != null) {
                    Map<UUID, SetView> setMap = ex.sets().stream().collect(Collectors.toMap(SetView::id, Function.identity()));
                    for (var sp : u.setUpdates()) {
                        var s = setMap.get(sp.setId());
                        if (s != null) {
                            details.add((english ? "Set #" : "第 ") + s.position() + (english ? ": " : " 组：")
                                + formatSetPatch(ex.recordType(), s, sp, english));
                        }
                    }
                }
                if (u.addSets() != null && !u.addSets().isEmpty()) {
                    details.add((english ? "Add " : "新增 ") + u.addSets().size() + (english ? " sets" : " 组"));
                }
                if (u.removeSetIds() != null && !u.removeSetIds().isEmpty()) {
                    details.add((english ? "Remove " : "移除 ") + u.removeSetIds().size() + (english ? " pending sets" : " 个未开始组"));
                }
                if (!details.isEmpty()) {
                    diffs.add(new DiffItem(exGroup, ex.name(), DiffKind.CHANGED,
                        summarizeWorkoutExercise(ex, english),
                        String.join("；", details),
                        details));
                }
            }
        }
        if (patch.addExercises() != null) {
            for (var add : patch.addExercises()) {
                var c = candidates.get(add.exerciseId());
                String name = c == null ? add.exerciseId().toString() : c.name();
                diffs.add(new DiffItem(exGroup, name, DiffKind.ADDED,
                    "", summarizePlanItemInput(name, add, english), List.of()));
            }
        }
        return diffs;
    }

    private List<DiffItem> diffWorkoutRecord(JsonNode before, JsonNode after, boolean english) {
        var diffs = new ArrayList<DiffItem>();
        String infoGroup = english ? "Record Info" : "训练记录";
        compareTextField(diffs, infoGroup, english ? "Date" : "训练日期", before.path("date").asString(""), after.path("date").asString(""));
        compareTextField(diffs, infoGroup, english ? "Notes" : "训练备注", before.path("notes").asString(""), after.path("notes").asString(""));

        String setGroup = english ? "Completed Sets" : "已完成组修正";
        Map<String, JsonNode> bSets = new HashMap<>();
        for (var ex : before.path("exercises")) {
            for (var s : ex.path("sets")) {
                bSets.put(s.path("setId").asString(), s);
            }
        }
        for (var ex : after.path("exercises")) {
            String exName = ex.path("name").asString();
            String rt = ex.path("recordType").asString();
            List<String> changes = new ArrayList<>();
            for (var aSet : ex.path("sets")) {
                var bSet = bSets.get(aSet.path("setId").asString());
                if (bSet == null) {
                    continue;
                }
                String bFmt = formatWorkoutSetSnapshot(rt, bSet, english);
                String aFmt = formatWorkoutSetSnapshot(rt, aSet, english);
                if (!bFmt.equals(aFmt)) {
                    changes.add((english ? "Set #" : "第 ") + aSet.path("position").asInt() + (english ? ": " : " 组：") + bFmt + " → " + aFmt);
                }
            }
            if (!changes.isEmpty()) {
                diffs.add(new DiffItem(setGroup, exName, DiffKind.CHANGED,
                    changes.size() + (english ? " sets" : " 组数据"),
                    changes.size() + (english ? " sets updated" : " 组已修正"),
                    changes));
            }
        }
        return diffs;
    }

    private List<DiffItem> diffMeal(JsonNode before, JsonNode after, boolean english) {
        var diffs = new ArrayList<DiffItem>();
        String infoGroup = english ? "Meal Info" : "餐食信息";
        compareTextField(diffs, infoGroup, english ? "Title" : "标题", before.path("title").asString(""), after.path("title").asString(""));
        compareTextField(diffs, infoGroup, english ? "Meal Type" : "餐次",
            mealTypeLabel(before.path("mealType").asString(), english),
            mealTypeLabel(after.path("mealType").asString(), english));
        compareTextField(diffs, infoGroup, english ? "Date" : "日期", before.path("mealDate").asString(""), after.path("mealDate").asString(""));
        compareTextField(diffs, infoGroup, english ? "Oil Level" : "用油量",
            oilLabel(before.path("oilLevel").asString(), english),
            oilLabel(after.path("oilLevel").asString(), english));
        compareTextField(diffs, infoGroup, english ? "Notes" : "备注", before.path("notes").asString(""), after.path("notes").asString(""));

        String bTotals = formatTotals(before.path("totals"), english);
        String aTotals = formatTotals(after.path("totals"), english);
        if (!bTotals.equals(aTotals)) {
            diffs.add(new DiffItem(english ? "Nutrition Totals" : "营养汇总",
                english ? "Energy & Macros" : "热量与三大营养素", DiffKind.CHANGED, bTotals, aTotals, List.of()));
        }
        diffMealItems(diffs, before.path("items"), after.path("items"), english);
        return diffs;
    }

    private List<DiffItem> diffTemplate(JsonNode before, JsonNode after, boolean english) {
        var diffs = new ArrayList<DiffItem>();
        String infoGroup = english ? "Favorite Info" : "常吃信息";
        compareTextField(diffs, infoGroup, english ? "Name" : "名称", before.path("name").asString(""), after.path("name").asString(""));
        compareTextField(diffs, infoGroup, english ? "Default Meal" : "默认餐次",
            mealTypeLabel(before.path("defaultMealType").asString(), english),
            mealTypeLabel(after.path("defaultMealType").asString(), english));
        compareTextField(diffs, infoGroup, english ? "Oil Level" : "用油量",
            oilLabel(before.path("oilLevel").asString(), english),
            oilLabel(after.path("oilLevel").asString(), english));

        String bTotals = formatTotals(before.path("totals"), english);
        String aTotals = formatTotals(after.path("totals"), english);
        if (!bTotals.equals(aTotals)) {
            diffs.add(new DiffItem(english ? "Nutrition Totals" : "营养汇总",
                english ? "Energy & Macros" : "热量与三大营养素", DiffKind.CHANGED, bTotals, aTotals, List.of()));
        }
        diffMealItems(diffs, before.path("items"), after.path("items"), english);
        return diffs;
    }

    private void diffMealItems(List<DiffItem> diffs, JsonNode bItems, JsonNode aItems, boolean english) {
        String itemGroup = english ? "Ingredients" : "食材明细";
        Map<String, Deque<JsonNode>> beforeByName = new LinkedHashMap<>();
        for (var node : bItems) {
            beforeByName.computeIfAbsent(node.path("name").asString().toLowerCase(Locale.ROOT), k -> new ArrayDeque<>()).addLast(node);
        }
        Set<JsonNode> matched = Collections.newSetFromMap(new IdentityHashMap<>());
        List<JsonNode[]> pairs = new ArrayList<>();
        List<JsonNode> added = new ArrayList<>();
        for (var a : aItems) {
            var q = beforeByName.get(a.path("name").asString().toLowerCase(Locale.ROOT));
            if (q != null && !q.isEmpty()) {
                var b = q.pollFirst();
                matched.add(b);
                pairs.add(new JsonNode[]{b, a});
            } else {
                added.add(a);
            }
        }
        for (var b : bItems) {
            if (!matched.contains(b)) {
                diffs.add(new DiffItem(itemGroup, b.path("name").asString(), DiffKind.REMOVED,
                    formatMealItem(b, english), "", List.of()));
            }
        }
        for (var pair : pairs) {
            String bDesc = formatMealItem(pair[0], english);
            String aDesc = formatMealItem(pair[1], english);
            if (!bDesc.equals(aDesc)) {
                diffs.add(new DiffItem(itemGroup, pair[1].path("name").asString(), DiffKind.CHANGED,
                    bDesc, aDesc, List.of()));
            }
        }
        for (var a : added) {
            diffs.add(new DiffItem(itemGroup, a.path("name").asString(), DiffKind.ADDED,
                "", formatMealItem(a, english), List.of()));
        }
    }

    private List<DiffItem> diffProfile(JsonNode before, JsonNode after, boolean english) {
        var diffs = new ArrayList<DiffItem>();
        String group = english ? "Nutrition Targets" : "营养目标";
        compareTextField(diffs, group, english ? "Goal" : "目标方向",
            goalLabel(before.path("goal").asString(), english),
            goalLabel(after.path("goal").asString(), english));
        compareTextField(diffs, group, english ? "Calories" : "每日热量",
            before.path("targetCaloriesKcal").asInt() + " kcal",
            after.path("targetCaloriesKcal").asInt() + " kcal");
        compareTextField(diffs, group, english ? "Protein" : "蛋白质",
            fmtDecimal(before.path("targetProteinG").decimalValue()) + " g",
            fmtDecimal(after.path("targetProteinG").decimalValue()) + " g");
        compareTextField(diffs, group, english ? "Carbs" : "碳水化合物",
            fmtDecimal(before.path("targetCarbsG").decimalValue()) + " g",
            fmtDecimal(after.path("targetCarbsG").decimalValue()) + " g");
        compareTextField(diffs, group, english ? "Fat" : "脂肪",
            fmtDecimal(before.path("targetFatG").decimalValue()) + " g",
            fmtDecimal(after.path("targetFatG").decimalValue()) + " g");
        boolean bBonus = before.path("trainingDayBonusEnabled").asBoolean();
        boolean aBonus = after.path("trainingDayBonusEnabled").asBoolean();
        if (bBonus != aBonus) {
            diffs.add(new DiffItem(group, english ? "Training Day Bonus" : "训练日加成", DiffKind.CHANGED,
                bBonus ? (english ? "Enabled" : "开启") : (english ? "Off" : "关闭"),
                aBonus ? (english ? "Enabled" : "开启") : (english ? "Off" : "关闭"),
                List.of()));
        }
        return diffs;
    }

    // --- Helpers & Projections ---

    private Map<UUID, PlanningCandidate> collectExerciseCandidates(UUID user, List<UUID> preferred, String instruction) {
        var map = new LinkedHashMap<UUID, PlanningCandidate>();
        for (UUID exId : preferred) {
            try {
                var detail = catalog.detail(user, exId);
                map.putIfAbsent(detail.id(), new PlanningCandidate(
                    detail.id(), detail.name(), detail.englishName(), detail.origin(),
                    detail.recordType(), detail.primaryMuscles(), detail.equipment(),
                    detail.category(), detail.difficulty(), detail.instructions()));
            } catch (RuntimeException ignored) {
            }
        }
        var pool = catalog.planningCandidates(user, List.of(), List.of(), List.of(), preferred);
        for (var c : pool.items()) {
            map.putIfAbsent(c.id(), c);
            if (map.size() >= 60) {
                break;
            }
        }
        if (map.size() < 80 && instruction != null && !instruction.isBlank()) {
            String[] words = instruction.split("[\\s,，、。;；/]+");
            for (String w : words) {
                if (w.length() < 2) {
                    continue;
                }
                for (var ref : catalog.candidates(user, w, 0, 8)) {
                    if (map.containsKey(ref.id())) {
                        continue;
                    }
                    try {
                        var detail = catalog.detail(user, ref.id());
                        map.put(detail.id(), new PlanningCandidate(
                            detail.id(), detail.name(), detail.englishName(), detail.origin(),
                            detail.recordType(), detail.primaryMuscles(), detail.equipment(),
                            detail.category(), detail.difficulty(), detail.instructions()));
                    } catch (RuntimeException ignored) {
                    }
                    if (map.size() >= 80) {
                        break;
                    }
                }
                if (map.size() >= 80) {
                    break;
                }
            }
        }
        return map;
    }

    private PlanItemInput toPlanItemInput(PlanExerciseAi ex, Map<UUID, PlanningCandidate> candidates) {
        var candidate = candidates.get(ex.exerciseId());
        if (candidate == null) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
        List<TrainingModels.Target> sets = ex.sets().stream()
            .map(s -> toValidatedTarget(candidate.recordType(), s))
            .toList();
        return new PlanItemInput(candidate.id(), candidate.recordType(), ex.restSeconds(), nz(ex.notes()).strip(), sets);
    }

    private TrainingModels.Target toValidatedTarget(RecordType type, PlanSetAi set) {
        Values vals = toValidatedValues(type, set.values());
        SetType setType = set.setType() == null ? SetType.NORMAL : set.setType();
        BigDecimal rpe = setType == SetType.WARMUP ? null : set.rpe();
        return new TrainingModels.Target(vals, set.restSeconds(), setType, rpe);
    }

    private Values toValidatedValues(RecordType type, TargetValuesAi raw) {
        if (raw == null) {
            return new Values(null, null, null, null);
        }
        Values vals = switch (type) {
            case WEIGHT_REPS, ASSISTED_REPS -> new Values(raw.reps(), raw.weight(), null, null);
            case BODYWEIGHT_REPS -> new Values(raw.reps(), null, null, null);
            case DURATION -> new Values(null, null, raw.durationSeconds(), null);
            case WEIGHT_DURATION -> new Values(null, raw.weight(), raw.durationSeconds(), null);
            case DISTANCE_DURATION -> new Values(null, null, raw.durationSeconds(), raw.distanceMeters());
        };
        if (!validator.validate(vals).isEmpty()) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
        return vals;
    }

    private static boolean hasNonPendingSets(WorkoutItem item) {
        return item.sets().stream().anyMatch(s -> s.status() != SetStatus.PENDING);
    }

    private Map<String, Object> projectActiveWorkout(Session session, Patch patch, Map<UUID, PlanningCandidate> candidates) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", session.name());
        m.put("notes", patch.workoutNotes() != null ? patch.workoutNotes() : nz(session.notes()));
        m.put("patch", patch);
        return m;
    }

    private NormalizedMeals normalizeMealItems(List<MealItemAi> items, OilLevel oilLevel) {
        var inputs = new ArrayList<MealItemInput>(items.size());
        var snapshots = new ArrayList<Map<String, Object>>(items.size());
        for (var item : items) {
            BigDecimal baseCal = round1(item.baseCaloriesKcal());
            BigDecimal baseFat = round1(item.baseFatG());
            BigDecimal protein = round1(item.proteinG());
            BigDecimal carbs = round1(item.carbsG());
            BigDecimal adjFat = round1(baseFat.multiply(oilLevel.factor()));
            BigDecimal adjCal = baseCal.add(adjFat.subtract(baseFat).multiply(NINE)).setScale(0, RoundingMode.HALF_UP);
            if (adjCal.signum() < 0) {
                adjCal = BigDecimal.ZERO;
            }
            BigDecimal grams = item.estimatedGrams() == null ? BigDecimal.ZERO : round1(item.estimatedGrams());
            String portion = item.portionLabel() == null || item.portionLabel().isBlank() ? null : item.portionLabel().strip();
            String name = item.name().strip();
            inputs.add(new MealItemInput(name, grams, portion, adjCal, protein, carbs, adjFat, baseCal, baseFat));
            snapshots.add(Map.of(
                "name", name,
                "estimatedGrams", grams,
                "portionLabel", nz(portion),
                "caloriesKcal", adjCal,
                "proteinG", protein,
                "carbsG", carbs,
                "fatG", adjFat,
                "baseCaloriesKcal", baseCal,
                "baseFatG", baseFat
            ));
        }
        return new NormalizedMeals(inputs, snapshots);
    }

    private static Targets sumMealItems(NormalizedMeals meals) {
        BigDecimal cal = BigDecimal.ZERO;
        BigDecimal p = BigDecimal.ZERO;
        BigDecimal c = BigDecimal.ZERO;
        BigDecimal f = BigDecimal.ZERO;
        for (var item : meals.inputs()) {
            cal = cal.add(item.caloriesKcal());
            p = p.add(item.proteinG());
            c = c.add(item.carbsG());
            f = f.add(item.fatG());
        }
        return new Targets(cal.setScale(0, RoundingMode.HALF_UP).intValue(), round1(p), round1(c), round1(f));
    }

    private static void validateMealTotals(Targets totals) {
        if (totals.caloriesKcal() > 20000
            || totals.proteinG().compareTo(new BigDecimal("2000")) > 0
            || totals.carbsG().compareTo(new BigDecimal("2000")) > 0
            || totals.fatG().compareTo(new BigDecimal("2000")) > 0) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
    }

    private static Map<String, Object> snapshotPlan(String name, String notes, List<Map<String, Object>> exercises) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", name);
        m.put("notes", nz(notes));
        m.put("exercises", exercises);
        return m;
    }

    private static Map<String, Object> snapshotTarget(TrainingModels.Target t) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("values", t.values());
        m.put("restSeconds", t.restSeconds());
        m.put("setType", t.setType() == null ? SetType.NORMAL : t.setType());
        m.put("rpe", t.rpe());
        return m;
    }

    private static Map<String, Object> snapshotMeal(String title, MealType type, OilLevel oil, LocalDate date,
                                                    String notes, Targets totals, List<Map<String, Object>> items) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("title", title);
        m.put("mealType", type);
        m.put("oilLevel", oil);
        m.put("mealDate", date.toString());
        m.put("notes", nz(notes));
        m.put("totals", totals);
        m.put("items", items);
        return m;
    }

    private static Map<String, Object> snapshotTemplate(String name, MealType type, OilLevel oil,
                                                        Targets totals, List<Map<String, Object>> items) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", name);
        m.put("defaultMealType", type);
        m.put("oilLevel", oil);
        m.put("totals", totals);
        m.put("items", items);
        return m;
    }

    private static Map<String, Object> snapshotProfile(NutritionGoal goal, int kcal, BigDecimal protein,
                                                       BigDecimal carbs, BigDecimal fat, boolean bonus) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("goal", goal);
        m.put("targetCaloriesKcal", kcal);
        m.put("targetProteinG", protein);
        m.put("targetCarbsG", carbs);
        m.put("targetFatG", fat);
        m.put("trainingDayBonusEnabled", bonus);
        return m;
    }

    private static Map<String, Object> candidateSummary(PlanningCandidate c) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("exerciseId", c.id());
        m.put("name", c.name());
        m.put("recordType", c.recordType());
        m.put("muscles", c.muscles() == null ? List.of() : c.muscles());
        m.put("equipment", c.equipment() == null ? List.of() : c.equipment());
        return m;
    }

    private static void compareTextField(List<DiffItem> diffs, String group, String label, String before, String after) {
        if (!Objects.equals(before, after)) {
            diffs.add(new DiffItem(group, label, DiffKind.CHANGED, before, after, List.of()));
        }
    }

    private String summarizePlanExercise(JsonNode ex, boolean english) {
        int setCount = ex.path("sets").size();
        int rest = ex.path("restSeconds").asInt();
        String rt = ex.path("recordType").asString();
        String first = setCount > 0 ? formatTargetNode(rt, ex.path("sets").get(0), english) : "";
        String notePart = ex.path("notes").asString("").isBlank() ? "" : (english ? " · " : " · 备注：") + ex.path("notes").asString();
        return setCount + (english ? " sets" : " 组")
            + (first.isEmpty() ? "" : " (" + first + ")")
            + " · " + rest + "s" + notePart;
    }

    private String summarizePlanItemInput(String name, PlanItemInput ex, boolean english) {
        int setCount = ex.sets().size();
        String first = setCount > 0 ? formatTarget(ex.recordType(), ex.sets().getFirst(), english) : "";
        return setCount + (english ? " sets" : " 组")
            + (first.isEmpty() ? "" : " (" + first + ")")
            + " · " + ex.restSeconds() + "s";
    }

    private String summarizeWorkoutExercise(WorkoutItem ex, boolean english) {
        long pending = ex.sets().stream().filter(s -> s.status() == SetStatus.PENDING).count();
        return ex.sets().size() + (english ? " sets (" + pending + " pending)" : " 组（" + pending + " 组待开始）")
            + " · " + ex.restSeconds() + "s";
    }

    private List<String> describeSetListChanges(JsonNode bSets, JsonNode aSets, String rt, boolean english) {
        List<String> lines = new ArrayList<>();
        int max = Math.max(bSets.size(), aSets.size());
        for (int i = 0; i < max; i++) {
            String prefix = english ? ("Set #" + (i + 1) + ": ") : ("第 " + (i + 1) + " 组：");
            if (i >= bSets.size()) {
                lines.add(prefix + "+ " + formatTargetNode(rt, aSets.get(i), english));
            } else if (i >= aSets.size()) {
                lines.add(prefix + "- " + formatTargetNode(rt, bSets.get(i), english));
            } else {
                String bf = formatTargetNode(rt, bSets.get(i), english);
                String af = formatTargetNode(rt, aSets.get(i), english);
                if (!bf.equals(af)) {
                    lines.add(prefix + bf + " → " + af);
                }
            }
        }
        return lines;
    }

    private String formatTargetNode(String rt, JsonNode setNode, boolean english) {
        String vals = formatValuesNode(rt, setNode.path("values"), english);
        String st = setNode.path("setType").asString("NORMAL");
        String stSuffix = "NORMAL".equals(st) ? "" : " [" + setTypeLabel(st, english) + "]";
        String rpe = setNode.path("rpe").isNull() || setNode.path("rpe").isMissingNode()
            ? "" : " RPE " + fmtDecimal(setNode.path("rpe").decimalValue());
        String rest = setNode.path("restSeconds").isNull() || setNode.path("restSeconds").isMissingNode()
            ? "" : " · " + setNode.path("restSeconds").asInt() + "s";
        return (vals.isEmpty() ? (english ? "Unfilled" : "未填") : vals) + stSuffix + rpe + rest;
    }

    private String formatTarget(RecordType rt, TrainingModels.Target t, boolean english) {
        String vals = formatValues(rt, t.values(), english);
        String st = t.setType() == null || t.setType() == SetType.NORMAL ? "" : " [" + setTypeLabel(t.setType().name(), english) + "]";
        String rpe = t.rpe() == null ? "" : " RPE " + fmtDecimal(t.rpe());
        String rest = t.restSeconds() == null ? "" : " · " + t.restSeconds() + "s";
        return (vals.isEmpty() ? (english ? "Unfilled" : "未填") : vals) + st + rpe + rest;
    }

    private String formatSetPatch(RecordType rt, SetView orig, SetPatch sp, boolean english) {
        Values beforeVals = orig.target();
        Values afterVals = sp.values() != null ? sp.values() : orig.target();
        String bStr = formatValues(rt, beforeVals, english);
        String aStr = formatValues(rt, afterVals, english);
        if (sp.setType() != null && sp.setType() != orig.setType()) {
            aStr += " [" + setTypeLabel(sp.setType().name(), english) + "]";
        }
        if (sp.restSeconds() != null && sp.restSeconds() != orig.restSeconds()) {
            aStr += " · " + sp.restSeconds() + "s";
        }
        return bStr + " → " + aStr;
    }

    private String formatWorkoutSetSnapshot(String rt, JsonNode setNode, boolean english) {
        String vals = formatValuesNode(rt, setNode.path("actual"), english);
        String st = setNode.path("setType").asString("NORMAL");
        String stSuffix = "NORMAL".equals(st) ? "" : " [" + setTypeLabel(st, english) + "]";
        String rpe = setNode.path("rpe").isNull() || setNode.path("rpe").isMissingNode()
            ? "" : " RPE " + fmtDecimal(setNode.path("rpe").decimalValue());
        return (vals.isEmpty() ? (english ? "Unfilled" : "未填") : vals) + stSuffix + rpe;
    }

    private String formatValues(RecordType rt, Values v, boolean english) {
        if (v == null) {
            return "";
        }
        return switch (rt) {
            case WEIGHT_REPS, ASSISTED_REPS -> (v.weight() == null ? "—" : fmtDecimal(v.weight()) + "kg")
                + " × " + (v.reps() == null ? "—" : v.reps() + (english ? " reps" : "次"));
            case BODYWEIGHT_REPS -> v.reps() == null ? "" : v.reps() + (english ? " reps" : "次");
            case DURATION -> v.durationSeconds() == null ? "" : fmtDecimal(v.durationSeconds()) + "s";
            case WEIGHT_DURATION -> (v.weight() == null ? "—" : fmtDecimal(v.weight()) + "kg")
                + " × " + (v.durationSeconds() == null ? "—" : fmtDecimal(v.durationSeconds()) + "s");
            case DISTANCE_DURATION -> (v.distanceMeters() == null ? "—" : fmtDecimal(v.distanceMeters()) + "m")
                + " / " + (v.durationSeconds() == null ? "—" : fmtDecimal(v.durationSeconds()) + "s");
        };
    }

    private String formatValuesNode(String rt, JsonNode v, boolean english) {
        if (v.isNull() || v.isMissingNode()) {
            return "";
        }
        String w = v.path("weight").isNull() ? null : fmtDecimal(v.path("weight").decimalValue());
        Integer r = v.path("reps").isNull() ? null : v.path("reps").asInt();
        String d = v.path("durationSeconds").isNull() ? null : fmtDecimal(v.path("durationSeconds").decimalValue());
        String m = v.path("distanceMeters").isNull() ? null : fmtDecimal(v.path("distanceMeters").decimalValue());
        return switch (rt) {
            case "WEIGHT_REPS", "ASSISTED_REPS" -> (w == null ? "—" : w + "kg")
                + " × " + (r == null ? "—" : r + (english ? " reps" : "次"));
            case "BODYWEIGHT_REPS" -> r == null ? "" : r + (english ? " reps" : "次");
            case "DURATION" -> d == null ? "" : d + "s";
            case "WEIGHT_DURATION" -> (w == null ? "—" : w + "kg") + " × " + (d == null ? "—" : d + "s");
            case "DISTANCE_DURATION" -> (m == null ? "—" : m + "m") + " / " + (d == null ? "—" : d + "s");
            default -> "";
        };
    }

    private String describeScheduleDay(JsonNode d, boolean english) {
        if (d == null || d.isMissingNode()) {
            return "";
        }
        String type = d.path("dayType").asString("REST");
        if ("REST".equals(type)) {
            String lbl = d.path("label").asString("");
            String n = d.path("notes").asString("");
            return (english ? "Rest" : "休息日")
                + (lbl.isBlank() ? "" : " · " + lbl)
                + (n.isBlank() ? "" : " (" + n + ")");
        }
        String planName = d.path("planName").asString("");
        String lbl = d.path("label").asString("");
        String n = d.path("notes").asString("");
        return (english ? "Training: " : "训练日：") + planName
            + (lbl.isBlank() ? "" : " · " + lbl)
            + (n.isBlank() ? "" : " (" + n + ")");
    }

    private static String dayLabel(int dow, boolean english) {
        if (english) {
            return switch (dow) {
                case 1 -> "Monday";
                case 2 -> "Tuesday";
                case 3 -> "Wednesday";
                case 4 -> "Thursday";
                case 5 -> "Friday";
                case 6 -> "Saturday";
                default -> "Sunday";
            };
        }
        return switch (dow) {
            case 1 -> "周一";
            case 2 -> "周二";
            case 3 -> "周三";
            case 4 -> "周四";
            case 5 -> "周五";
            case 6 -> "周六";
            default -> "周日";
        };
    }

    private static String setTypeLabel(String code, boolean english) {
        if (english) {
            return switch (code) {
                case "WARMUP" -> "Warmup";
                case "DROP" -> "Drop";
                case "FAILURE" -> "Failure";
                default -> "Normal";
            };
        }
        return switch (code) {
            case "WARMUP" -> "热身";
            case "DROP" -> "递减";
            case "FAILURE" -> "力竭";
            default -> "正式";
        };
    }

    private static String mealTypeLabel(String code, boolean english) {
        if (english) {
            return switch (code) {
                case "BREAKFAST" -> "Breakfast";
                case "LUNCH" -> "Lunch";
                case "DINNER" -> "Dinner";
                case "SNACK" -> "Snack";
                case "POST_WORKOUT" -> "Post-workout";
                default -> code;
            };
        }
        return switch (code) {
            case "BREAKFAST" -> "早餐";
            case "LUNCH" -> "午餐";
            case "DINNER" -> "晚餐";
            case "SNACK" -> "加餐";
            case "POST_WORKOUT" -> "练后餐";
            default -> code;
        };
    }

    private static String oilLabel(String code, boolean english) {
        if (english) {
            return switch (code) {
                case "LIGHT" -> "Light oil";
                case "HEAVY" -> "Heavy oil";
                default -> "Normal";
            };
        }
        return switch (code) {
            case "LIGHT" -> "少油清淡";
            case "HEAVY" -> "重油重口";
            default -> "正常堂食";
        };
    }

    private static String goalLabel(String code, boolean english) {
        if (english) {
            return switch (code) {
                case "CUT" -> "Cut";
                case "BULK" -> "Bulk";
                default -> "Maintain";
            };
        }
        return switch (code) {
            case "CUT" -> "减脂";
            case "BULK" -> "增肌";
            default -> "维持";
        };
    }

    private static String formatTotals(JsonNode t, boolean english) {
        return t.path("caloriesKcal").asInt() + " kcal · "
            + (english ? "P " : "蛋 ") + fmtDecimal(t.path("proteinG").decimalValue()) + "g / "
            + (english ? "C " : "碳 ") + fmtDecimal(t.path("carbsG").decimalValue()) + "g / "
            + (english ? "F " : "脂 ") + fmtDecimal(t.path("fatG").decimalValue()) + "g";
    }

    private static String formatMealItem(JsonNode item, boolean english) {
        String grams = fmtDecimal(item.path("estimatedGrams").decimalValue()) + "g";
        String cal = fmtDecimal(item.path("caloriesKcal").decimalValue()) + " kcal";
        String macros = (english ? "P " : "蛋 ") + fmtDecimal(item.path("proteinG").decimalValue()) + "g / "
            + (english ? "C " : "碳 ") + fmtDecimal(item.path("carbsG").decimalValue()) + "g / "
            + (english ? "F " : "脂 ") + fmtDecimal(item.path("fatG").decimalValue()) + "g";
        return grams + " · " + cal + " (" + macros + ")";
    }

    private Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.MICROS);
    }

    private static boolean sameInstant(Instant expected, Instant actual) {
        return expected != null
            && actual != null
            && expected.truncatedTo(ChronoUnit.MICROS).equals(actual.truncatedTo(ChronoUnit.MICROS));
    }

    private Target ensureAiReady(UUID user) {
        Target target = ai.selectedTarget(user, Workload.FAST_STRUCTURED);
        if (target.source() == Source.BUILTIN) {
            var plan = ai.plan(user);
            if (plan.usesPoints() && !plan.admin() && (plan.totalPoints() == null || plan.totalPoints() < 1)) {
                throw problem(429, "AI_QUOTA_EXCEEDED");
            }
        }
        return target;
    }

    private static UUID normalizeTargetId(EditTargetType type, UUID targetId) {
        boolean requiresId = type == EditTargetType.TRAINING_PLAN
            || type == EditTargetType.ACTIVE_WORKOUT
            || type == EditTargetType.WORKOUT_RECORD
            || type == EditTargetType.MEAL
            || type == EditTargetType.MEAL_TEMPLATE;
        if (requiresId && targetId == null) {
            throw problem(400, "AI_INVALID");
        }
        return requiresId ? targetId : null;
    }

    private static String targetKey(UUID targetId) {
        return targetId == null ? "SINGLETON" : targetId.toString();
    }

    private static ZoneId parseZone(String raw) {
        if (raw == null || raw.isBlank()) {
            return ZoneId.of("Asia/Shanghai");
        }
        try {
            return ZoneId.of(raw.strip());
        } catch (DateTimeException ex) {
            throw problem(400, "AI_INVALID");
        }
    }

    private Locale resolveLocale(UUID user) {
        LocaleContext requestContext = LocaleContextHolder.getLocaleContext();
        if (requestContext != null && requestContext.getLocale() != null) {
            return "en".equalsIgnoreCase(requestContext.getLocale().getLanguage())
                ? Locale.ENGLISH
                : Locale.SIMPLIFIED_CHINESE;
        }
        String accountLanguage = users.language(user);
        if (accountLanguage != null && accountLanguage.strip().toLowerCase(Locale.ROOT).startsWith("en")) {
            return Locale.ENGLISH;
        }
        return Locale.SIMPLIFIED_CHINESE;
    }

    private AiEditProposal ownedProposal(UUID user, UUID id, Instant now) {
        var row = proposals.selectOne(new QueryWrapper<AiEditProposal>()
            .eq("id", id)
            .eq("user_id", user));
        if (row == null || !row.expiresAt.isAfter(now)) {
            if (row != null) {
                proposals.deleteById(row.id);
            }
            throw problem(404, "AI_EDIT_NOT_FOUND");
        }
        return row;
    }

    private EditProposalView toView(AiEditProposal row) {
        EditTargetType type = EditTargetType.fromCode(row.targetType);
        EditProposalStatus status = EditProposalStatus.fromCode(row.status);
        List<DiffItem> diffs = row.diffJson == null ? List.of()
            : json.readValue(row.diffJson, new TypeReference<>() {});
        List<EditTurnView> turns = readTurns(row.turnsJson);
        return new EditProposalView(
            row.id,
            type,
            row.targetId,
            row.targetName,
            status,
            row.baseVersion,
            row.turnCount,
            MAX_TURNS,
            nz(row.summary),
            diffs,
            turns,
            row.failureCode,
            routePathFor(type, row.targetId, row.beforeJson),
            row.createdAt,
            row.updatedAt,
            row.expiresAt);
    }

    private String routePathFor(EditTargetType type, UUID targetId, String beforeJson) {
        return switch (type) {
            case TRAINING_PLAN -> "/training/plans/" + targetId + "/read";
            case WEEKLY_SCHEDULE -> "/training#schedule";
            case ACTIVE_WORKOUT, WORKOUT_RECORD -> "/training/workouts/" + targetId;
            case MEAL -> {
                String date = beforeJson == null ? "" : json.readTree(beforeJson).path("mealDate").asString("");
                yield date.isBlank() ? "/nutrition" : "/nutrition?date=" + date;
            }
            case MEAL_TEMPLATE, NUTRITION_PROFILE -> "/nutrition";
        };
    }

    private List<EditTurnView> readTurns(String turnsJson) {
        if (turnsJson == null || turnsJson.isBlank()) {
            return List.of();
        }
        return json.readValue(turnsJson, new TypeReference<>() {});
    }

    private <T> T strictDecode(String content, Class<T> type) {
        if (content == null) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
        try {
            String value = content.strip();
            if (value.startsWith("```")) {
                int start = value.indexOf('\n');
                if (start < 0 || !value.endsWith("```")) {
                    throw problem(502, "AI_RESPONSE_INVALID");
                }
                value = value.substring(start + 1, value.length() - 3).strip();
            }
            var result = strictJson.readValue(value, type);
            if (result == null || !validator.validate(result).isEmpty()) {
                throw problem(502, "AI_RESPONSE_INVALID");
            }
            return result;
        } catch (RuntimeException e) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
    }

    private JsonNode toNode(Object value) {
        return json.valueToTree(value);
    }

    private Map<String, Object> toMap(Object value) {
        return json.convertValue(value, new TypeReference<>() {});
    }

    private static boolean isVersionConflictCode(String code) {
        return code != null && (code.contains("VERSION_CONFLICT") || "AI_PLANNING_CONFLICT".equals(code));
    }

    private static BigDecimal round1(BigDecimal value) {
        return (value == null ? BigDecimal.ZERO : value).setScale(1, RoundingMode.HALF_UP);
    }

    private static String fmtDecimal(BigDecimal value) {
        if (value == null) {
            return "0";
        }
        BigDecimal stripped = value.stripTrailingZeros();
        return stripped.scale() < 0 ? stripped.setScale(0, RoundingMode.UNNECESSARY).toPlainString() : stripped.toPlainString();
    }

    private static String nz(String value) {
        return value == null ? "" : value;
    }

    private static String nz(String value, String fallback) {
        return value == null || value.isBlank() ? nz(fallback) : value;
    }

    private static String truncate(String value, int max) {
        if (value == null) {
            return "";
        }
        return value.length() <= max ? value : value.substring(0, max);
    }

    private record LoadedTarget(
        String targetName,
        long baseVersion,
        String routePath,
        Object beforeSnapshot,
        Map<String, Object> contextExtras,
        Map<UUID, PlanningCandidate> candidates,
        Set<UUID> availablePlanIds,
        Session workoutSession) {
    }

    private record GeneratedProposal(
        String summary,
        Map<String, Object> afterSnapshot,
        List<DiffItem> diffs,
        Map<String, Object> applyPayload) {
    }

    private record NormalizedMeals(
        List<MealItemInput> inputs,
        List<Map<String, Object>> itemSnapshots) {
    }

    private record RunningGeneration(AtomicBoolean stopRequested, AtomicReference<Future<?>> future) {
        void cancel() {
            stopRequested.set(true);
            Future<?> submitted = future.get();
            if (submitted != null) {
                submitted.cancel(true);
            }
        }
    }
}
