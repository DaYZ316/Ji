package io.github.dayz316.ji.training.internal.controller;

import io.github.dayz316.ji.training.api.TrainingModels.ExerciseStats;
import io.github.dayz316.ji.training.api.TrainingStatusQueries.RecentExercise;
import io.github.dayz316.ji.training.internal.service.ExerciseService;
import io.github.dayz316.ji.training.internal.service.TrainingStatusService;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.MessageSource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

import static io.github.dayz316.ji.training.api.ExerciseModels.*;

@RestController
@RequestMapping("/api/v1/exercises")
public class ExercisesController {
    private final ExerciseService exercises;
    private final TrainingStatusService status;
    private final MessageSource messages;
    private final ConcurrentHashMap<String, Metadata> metadataCache = new ConcurrentHashMap<>();

    @Autowired
    public ExercisesController(ExerciseService exercises, TrainingStatusService status, MessageSource messages) {
        this.exercises = exercises;
        this.status = status;
        this.messages = messages;
    }

    public ExercisesController(ExerciseService exercises, MessageSource messages) {
        this(exercises, null, messages);
    }

    @GetMapping
    public Page list(@AuthenticationPrincipal UUID user, @RequestParam(defaultValue = "") String query,
                     @RequestParam(defaultValue = "ALL") View view, @RequestParam(defaultValue = "false") boolean archived,
                     @RequestParam(required = false) Muscle muscle, @RequestParam(required = false) Equipment equipment,
                     @RequestParam(required = false) Category category, @RequestParam(required = false) RecordType recordType,
                     @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "10") int size) {
        return exercises.list(user, query, view, archived, muscle, equipment, category, recordType, page, size);
    }

    @GetMapping("/metadata")
    public Metadata metadata(Locale locale, HttpServletResponse response) {
        String lang = "en".equals(locale.getLanguage()) ? "en" : "zh-CN";
        response.setHeader(HttpHeaders.CONTENT_LANGUAGE, lang);
        response.addHeader(HttpHeaders.VARY, HttpHeaders.ACCEPT_LANGUAGE);
        Locale targetLocale = "en".equals(lang) ? Locale.ENGLISH : Locale.SIMPLIFIED_CHINESE;
        return metadataCache.computeIfAbsent(lang, ignored -> new Metadata(
            labels(Muscle.values(), "muscles", targetLocale),
            labels(Equipment.values(), "equipment", targetLocale),
            labels(Category.values(), "categories", targetLocale),
            labels(RecordType.values(), "recordTypes", targetLocale),
            labels(Difficulty.values(), "difficulties", targetLocale)));
    }

    @GetMapping("/recent")
    public java.util.List<RecentExercise> recent(@AuthenticationPrincipal UUID user,
                                                 @RequestParam(defaultValue = "6") int limit) {
        return status.recentExercises(user, limit);
    }

    @GetMapping("/index")
    public java.util.List<IndexItem> index(@AuthenticationPrincipal UUID user) {
        return exercises.index(user);
    }

    @GetMapping("/{id}")
    public Detail detail(@AuthenticationPrincipal UUID user, @PathVariable UUID id) {
        return exercises.detail(user, id);
    }

    @GetMapping("/{id}/source")
    public SourceSummary source(@AuthenticationPrincipal UUID user, @PathVariable UUID id) {
        return exercises.copySource(user, id);
    }

    @GetMapping("/{id}/stats")
    public ExerciseStats stats(@AuthenticationPrincipal UUID user, @PathVariable UUID id,
                               @RequestParam(defaultValue = "90") int days,
                               @RequestParam(required = false) String timeZone) {
        return status.exerciseStats(user, id, days, timeZone);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Detail create(@AuthenticationPrincipal UUID user, @Valid @RequestBody Input input) {
        return exercises.save(user, null, input);
    }

    @PutMapping("/{id}")
    public Detail update(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @Valid @RequestBody Input input) {
        return exercises.save(user, id, input);
    }

    @PutMapping("/{id}/status")
    public Detail status(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @Valid @RequestBody StatusInput input) {
        return exercises.status(user, id, input.status());
    }

    @PutMapping("/{id}/favorite")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void favorite(@AuthenticationPrincipal UUID user, @PathVariable UUID id) {
        exercises.favorite(user, id, true);
    }

    @DeleteMapping("/{id}/favorite")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unfavorite(@AuthenticationPrincipal UUID user, @PathVariable UUID id) {
        exercises.favorite(user, id, false);
    }

    private Map<String, String> labels(Enum<?>[] values, String group, Locale locale) {
        var result = new LinkedHashMap<String, String>();
        for (var value : values) {
            result.put(value.name(), messages.getMessage("exercise." + group + "." + value.name(), null, locale));
        }
        return Collections.unmodifiableMap(result);
    }
}
