package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.ai.internal.service.AiInlineModels.SetAdjustmentAiOutput;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.SetAdjustmentRequest;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.SetAdjustmentResponse;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.SubstituteAiOutput;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.SubstituteOption;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.SubstituteRequest;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.SubstituteResponse;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.WorkoutRecapAiOutput;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.WorkoutRecapRequest;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.WorkoutRecapResponse;
import io.github.dayz316.ji.identity.api.TrainingProfileQueries;
import io.github.dayz316.ji.training.api.ExerciseCatalog;
import io.github.dayz316.ji.training.api.ExerciseCatalog.PlanningCandidate;
import io.github.dayz316.ji.training.api.ExerciseModels.Equipment;
import io.github.dayz316.ji.training.api.ExerciseModels.Muscle;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import io.github.dayz316.ji.training.api.TrainingAgentAccess;
import io.github.dayz316.ji.training.api.TrainingModels.Session;
import io.github.dayz316.ji.training.api.TrainingModels.SetStatus;
import io.github.dayz316.ji.training.api.TrainingModels.SetView;
import io.github.dayz316.ji.training.api.TrainingModels.WorkoutItem;
import io.github.dayz316.ji.training.api.TrainingPlanning;
import io.github.dayz316.ji.training.api.TrainingStatusQueries;
import jakarta.validation.Validator;
import org.springframework.stereotype.Service;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

import static io.github.dayz316.ji.ai.internal.service.AiService.problem;

@Service
public class AiInlineService {
    private static final long SUBSTITUTES_DEADLINE_NANOS = 15_000_000_000L;
    private static final long SHORT_DEADLINE_NANOS = 12_000_000_000L;
    private static final int MAX_RECAP_LENGTH = 30;
    private static final Pattern TRAILING_RECAP_PUNCTUATION = Pattern.compile("[。.，,、；;：:\\s]+$");

    private final AiService ai;
    private final TrainingAgentAccess training;
    private final TrainingStatusQueries statusQueries;
    private final TrainingPlanning planning;
    private final ExerciseCatalog catalog;
    private final TrainingProfileQueries profiles;
    private final Validator validator;
    private final JsonMapper json;
    private final JsonMapper strictJson;

    public AiInlineService(AiService ai, TrainingAgentAccess training, TrainingStatusQueries statusQueries,
                           TrainingPlanning planning, ExerciseCatalog catalog, TrainingProfileQueries profiles,
                           Validator validator, JsonMapper json) {
        this.ai = ai;
        this.training = training;
        this.statusQueries = statusQueries;
        this.planning = planning;
        this.catalog = catalog;
        this.profiles = profiles;
        this.validator = validator;
        this.json = json;
        this.strictJson = json.rebuild()
            .enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
            .enable(DeserializationFeature.FAIL_ON_TRAILING_TOKENS)
            .build();
    }

    public SubstituteResponse exerciseSubstitutes(UUID user, SubstituteRequest request) {
        var target = ai.selectedTarget(user);
        var session = training.session(user, request.workoutId());
        if (!session.status().open()) {
            throw problem(409, "AI_TASK_WORKOUT_FINISHED");
        }
        var item = findItem(session, request.workoutExerciseId());
        var profile = profiles.trainingProfile(user);
        var history = planning.planningHistory(user);
        var preferred = history.stream()
            .flatMap(entry -> entry.exercises().stream())
            .map(TrainingPlanning.HistoryExercise::exerciseId)
            .distinct()
            .toList();
        var equipment = request.availableEquipment() == null ? List.<Equipment>of() : request.availableEquipment();
        var muscles = item.snapshot() == null || item.snapshot().primaryMuscles() == null
            ? List.<Muscle>of()
            : item.snapshot().primaryMuscles();
        var candidates = findCandidates(user, equipment, muscles, preferred, item.exerciseId());
        if (candidates.isEmpty() && !muscles.isEmpty()) {
            candidates = findCandidates(user, equipment, List.of(), preferred, item.exerciseId());
        }
        if (candidates.isEmpty()) {
            return new SubstituteResponse(List.of());
        }
        Map<UUID, PlanningCandidate> candidateMap = candidates.stream()
            .collect(Collectors.toMap(PlanningCandidate::id, Function.identity(), (a, b) -> a, LinkedHashMap::new));

        var currentExercise = new LinkedHashMap<String, Object>();
        currentExercise.put("exerciseId", item.exerciseId());
        currentExercise.put("name", item.name());
        currentExercise.put("recordType", item.recordType());
        currentExercise.put("primaryMuscles", muscles);
        currentExercise.put("equipment", item.snapshot() == null ? List.of() : item.snapshot().equipment());
        currentExercise.put("notes", item.notes());

        var context = new LinkedHashMap<String, Object>();
        context.put("workoutName", session.name());
        context.put("currentExercise", currentExercise);
        context.put("reason", request.reason() == null ? "" : request.reason().strip());
        context.put("availableEquipment", equipment);
        context.put("body", profile);
        context.put("recentHistory", history.stream().limit(10).toList());
        context.put("candidates", candidates);

        long deadline = System.nanoTime() + SUBSTITUTES_DEADLINE_NANOS;
        var decoded = ai.generate(user, target, prompt(AiInlinePrompts.SUBSTITUTES, context), deadline,
            content -> decodeSubstitutes(content, candidateMap));

        var options = new ArrayList<SubstituteOption>(decoded.options().size());
        for (var option : decoded.options()) {
            var detail = catalog.detail(user, option.exerciseId());
            options.add(new SubstituteOption(detail.id(), detail.name(), detail.recordType(),
                option.suggestedWeight(), option.suggestedReps(), option.reason().strip(), detail));
        }
        return new SubstituteResponse(List.copyOf(options));
    }

    public SetAdjustmentResponse setAdjustment(UUID user, SetAdjustmentRequest request) {
        var target = ai.selectedTarget(user);
        var session = training.session(user, request.workoutId());
        if (!session.status().open()) {
            throw problem(409, "AI_TASK_WORKOUT_FINISHED");
        }
        var item = findItem(session, request.workoutExerciseId());
        var completedSet = findSet(item, request.completedSetId());
        if (completedSet.status() != SetStatus.COMPLETED) {
            throw problem(400, "AI_INVALID");
        }
        var pendingSets = item.sets().stream()
            .filter(s -> s.status() == SetStatus.PENDING)
            .toList();
        if (pendingSets.isEmpty()) {
            return new SetAdjustmentResponse(false, null, null, null, "");
        }

        var profile = profiles.trainingProfile(user);
        var history = planning.planningHistory(user);
        var exerciseInfo = new LinkedHashMap<String, Object>();
        exerciseInfo.put("exerciseId", item.exerciseId());
        exerciseInfo.put("name", item.name());
        exerciseInfo.put("recordType", item.recordType());
        exerciseInfo.put("restSeconds", item.restSeconds());
        exerciseInfo.put("primaryMuscles", item.snapshot() == null ? List.of() : item.snapshot().primaryMuscles());

        var completedSets = item.sets().stream()
            .filter(s -> s.status() == SetStatus.COMPLETED)
            .toList();

        var context = new LinkedHashMap<String, Object>();
        context.put("exercise", exerciseInfo);
        context.put("completedSet", completedSet);
        context.put("completedSetsInExercise", completedSets);
        context.put("remainingPendingSets", pendingSets);
        context.put("body", profile);
        context.put("recentHistory", history.stream().limit(10).toList());

        long deadline = System.nanoTime() + SHORT_DEADLINE_NANOS;
        return ai.generate(user, target, prompt(AiInlinePrompts.SET_ADJUSTMENT, context), deadline,
            content -> decodeSetAdjustment(content, item.recordType()));
    }

    public WorkoutRecapResponse workoutRecap(UUID user, WorkoutRecapRequest request) {
        var target = ai.selectedTarget(user);
        var session = training.session(user, request.workoutId());
        if (session.status().open()) {
            throw problem(400, "AI_INVALID");
        }
        var report = statusQueries.workoutReport(user, request.workoutId());
        var exerciseSummaries = session.exercises().stream().map(e -> {
            var entry = new LinkedHashMap<String, Object>();
            entry.put("name", e.name());
            entry.put("recordType", e.recordType());
            entry.put("completedSets", e.sets().stream().filter(s -> s.status() == SetStatus.COMPLETED).count());
            return entry;
        }).toList();

        var context = new LinkedHashMap<String, Object>();
        context.put("workoutName", session.name());
        context.put("report", report);
        context.put("exercises", exerciseSummaries);

        long deadline = System.nanoTime() + SHORT_DEADLINE_NANOS;
        return ai.generate(user, target, prompt(AiInlinePrompts.WORKOUT_RECAP, context), deadline, this::decodeRecap);
    }

    private List<PlanningCandidate> findCandidates(UUID user, List<Equipment> equipment, List<Muscle> muscles,
                                                   List<UUID> preferred, UUID excludedExerciseId) {
        var pool = catalog.planningCandidates(user, equipment, muscles, List.of(), preferred);
        return pool.items().stream()
            .filter(candidate -> !candidate.id().equals(excludedExerciseId))
            .toList();
    }

    private SubstituteAiOutput decodeSubstitutes(String content, Map<UUID, PlanningCandidate> candidateMap) {
        var output = strictDecode(content, SubstituteAiOutput.class);
        var seen = new HashSet<UUID>();
        for (var option : output.options()) {
            var candidate = candidateMap.get(option.exerciseId());
            if (candidate == null || !seen.add(option.exerciseId())) {
                throw problem(502, "AI_RESPONSE_INVALID");
            }
            validateTargetFields(candidate.recordType(), option.suggestedWeight(), option.suggestedReps());
        }
        return output;
    }

    private SetAdjustmentResponse decodeSetAdjustment(String content, RecordType recordType) {
        var output = strictDecode(content, SetAdjustmentAiOutput.class);
        validateTargetFields(recordType, output.suggestedWeight(), output.suggestedReps());
        String cleanReason = output.reason() == null ? "" : output.reason().strip();
        if (Boolean.TRUE.equals(output.applicable())) {
            if (output.suggestedWeight() == null && output.suggestedReps() == null
                && output.suggestedRestSeconds() == null) {
                throw problem(502, "AI_RESPONSE_INVALID");
            }
            if (recordType == RecordType.WEIGHT_REPS
                && (output.suggestedWeight() == null || output.suggestedWeight().signum() < 0
                || output.suggestedReps() == null || output.suggestedReps() < 1)) {
                throw problem(502, "AI_RESPONSE_INVALID");
            }
            if ((recordType == RecordType.BODYWEIGHT_REPS || recordType == RecordType.ASSISTED_REPS)
                && (output.suggestedReps() == null || output.suggestedReps() < 1)) {
                throw problem(502, "AI_RESPONSE_INVALID");
            }
            if (cleanReason.isBlank()) {
                throw problem(502, "AI_RESPONSE_INVALID");
            }
            return new SetAdjustmentResponse(true, output.suggestedWeight(), output.suggestedReps(),
                output.suggestedRestSeconds(), cleanReason);
        }
        return new SetAdjustmentResponse(false, null, null, null, cleanReason);
    }

    private static void validateTargetFields(RecordType recordType, BigDecimal suggestedWeight, Integer suggestedReps) {
        boolean supportsReps = Set.of(RecordType.WEIGHT_REPS, RecordType.BODYWEIGHT_REPS, RecordType.ASSISTED_REPS)
            .contains(recordType);
        boolean supportsWeight = Set.of(RecordType.WEIGHT_REPS, RecordType.ASSISTED_REPS, RecordType.WEIGHT_DURATION)
            .contains(recordType);
        if ((!supportsWeight && suggestedWeight != null) || (!supportsReps && suggestedReps != null)) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
    }

    private WorkoutRecapResponse decodeRecap(String content) {
        var output = strictDecode(content, WorkoutRecapAiOutput.class);
        String recap = trimRecap(output.recap());
        if (recap.isBlank()) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
        return new WorkoutRecapResponse(recap);
    }

    private static String trimRecap(String raw) {
        String text = stripTrailingRecapPunctuation(raw.strip());
        if (text.length() <= MAX_RECAP_LENGTH && text.codePointCount(0, text.length()) <= MAX_RECAP_LENGTH) {
            return text;
        }
        int end = 0;
        int codepoints = 0;
        while (end < text.length()) {
            int next = end + Character.charCount(text.codePointAt(end));
            if (next > MAX_RECAP_LENGTH || codepoints + 1 > MAX_RECAP_LENGTH) {
                break;
            }
            end = next;
            codepoints++;
        }
        return stripTrailingRecapPunctuation(text.substring(0, end));
    }

    private static String stripTrailingRecapPunctuation(String value) {
        return TRAILING_RECAP_PUNCTUATION.matcher(value).replaceAll("").strip();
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

    private List<AiUpstream.Message> prompt(String system, Object context) {
        return List.of(new AiUpstream.Message("system", system), new AiUpstream.Message("user", json.writeValueAsString(context)));
    }

    private static WorkoutItem findItem(Session session, UUID workoutExerciseId) {
        return session.exercises().stream()
            .filter(item -> item.id().equals(workoutExerciseId))
            .findFirst()
            .orElseThrow(() -> problem(400, "AI_INVALID"));
    }

    private static SetView findSet(WorkoutItem item, UUID setId) {
        return item.sets().stream()
            .filter(set -> set.id().equals(setId))
            .findFirst()
            .orElseThrow(() -> problem(400, "AI_INVALID"));
    }
}
