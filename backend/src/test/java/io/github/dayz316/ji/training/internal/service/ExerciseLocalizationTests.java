package io.github.dayz316.ji.training.internal.service;

import io.github.dayz316.ji.training.api.ExerciseModels.Translation;
import io.github.dayz316.ji.training.internal.entity.Exercise;
import org.junit.jupiter.api.Test;
import org.springframework.context.i18n.LocaleContextHolder;

import java.util.Locale;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;

class ExerciseLocalizationTests {
    @Test
    void missingTranslationsNeverRestoreLegacyTeaching() {
        var exercise = new Exercise();
        exercise.name = "旧中文名称";
        exercise.englishName = "Canonical name";
        exercise.instructions = "旧动作步骤";
        exercise.tips = "旧要点";
        exercise.mistakes = "旧错误";
        var localization = new ExerciseLocalization(null);
        LocaleContextHolder.setLocale(Locale.SIMPLIFIED_CHINESE);
        try {
            var empty = localization.display(exercise, Map.of());
            assertEquals("Canonical name", empty.name());
            assertEquals("", empty.instructions());
            assertEquals("", empty.tips());
            assertEquals("", empty.mistakes());
            var fallback = localization.display(exercise, Map.of("en", new Translation("English name", "English steps", "", "")));
            assertEquals("English name", fallback.name());
            assertEquals("English steps", fallback.instructions());
            LocaleContextHolder.setLocale(Locale.US);
            assertEquals(fallback, localization.display(exercise, Map.of("en", fallback)));
        } finally {
            LocaleContextHolder.resetLocaleContext();
        }
    }
}
