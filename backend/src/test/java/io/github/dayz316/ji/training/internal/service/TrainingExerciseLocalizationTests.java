package io.github.dayz316.ji.training.internal.service;

import io.github.dayz316.ji.training.api.ExerciseModels.Category;
import io.github.dayz316.ji.training.api.ExerciseModels.Credit;
import io.github.dayz316.ji.training.api.ExerciseModels.Detail;
import io.github.dayz316.ji.training.api.ExerciseModels.Equipment;
import io.github.dayz316.ji.training.api.ExerciseModels.Muscle;
import io.github.dayz316.ji.training.api.ExerciseModels.Origin;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import io.github.dayz316.ji.training.api.ExerciseModels.Status;
import io.github.dayz316.ji.training.api.ExerciseModels.Translation;
import io.github.dayz316.ji.training.internal.entity.Exercise;
import io.github.dayz316.ji.training.internal.mapper.ExerciseContentMapper;
import io.github.dayz316.ji.training.internal.mapper.ExerciseContentMapper.TextRow;
import io.github.dayz316.ji.training.internal.mapper.ExerciseMapper;
import io.github.dayz316.ji.training.internal.service.ExerciseCatalogCache.OfficialEntry;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.i18n.LocaleContextHolder;
import tools.jackson.databind.json.JsonMapper;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class TrainingExerciseLocalizationTests {
    private static final Instant NOW = Instant.parse("2026-12-09T08:00:00Z");

    private final JsonMapper json = JsonMapper.builder().build();

    @AfterEach
    void resetLocaleContext() {
        LocaleContextHolder.resetLocaleContext();
    }

    private static Detail snapshot(Origin origin, String name, String englishName, Map<String, Translation> translations) {
        return new Detail(
            UUID.randomUUID(), name, englishName, origin, Status.ACTIVE,
            List.of(), List.of(Muscle.CORE), List.of(), List.of(Equipment.BODYWEIGHT),
            Category.STRENGTH, RecordType.DURATION, "", "", "", false,
            new Credit("ji", "", "", "", "", ""), List.of(), NOW,
            "ji", null, null, translations, null, null
        );
    }

    @Test
    void localizedNameResolvesSystemSnapshotTranslationsAndPreservesCustomNames() {
        var support = new TrainingExerciseSupport(null, null, json);
        var official = snapshot(
            Origin.SYSTEM,
            "Plank",
            "Plank",
            Map.of(
                "zh-CN", new Translation("平板支撑", "", "", ""),
                "en", new Translation("Plank", "", "", "")
            )
        );
        var rawOfficial = support.toSnapshot(official);

        LocaleContextHolder.setLocale(Locale.SIMPLIFIED_CHINESE);
        assertEquals("平板支撑", support.localizedName("Plank", official));
        assertEquals("平板支撑", support.localizedName("Plank", rawOfficial));

        LocaleContextHolder.setLocale(Locale.ENGLISH);
        assertEquals("Plank", support.localizedName("平板支撑", official));
        assertEquals("Plank", support.localizedName("平板支撑", rawOfficial));

        var custom = snapshot(Origin.CUSTOM, "自定义平板", "Custom Plank", Map.of(
            "zh-CN", new Translation("中文自定义", "", "", ""),
            "en", new Translation("English Custom", "", "", "")
        ));
        LocaleContextHolder.setLocale(Locale.SIMPLIFIED_CHINESE);
        assertEquals("我的动作", support.localizedName("我的动作", custom));
        assertEquals("fallback", support.localizedName("fallback", "{not-json"));
        assertEquals("fallback", support.localizedName("fallback", (String) null));
    }

    @Test
    void localizedOfficialNamesResolvesFromCacheAndDatabaseByLocale() {
        UUID cachedId = UUID.randomUUID();
        UUID dbId = UUID.randomUUID();
        UUID draftId = UUID.randomUUID();

        var clock = Clock.fixed(NOW, ZoneOffset.UTC);
        var cache = new ExerciseCatalogCache(clock);
        var cachedExercise = new Exercise();
        cachedExercise.id = cachedId;
        cachedExercise.origin = Origin.SYSTEM;
        cachedExercise.status = Status.ACTIVE;
        cachedExercise.name = "Dead Bug";
        cachedExercise.englishName = "Dead Bug";
        cachedExercise.category = Category.STRENGTH;
        cachedExercise.recordType = RecordType.BODYWEIGHT_REPS;
        cachedExercise.updatedAt = NOW;
        cache.putAll(Map.of(cachedId, new OfficialEntry(
            cachedExercise, List.of(), List.of(Muscle.CORE), List.of(), List.of(Equipment.BODYWEIGHT), List.of(),
            Map.of("zh-CN", new Translation("死虫式", "", "", ""), "en", new Translation("Dead Bug", "", "", "")),
            null, NOW
        )));

        var dbExercise = new Exercise();
        dbExercise.id = dbId;
        dbExercise.origin = Origin.SYSTEM;
        dbExercise.status = Status.ACTIVE;
        dbExercise.name = "Air Bike";
        dbExercise.englishName = "Air Bike";

        var draftExercise = new Exercise();
        draftExercise.id = draftId;
        draftExercise.origin = Origin.SYSTEM;
        draftExercise.status = Status.DRAFT;
        draftExercise.name = "Draft Exercise";
        draftExercise.englishName = "Draft Exercise";

        var exerciseMapper = mock(ExerciseMapper.class);
        when(exerciseMapper.selectByIds(anyCollection())).thenReturn(List.of(dbExercise, draftExercise));
        var contentMapper = mock(ExerciseContentMapper.class);
        when(contentMapper.texts(anyList())).thenReturn(List.of(
            new TextRow(dbId, "zh-CN", "空中蹬车", "", "", ""),
            new TextRow(dbId, "en", "Air Bike", "", "", "")
        ));

        var service = new ExerciseService(
            exerciseMapper, null, null, null, null, null, null, clock,
            new ExerciseLocalization(contentMapper), null, cache
        );

        assertTrue(service.localizedOfficialNames(List.of()).isEmpty());

        LocaleContextHolder.setLocale(Locale.SIMPLIFIED_CHINESE);
        var zhNames = service.localizedOfficialNames(List.of(cachedId, dbId, draftId));
        assertEquals("死虫式", zhNames.get(cachedId));
        assertEquals("空中蹬车", zhNames.get(dbId));
        assertFalse(zhNames.containsKey(draftId));

        LocaleContextHolder.setLocale(Locale.ENGLISH);
        var enNames = service.localizedOfficialNames(List.of(cachedId, dbId));
        assertEquals("Dead Bug", enNames.get(cachedId));
        assertEquals("Air Bike", enNames.get(dbId));
    }
}
