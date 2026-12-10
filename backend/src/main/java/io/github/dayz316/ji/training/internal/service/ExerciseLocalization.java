package io.github.dayz316.ji.training.internal.service;

import io.github.dayz316.ji.training.api.ExerciseModels.Translation;
import io.github.dayz316.ji.training.internal.entity.Exercise;
import io.github.dayz316.ji.training.internal.mapper.ExerciseContentMapper;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Component
public class ExerciseLocalization {
    private final ExerciseContentMapper content;

    public ExerciseLocalization(ExerciseContentMapper content) {
        this.content = content;
    }

    private static String first(String... values) {
        return Arrays.stream(values).filter(value -> value != null && !value.isBlank()).findFirst().orElse("");
    }

    public Map<UUID, Map<String, Translation>> translations(List<UUID> ids) {
        return content.texts(ids).stream().collect(Collectors.groupingBy(ExerciseContentMapper.TextRow::exerciseId,
            Collectors.toMap(ExerciseContentMapper.TextRow::locale, ExerciseContentMapper.TextRow::content)));
    }

    public Map<UUID, Map<String, String>> translatedNames(List<UUID> ids) {
        if (ids == null || ids.isEmpty()) {
            return Map.of();
        }
        return content.names(ids).stream()
            .filter(row -> row.name() != null && !row.name().isBlank())
            .collect(Collectors.groupingBy(ExerciseContentMapper.NameRow::exerciseId,
                Collectors.toMap(ExerciseContentMapper.NameRow::locale, row -> row.name().strip(), (a, b) -> a)));
    }

    public Map<UUID, ExerciseContentMapper.SourceRow> sources(List<UUID> ids) {
        return content.sources(ids).stream().collect(Collectors.toMap(ExerciseContentMapper.SourceRow::exerciseId, row -> row));
    }

    public Translation display(Exercise exercise, Map<String, Translation> texts) {
        var english = texts.get("en");
        boolean useEnglish = "en".equals(LocaleContextHolder.getLocale().getLanguage());
        var selected = texts.get(useEnglish ? "en" : "zh-CN");
        return new Translation(first(selected == null ? null : selected.name(), english == null ? null : english.name(), exercise.englishName, exercise.name),
            first(selected == null ? null : selected.instructions(), english == null ? null : english.instructions()),
            first(selected == null ? null : selected.tips(), english == null ? null : english.tips()),
            first(selected == null ? null : selected.mistakes(), english == null ? null : english.mistakes()));
    }

    public String englishName(Exercise exercise, Map<String, Translation> texts) {
        return first(texts.containsKey("en") ? texts.get("en").name() : null, exercise.englishName);
    }

    public void save(UUID id, String locale, Translation text) {
        content.save(id, locale, new Translation(first(text.name()), first(text.instructions()), first(text.tips()), first(text.mistakes())));
    }
}
