package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.ai.internal.service.AiInlineModels.MealParseAiItem;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.MealParseAiOutput;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.MealParseRequest;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.MealParseResponse;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.MealRefineAiOutput;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.MealRefineRequest;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.MealRefineResponse;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.ParsedMealItem;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.ProgramDraftAiOutput;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.ProgramDraftDay;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.ProgramDraftExercise;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.ProgramDraftPlan;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.ProgramDraftRequest;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.ProgramDraftResponse;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.ProgramDraftWeek;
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
import io.github.dayz316.ji.nutrition.api.NutritionQueries;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.training.api.ExerciseCatalog;
import io.github.dayz316.ji.training.api.ExerciseCatalog.PlanningCandidate;
import io.github.dayz316.ji.training.api.ExerciseModels.Category;
import io.github.dayz316.ji.training.api.ExerciseModels.Detail;
import io.github.dayz316.ji.training.api.ExerciseModels.Equipment;
import io.github.dayz316.ji.training.api.ExerciseModels.Muscle;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import io.github.dayz316.ji.training.api.TrainingAgentAccess;
import io.github.dayz316.ji.training.api.TrainingModels.Session;
import io.github.dayz316.ji.training.api.TrainingModels.SetStatus;
import io.github.dayz316.ji.training.api.TrainingModels.SetView;
import io.github.dayz316.ji.training.api.TrainingModels.Values;
import io.github.dayz316.ji.training.api.TrainingModels.WorkoutItem;
import io.github.dayz316.ji.training.api.TrainingPlanning;
import io.github.dayz316.ji.training.api.TrainingStatusQueries;
import jakarta.validation.Validator;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.stereotype.Service;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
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
    private static final long MEAL_DEADLINE_NANOS = 25_000_000_000L;
    private static final int MAX_SUBSTITUTE_CANDIDATES = 40;
    private static final int MAX_FALLBACK_SUBSTITUTES = 3;
    private static final int MAX_IMAGE_BYTES = 2 * 1024 * 1024;
    private static final int MAX_RECAP_LENGTH = 30;
    private static final Pattern TRAILING_RECAP_PUNCTUATION = Pattern.compile("[。.，,、；;：:\\s]+$");
    private static final Set<String> ALLOWED_IMAGE_TYPES = Set.of("image/jpeg", "image/png", "image/webp");

    private final AiService ai;
    private final TrainingAgentAccess training;
    private final TrainingStatusQueries statusQueries;
    private final TrainingPlanning planning;
    private final ExerciseCatalog catalog;
    private final TrainingProfileQueries profiles;
    private final NutritionQueries nutrition;
    private final Validator validator;
    private final JsonMapper json;
    private final JsonMapper strictJson;

    public AiInlineService(AiService ai, TrainingAgentAccess training, TrainingStatusQueries statusQueries,
                           TrainingPlanning planning, ExerciseCatalog catalog, TrainingProfileQueries profiles,
                           NutritionQueries nutrition, Validator validator, JsonMapper json) {
        this.ai = ai;
        this.training = training;
        this.statusQueries = statusQueries;
        this.planning = planning;
        this.catalog = catalog;
        this.profiles = profiles;
        this.nutrition = nutrition;
        this.validator = validator;
        this.json = json;
        this.strictJson = json.rebuild()
            .enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
            .enable(DeserializationFeature.FAIL_ON_TRAILING_TOKENS)
            .build();
    }

    public SubstituteResponse exerciseSubstitutes(UUID user, SubstituteRequest request) {
        var target = ai.selectedTarget(user, AiModels.Workload.FAST_STRUCTURED);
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
        var selectedCandidates = prioritizeSubstituteCandidates(candidates, item, equipment, preferred);
        Map<UUID, PlanningCandidate> candidateMap = selectedCandidates.stream()
            .collect(Collectors.toMap(PlanningCandidate::id, Function.identity(), (a, b) -> a, LinkedHashMap::new));

        var currentExercise = new LinkedHashMap<String, Object>();
        currentExercise.put("exerciseId", item.exerciseId());
        currentExercise.put("name", item.name());
        currentExercise.put("recordType", item.recordType());
        currentExercise.put("primaryMuscles", muscles);
        currentExercise.put("equipment", item.snapshot() == null ? List.of() : item.snapshot().equipment());
        currentExercise.put("notes", item.notes());

        var allowedHistoryIds = new HashSet<UUID>(candidateMap.keySet());
        allowedHistoryIds.add(item.exerciseId());

        var context = new LinkedHashMap<String, Object>();
        context.put("workoutName", session.name());
        context.put("currentExercise", currentExercise);
        context.put("reason", request.reason() == null ? "" : request.reason().strip());
        context.put("availableEquipment", equipment);
        context.put("body", profile);
        context.put("recentHistory", relevantHistory(history, allowedHistoryIds));
        context.put("candidates", selectedCandidates.stream().map(c -> Map.of(
            "exerciseId", c.id(),
            "name", c.name(),
            "recordType", c.recordType(),
            "muscles", c.muscles() == null ? List.of() : c.muscles(),
            "equipment", c.equipment() == null ? List.of() : c.equipment()
        )).toList());

        long deadline = System.nanoTime() + SUBSTITUTES_DEADLINE_NANOS;
        final SubstituteAiOutput decoded;
        try {
            decoded = ai.generateFast(user, target, prompt(AiInlinePrompts.SUBSTITUTES, context), deadline,
                content -> decodeSubstitutes(content, candidateMap));
        } catch (ApiProblem ex) {
            if ("AI_UPSTREAM_RATE_LIMITED".equals(ex.code) || "AI_UPSTREAM_BUSY".equals(ex.code)) {
                return fallbackSubstitutes(user, item, selectedCandidates, equipment, preferred, history);
            }
            throw ex;
        }

        var options = new ArrayList<SubstituteOption>(decoded.options().size());
        for (var option : decoded.options()) {
            var detail = catalog.detail(user, option.exerciseId());
            options.add(new SubstituteOption(detail.id(), detail.name(), detail.recordType(),
                option.suggestedWeight(), option.suggestedReps(), option.reason().strip(), detail));
        }
        return new SubstituteResponse(List.copyOf(options));
    }

    public SetAdjustmentResponse setAdjustment(UUID user, SetAdjustmentRequest request) {
        var target = ai.selectedTarget(user, AiModels.Workload.FAST_STRUCTURED);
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
        context.put("recentHistory", relevantHistory(history, Set.of(item.exerciseId())));

        long deadline = System.nanoTime() + SHORT_DEADLINE_NANOS;
        return ai.generateFast(user, target, prompt(AiInlinePrompts.SET_ADJUSTMENT, context), deadline,
            content -> decodeSetAdjustment(content, item.recordType()));
    }

    public WorkoutRecapResponse workoutRecap(UUID user, WorkoutRecapRequest request) {
        var target = ai.selectedTarget(user, AiModels.Workload.FAST_STRUCTURED);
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
        return ai.generateFast(user, target, prompt(AiInlinePrompts.WORKOUT_RECAP, context), deadline, this::decodeRecap);
    }

    public MealParseResponse mealParse(UUID user, MealParseRequest request) {
        var target = ai.selectedTarget(user, AiModels.Workload.FAST_STRUCTURED);
        String text = request.text() == null ? "" : request.text().strip();
        var image = decodeImage(request.imageDataUrl());
        if (text.isBlank() && image == null) {
            throw problem(400, "AI_INVALID");
        }
        ZoneId zone = timeZone(request.timeZone());
        var context = nutrition.dailyContext(user, request.date(), zone.getId());
        var input = new LinkedHashMap<String, Object>();
        input.put("date", request.date());
        input.put("timeZone", zone.getId());
        input.put("mealTypeHint", request.mealTypeHint());
        input.put("description", text);
        input.put("today", context);
        var messages = List.of(
            new AiUpstream.Message("system", AiInlinePrompts.MEAL_PARSE),
            new AiUpstream.Message("user", json.writeValueAsString(input),
                image == null ? List.of() : List.of(image)));
        long deadline = System.nanoTime() + MEAL_DEADLINE_NANOS;
        return ai.generateFast(user, target, messages, deadline, this::decodeMealParse);
    }

    public MealRefineResponse mealRefine(UUID user, MealRefineRequest request) {
        var target = ai.selectedTarget(user, AiModels.Workload.FAST_STRUCTURED);
        ZoneId zone = timeZone(request.timeZone());
        var context = nutrition.dailyContext(user, request.date(), zone.getId());
        var input = new LinkedHashMap<String, Object>();
        input.put("date", request.date());
        input.put("timeZone", zone.getId());
        input.put("currentTitle", request.currentTitle().strip());
        input.put("currentDescription", request.currentDescription().strip());
        input.put("currentMealType", request.currentMealType());
        input.put("currentOilLevel", request.currentOilLevel());
        input.put("currentItems", request.currentItems() == null ? List.of() : request.currentItems());
        input.put("history", request.history() == null ? List.of() : request.history());
        input.put("instruction", request.instruction() == null ? "" : request.instruction().strip());
        input.put("today", context);
        long deadline = System.nanoTime() + MEAL_DEADLINE_NANOS;
        return ai.generateFast(user, target, prompt(AiInlinePrompts.MEAL_REFINE, input), deadline, this::decodeMealRefine);
    }

    public ProgramDraftResponse programDraft(UUID user, ProgramDraftRequest request) {
        var target = ai.selectedTarget(user, AiModels.Workload.DEEP_AGENT);
        var focus = request.focusMuscles() == null ? List.<Muscle>of() : request.focusMuscles();
        var pool = catalog.planningCandidates(user, List.of(), focus, List.of(), List.of());
        var candidatesById = pool.items().stream()
            .collect(Collectors.toMap(PlanningCandidate::id, Function.identity(), (a, b) -> a));

        var input = new LinkedHashMap<String, Object>();
        input.put("goal", request.goal().strip());
        input.put("daysPerWeek", request.daysPerWeek());
        input.put("durationWeeks", request.durationWeeks());
        input.put("deloadFinalWeek", request.deloadFinalWeek());
        input.put("focusMuscles", focus);
        input.put("instruction", request.instruction() == null ? "" : request.instruction().strip());
        input.put("profile", profiles.trainingProfile(user));
        input.put("candidates", pool.items().stream().map(c -> Map.of(
            "exerciseId", c.id(),
            "name", c.name(),
            "recordType", c.recordType(),
            "muscles", c.muscles(),
            "equipment", c.equipment()
        )).toList());

        long deadline = System.nanoTime() + 45_000_000_000L;
        return ai.generate(user, target, prompt(AiInlinePrompts.PROGRAM_DRAFT, input), deadline,
            content -> decodeProgramDraft(content, request, candidatesById));
    }

    private ProgramDraftResponse decodeProgramDraft(String content, ProgramDraftRequest request,
                                                    Map<UUID, PlanningCandidate> candidatesById) {
        var output = strictDecode(content, ProgramDraftAiOutput.class);
        var planMap = new LinkedHashMap<String, ProgramDraftPlan>();
        for (var p : output.plans()) {
            String key = p.key().strip();
            var exercises = new ArrayList<ProgramDraftExercise>(p.exercises().size());
            for (var ex : p.exercises()) {
                var candidate = candidatesById.get(ex.exerciseId());
                if (candidate == null) {
                    throw problem(502, "AI_RESPONSE_INVALID");
                }
                Integer reps = candidate.recordType() == RecordType.DURATION
                    || candidate.recordType() == RecordType.WEIGHT_DURATION
                    || candidate.recordType() == RecordType.DISTANCE_DURATION
                    ? null
                    : (ex.reps() == null ? 10 : ex.reps());
                BigDecimal weight = candidate.recordType() == RecordType.BODYWEIGHT_REPS
                    || candidate.recordType() == RecordType.DURATION
                    || candidate.recordType() == RecordType.DISTANCE_DURATION
                    ? null
                    : ex.weight();
                exercises.add(new ProgramDraftExercise(
                    candidate.id(),
                    candidate.name(),
                    candidate.recordType(),
                    candidate.muscles() == null ? List.of() : candidate.muscles(),
                    ex.sets(),
                    reps,
                    weight,
                    ex.restSeconds() == null ? 90 : ex.restSeconds(),
                    ex.notes() == null ? "" : ex.notes().strip()));
            }
            planMap.put(key, new ProgramDraftPlan(key, p.name().strip(),
                p.notes() == null ? "" : p.notes().strip(), List.copyOf(exercises)));
        }

        var dayByDow = new LinkedHashMap<Integer, ProgramDraftDay>();
        int trainingCount = 0;
        for (var d : output.days()) {
            if (dayByDow.containsKey(d.dayOfWeek())) {
                throw problem(502, "AI_RESPONSE_INVALID");
            }
            if (d.dayType() == io.github.dayz316.ji.training.api.TrainingModels.ScheduleDayType.TRAINING) {
                if (d.planKey() == null || !planMap.containsKey(d.planKey().strip())) {
                    throw problem(502, "AI_RESPONSE_INVALID");
                }
                trainingCount++;
                dayByDow.put(d.dayOfWeek(), new ProgramDraftDay(d.dayOfWeek(), d.dayType(),
                    d.planKey().strip(), d.label() == null ? "" : d.label().strip()));
            } else {
                dayByDow.put(d.dayOfWeek(), new ProgramDraftDay(d.dayOfWeek(), d.dayType(),
                    null, d.label() == null ? "" : d.label().strip()));
            }
        }
        if (dayByDow.size() != 7 || trainingCount == 0) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
        var sortedDays = new ArrayList<ProgramDraftDay>(7);
        for (int dow = 1; dow <= 7; dow++) {
            sortedDays.add(dayByDow.get(dow));
        }

        return new ProgramDraftResponse(
            output.scheduleName().strip(),
            output.notes() == null ? "" : output.notes().strip(),
            output.rationale().strip(),
            request.goal().strip(),
            request.durationWeeks(),
            request.deloadFinalWeek(),
            List.copyOf(planMap.values()),
            List.copyOf(sortedDays),
            buildProgramWeeks(request.durationWeeks(), request.deloadFinalWeek()));
    }

    private static List<ProgramDraftWeek> buildProgramWeeks(int durationWeeks, boolean deloadFinalWeek) {
        int workingWeeks = deloadFinalWeek ? durationWeeks - 1 : durationWeeks;
        var weeks = new ArrayList<ProgramDraftWeek>(durationWeeks);
        for (int week = 1; week <= durationWeeks; week++) {
            if (deloadFinalWeek && week == durationWeeks) {
                weeks.add(new ProgramDraftWeek(
                    week,
                    io.github.dayz316.ji.training.api.TrainingModels.MesocycleWeekPhase.DELOAD,
                    BigDecimal.valueOf(3.5),
                    new BigDecimal("0.60"),
                    new BigDecimal("0.80"),
                    "减载恢复周：降低训练容量与重量以消除累积疲劳"));
            } else {
                double progress = workingWeeks <= 1 ? 1.0 : (double) (week - 1) / (workingWeeks - 1);
                var phase = progress < 0.5
                    ? io.github.dayz316.ji.training.api.TrainingModels.MesocycleWeekPhase.ACCUMULATION
                    : io.github.dayz316.ji.training.api.TrainingModels.MesocycleWeekPhase.INTENSIFICATION;
                double rir = Math.round((3.0 - progress * 2.0) * 2.0) / 2.0;
                double vol = Math.round((0.90 + progress * 0.25) * 20.0) / 20.0;
                double intensity = Math.round((0.95 + progress * 0.075) * 20.0) / 20.0;
                weeks.add(new ProgramDraftWeek(
                    week,
                    phase,
                    BigDecimal.valueOf(rir),
                    BigDecimal.valueOf(Math.min(1.20, Math.max(0.85, vol))),
                    BigDecimal.valueOf(Math.min(1.10, Math.max(0.90, intensity))),
                    phase == io.github.dayz316.ji.training.api.TrainingModels.MesocycleWeekPhase.ACCUMULATION
                        ? "容量积累期"
                        : "强度推进期"));
            }
        }
        return weeks;
    }

    private MealParseResponse decodeMealParse(String content) {
        var output = strictDecode(content, MealParseAiOutput.class);
        var items = validateMealTotalsAndMapItems(output.items());
        String title = output.title().strip();
        String description = output.description() == null || output.description().isBlank()
            ? fallbackDescription(title, items)
            : output.description().strip();
        return new MealParseResponse(title, description, output.mealType(), output.oilLevel(),
            output.confidence(), items, output.note() == null ? "" : output.note().strip());
    }

    private MealRefineResponse decodeMealRefine(String content) {
        var output = strictDecode(content, MealRefineAiOutput.class);
        var items = validateMealTotalsAndMapItems(output.items());
        return new MealRefineResponse(output.title().strip(), output.description().strip(),
            output.mealType(), output.oilLevel(), output.confidence(), items,
            output.note() == null ? "" : output.note().strip(),
            output.changeSummary() == null ? "" : output.changeSummary().strip());
    }

    private List<ParsedMealItem> validateMealTotalsAndMapItems(List<MealParseAiItem> rawItems) {
        BigDecimal totalCalories = BigDecimal.ZERO;
        BigDecimal totalProtein = BigDecimal.ZERO;
        BigDecimal totalCarbs = BigDecimal.ZERO;
        BigDecimal totalFat = BigDecimal.ZERO;
        for (var item : rawItems) {
            totalCalories = totalCalories.add(item.calories());
            totalProtein = totalProtein.add(item.protein());
            totalCarbs = totalCarbs.add(item.carbs());
            totalFat = totalFat.add(item.fat());
        }
        BigDecimal maxCalories = new BigDecimal("20000");
        BigDecimal maxMacro = new BigDecimal("2000");
        if (totalCalories.compareTo(maxCalories) > 0
            || totalProtein.compareTo(maxMacro) > 0
            || totalCarbs.compareTo(maxMacro) > 0
            || totalFat.compareTo(maxMacro) > 0) {
            throw problem(502, "AI_RESPONSE_INVALID");
        }
        return rawItems.stream()
            .map(item -> new ParsedMealItem(item.name().strip(), item.grams() == null ? BigDecimal.ZERO : item.grams(),
                item.portion() == null ? null : item.portion().strip(), item.calories(), item.protein(),
                item.carbs(), item.fat()))
            .toList();
    }

    private static String fallbackDescription(String title, List<ParsedMealItem> items) {
        String joined = items.stream()
            .map(item -> {
                if (item.portionLabel() != null && !item.portionLabel().isBlank()) {
                    return item.name() + "（" + item.portionLabel() + "）";
                }
                if (item.estimatedGrams().signum() > 0) {
                    return item.name() + "（约 " + item.estimatedGrams().stripTrailingZeros().toPlainString() + "g）";
                }
                return item.name();
            })
            .collect(Collectors.joining("、"));
        String text = joined.isEmpty() ? title : title + "，包含 " + joined;
        return text.length() <= 500 ? text : text.substring(0, 500);
    }

    private static ZoneId timeZone(String value) {
        if (value == null || !ZoneId.getAvailableZoneIds().contains(value)) {
            throw problem(400, "AI_INVALID");
        }
        return ZoneId.of(value);
    }

    private static AiUpstream.ImagePart decodeImage(String dataUrl) {
        if (dataUrl == null || dataUrl.isBlank()) {
            return null;
        }
        String trimmed = dataUrl.strip();
        if (!trimmed.startsWith("data:")) {
            throw problem(400, "AI_IMAGE_INVALID");
        }
        int marker = trimmed.indexOf(";base64,");
        if (marker <= "data:".length()) {
            throw problem(400, "AI_IMAGE_INVALID");
        }
        String mediaType = trimmed.substring("data:".length(), marker);
        if (!ALLOWED_IMAGE_TYPES.contains(mediaType)) {
            throw problem(400, "AI_IMAGE_INVALID");
        }
        String payload = stripAsciiWhitespace(trimmed.substring(marker + ";base64,".length()));
        if (payload.isEmpty()) {
            throw problem(400, "AI_IMAGE_INVALID");
        }
        byte[] bytes;
        try {
            bytes = Base64.getDecoder().decode(payload);
        } catch (IllegalArgumentException ex) {
            throw problem(400, "AI_IMAGE_INVALID");
        }
        if (bytes.length == 0 || bytes.length > MAX_IMAGE_BYTES || !matchesMagic(mediaType, bytes)) {
            throw problem(400, "AI_IMAGE_INVALID");
        }
        return new AiUpstream.ImagePart(mediaType, Base64.getEncoder().encodeToString(bytes));
    }

    private static String stripAsciiWhitespace(String value) {
        var sb = new StringBuilder(value.length());
        for (int i = 0; i < value.length(); i++) {
            char ch = value.charAt(i);
            if (!Character.isWhitespace(ch)) {
                sb.append(ch);
            }
        }
        return sb.toString();
    }

    private static boolean matchesMagic(String mediaType, byte[] bytes) {
        return switch (mediaType) {
            case "image/jpeg" -> bytes.length >= 3 && (bytes[0] & 0xFF) == 0xFF && (bytes[1] & 0xFF) == 0xD8
                && (bytes[2] & 0xFF) == 0xFF;
            case "image/png" -> bytes.length >= 8 && (bytes[0] & 0xFF) == 0x89 && bytes[1] == 0x50
                && bytes[2] == 0x4E && bytes[3] == 0x47 && bytes[4] == 0x0D && bytes[5] == 0x0A
                && bytes[6] == 0x1A && bytes[7] == 0x0A;
            case "image/webp" -> bytes.length >= 12 && bytes[0] == 'R' && bytes[1] == 'I' && bytes[2] == 'F'
                && bytes[3] == 'F' && bytes[8] == 'W' && bytes[9] == 'E' && bytes[10] == 'B' && bytes[11] == 'P';
            default -> false;
        };
    }

    private List<PlanningCandidate> findCandidates(UUID user, List<Equipment> equipment, List<Muscle> muscles,
                                                   List<UUID> preferred, UUID excludedExerciseId) {
        var pool = catalog.planningCandidates(user, equipment, muscles, List.of(), preferred);
        return pool.items().stream()
            .filter(candidate -> !candidate.id().equals(excludedExerciseId))
            .toList();
    }

    private List<PlanningCandidate> prioritizeSubstituteCandidates(List<PlanningCandidate> candidates,
                                                                   WorkoutItem item,
                                                                   List<Equipment> requestedEquipment,
                                                                   List<UUID> preferred) {
        var currentGear = nonBodyweightEquipment(item.snapshot() == null ? List.of() : item.snapshot().equipment());
        boolean preferOtherGear = requestedEquipment.isEmpty() && !currentGear.isEmpty();
        Category currentCategory = item.snapshot() == null ? null : item.snapshot().category();
        var targetMuscles = item.snapshot() == null || item.snapshot().primaryMuscles() == null
            ? Set.<Muscle>of()
            : Set.copyOf(item.snapshot().primaryMuscles());
        var preferredSet = Set.copyOf(preferred);

        return candidates.stream()
            .sorted(Comparator.comparingInt((PlanningCandidate c) ->
                substituteRank(c, preferOtherGear, currentGear, preferredSet, currentCategory, targetMuscles))
                .reversed())
            .limit(MAX_SUBSTITUTE_CANDIDATES)
            .toList();
    }

    private static int substituteRank(PlanningCandidate candidate, boolean preferOtherGear,
                                      Set<Equipment> currentGear, Set<UUID> preferredSet,
                                      Category currentCategory, Set<Muscle> targetMuscles) {
        int score = 0;
        if (preferOtherGear && hasDifferentEquipment(candidate, currentGear)) {
            score += 1000;
        }
        if (preferredSet.contains(candidate.id())) {
            score += 100;
        }
        if (currentCategory != null && candidate.category() == currentCategory) {
            score += 20;
        }
        if (candidate.muscles() != null && !targetMuscles.isEmpty()) {
            for (var muscle : candidate.muscles()) {
                if (targetMuscles.contains(muscle)) {
                    score += 5;
                }
            }
        }
        return score;
    }

    private static Set<Equipment> nonBodyweightEquipment(List<Equipment> equipment) {
        if (equipment == null || equipment.isEmpty()) {
            return Set.of();
        }
        return equipment.stream()
            .filter(e -> e != Equipment.BODYWEIGHT)
            .collect(Collectors.toSet());
    }

    private static boolean hasDifferentEquipment(PlanningCandidate candidate, Set<Equipment> currentGear) {
        if (currentGear.isEmpty()) {
            return false;
        }
        var gear = candidate.equipment();
        if (gear == null || gear.isEmpty()) {
            return true;
        }
        return gear.stream()
            .filter(e -> e != Equipment.BODYWEIGHT)
            .noneMatch(currentGear::contains);
    }

    private static List<Map<String, Object>> relevantHistory(List<TrainingPlanning.HistoryEntry> history,
                                                             Set<UUID> allowedIds) {
        if (history == null || history.isEmpty() || allowedIds.isEmpty()) {
            return List.of();
        }
        var result = new ArrayList<Map<String, Object>>();
        for (var entry : history) {
            var matched = new ArrayList<Map<String, Object>>();
            for (var ex : entry.exercises()) {
                if (!allowedIds.contains(ex.exerciseId())) {
                    continue;
                }
                var item = new LinkedHashMap<String, Object>();
                item.put("exerciseId", ex.exerciseId());
                item.put("name", ex.name());
                item.put("recordType", ex.recordType());
                item.put("completedSets", ex.completedSets());
                item.put("totalSets", ex.totalSets());
                if (ex.latestActual() != null) {
                    item.put("latestActual", ex.latestActual());
                }
                if (ex.completedAt() != null) {
                    item.put("completedAt", ex.completedAt());
                }
                matched.add(item);
            }
            if (!matched.isEmpty()) {
                var row = new LinkedHashMap<String, Object>();
                row.put("startedAt", entry.startedAt());
                row.put("exercises", matched);
                result.add(row);
                if (result.size() >= 10) {
                    break;
                }
            }
        }
        return List.copyOf(result);
    }

    private SubstituteResponse fallbackSubstitutes(UUID user, WorkoutItem item, List<PlanningCandidate> candidates,
                                                     List<Equipment> requestedEquipment, List<UUID> preferred,
                                                     List<TrainingPlanning.HistoryEntry> history) {
        var picked = new ArrayList<PlanningCandidate>(MAX_FALLBACK_SUBSTITUTES);
        var usedPrimaryEquipment = new HashSet<Equipment>();
        var pickedIds = new HashSet<UUID>();

        for (var candidate : candidates) {
            if (picked.size() >= MAX_FALLBACK_SUBSTITUTES) {
                break;
            }
            Equipment primary = primaryEquipment(candidate);
            if (usedPrimaryEquipment.add(primary)) {
                picked.add(candidate);
                pickedIds.add(candidate.id());
            }
        }
        for (var candidate : candidates) {
            if (picked.size() >= MAX_FALLBACK_SUBSTITUTES) {
                break;
            }
            if (pickedIds.add(candidate.id())) {
                picked.add(candidate);
            }
        }

        var latestByExercise = new LinkedHashMap<UUID, TrainingPlanning.HistoryExercise>();
        if (history != null) {
            for (var entry : history) {
                for (var ex : entry.exercises()) {
                    if (ex.latestActual() != null) {
                        latestByExercise.putIfAbsent(ex.exerciseId(), ex);
                    }
                }
            }
        }

        int fallbackReps = defaultFallbackReps(item);
        var currentGear = nonBodyweightEquipment(item.snapshot() == null ? List.of() : item.snapshot().equipment());
        boolean checkOtherGear = requestedEquipment.isEmpty() && !currentGear.isEmpty();
        var preferredSet = Set.copyOf(preferred);
        boolean english = "en".equalsIgnoreCase(LocaleContextHolder.getLocale().getLanguage());

        var options = new ArrayList<SubstituteOption>(picked.size());
        for (var candidate : picked) {
            Detail detail = catalog.detail(user, candidate.id());
            var hist = latestByExercise.get(detail.id());
            Values histValues = hist != null && hist.recordType() == detail.recordType() ? hist.latestActual() : null;

            BigDecimal suggestedWeight = null;
            Integer suggestedReps = null;
            switch (detail.recordType()) {
                case WEIGHT_REPS, ASSISTED_REPS -> {
                    if (histValues != null && histValues.weight() != null && histValues.weight().signum() >= 0) {
                        suggestedWeight = histValues.weight();
                    }
                    suggestedReps = histValues != null && histValues.reps() != null && histValues.reps() >= 1
                        ? histValues.reps() : fallbackReps;
                }
                case BODYWEIGHT_REPS -> suggestedReps = histValues != null && histValues.reps() != null
                    && histValues.reps() >= 1 ? histValues.reps() : fallbackReps;
                case WEIGHT_DURATION -> {
                    if (histValues != null && histValues.weight() != null && histValues.weight().signum() >= 0) {
                        suggestedWeight = histValues.weight();
                    }
                }
                case DURATION, DISTANCE_DURATION -> {
                }
            }

            boolean isPreferred = preferredSet.contains(detail.id());
            boolean otherGear = checkOtherGear && hasDifferentEquipment(candidate, currentGear);
            String reason = fallbackReason(english, isPreferred, otherGear);
            options.add(new SubstituteOption(detail.id(), detail.name(), detail.recordType(),
                suggestedWeight, suggestedReps, reason, detail));
        }
        return new SubstituteResponse(List.copyOf(options));
    }

    private static Equipment primaryEquipment(PlanningCandidate candidate) {
        if (candidate.equipment() == null || candidate.equipment().isEmpty()) {
            return Equipment.BODYWEIGHT;
        }
        return candidate.equipment().stream()
            .filter(e -> e != Equipment.BODYWEIGHT)
            .findFirst()
            .orElse(candidate.equipment().getFirst());
    }

    private static int defaultFallbackReps(WorkoutItem item) {
        if (item.sets() != null) {
            for (var set : item.sets()) {
                if (set.target() != null && set.target().reps() != null && set.target().reps() >= 1) {
                    return set.target().reps();
                }
            }
            for (var set : item.sets()) {
                if (set.actual() != null && set.actual().reps() != null && set.actual().reps() >= 1) {
                    return set.actual().reps();
                }
            }
        }
        return 10;
    }

    private static String fallbackReason(boolean english, boolean isPreferred, boolean otherGear) {
        if (english) {
            if (isPreferred) {
                return "Recent muscle swap";
            }
            return otherGear ? "Other gear swap" : "Same-muscle swap";
        }
        if (isPreferred) {
            return "近期练过，同肌群平替";
        }
        return otherGear ? "同肌群替代器械平替" : "同肌群替代动作";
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
