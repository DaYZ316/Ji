package io.github.dayz316.ji.training.internal.service;

import com.baomidou.mybatisplus.core.MybatisConfiguration;
import com.baomidou.mybatisplus.core.metadata.TableInfoHelper;
import io.github.dayz316.ji.training.api.ExerciseModels.IndexItem;
import io.github.dayz316.ji.training.api.ExerciseModels.Origin;
import io.github.dayz316.ji.training.internal.controller.ExercisesController;
import io.github.dayz316.ji.training.internal.entity.Exercise;
import io.github.dayz316.ji.training.internal.entity.ExerciseAlias;
import io.github.dayz316.ji.training.internal.mapper.ExerciseAliasMapper;
import io.github.dayz316.ji.training.internal.mapper.ExerciseContentMapper;
import io.github.dayz316.ji.training.internal.mapper.ExerciseContentMapper.NameRow;
import io.github.dayz316.ji.training.internal.mapper.ExerciseMapper;
import org.apache.ibatis.builder.MapperBuilderAssistant;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class ExerciseIndexTests {
    private static final Instant NOW = Instant.parse("2026-12-10T02:00:00Z");

    @BeforeAll
    static void initMybatisMetadata() {
        var assistant = new MapperBuilderAssistant(new MybatisConfiguration(), "");
        TableInfoHelper.initTableInfo(assistant, Exercise.class);
        TableInfoHelper.initTableInfo(assistant, ExerciseAlias.class);
    }

    @Test
    void indexDeduplicatesNamesAndAliasesCachesOfficialAndAppendsCustomExercises() {
        UUID userId = UUID.randomUUID();
        UUID officialId = UUID.randomUUID();
        UUID customId = UUID.randomUUID();

        var official = new Exercise();
        official.id = officialId;
        official.origin = Origin.SYSTEM;
        official.name = "杠铃卧推";
        official.englishName = "Barbell Bench Press";

        var custom = new Exercise();
        custom.id = customId;
        custom.origin = Origin.CUSTOM;
        custom.name = "自建窄距卧推";
        custom.englishName = "Custom Close-Grip Bench";

        var officialAlias1 = new ExerciseAlias();
        officialAlias1.exerciseId = officialId;
        officialAlias1.name = "平板卧推";

        var officialAliasDuplicate = new ExerciseAlias();
        officialAliasDuplicate.exerciseId = officialId;
        officialAliasDuplicate.name = "杠铃卧推";

        var customAlias = new ExerciseAlias();
        customAlias.exerciseId = customId;
        customAlias.name = "窄距推胸";

        var exerciseMapper = mock(ExerciseMapper.class);
        when(exerciseMapper.selectList(any()))
            .thenReturn(List.of(official))
            .thenReturn(List.of(custom))
            .thenReturn(List.of(custom));

        var aliasMapper = mock(ExerciseAliasMapper.class);
        when(aliasMapper.selectList(any()))
            .thenReturn(List.of(officialAlias1, officialAliasDuplicate))
            .thenReturn(List.of(customAlias))
            .thenReturn(List.of(customAlias));

        var contentMapper = mock(ExerciseContentMapper.class);
        when(contentMapper.names(anyList())).thenReturn(List.of(
            new NameRow(officialId, "zh-CN", "杠铃卧推"),
            new NameRow(officialId, "en", "Barbell Bench Press")
        ));

        var clock = Clock.fixed(NOW, ZoneOffset.UTC);
        var cache = new ExerciseCatalogCache(clock);
        var service = new ExerciseService(
            exerciseMapper, aliasMapper, null, null, null, null, null, clock,
            new ExerciseLocalization(contentMapper), null, cache
        );

        var first = service.index(userId);
        assertEquals(2, first.size());
        assertEquals(
            new IndexItem(officialId, Origin.SYSTEM, List.of("杠铃卧推", "Barbell Bench Press"), List.of("平板卧推")),
            first.get(0)
        );
        assertEquals(
            new IndexItem(customId, Origin.CUSTOM, List.of("自建窄距卧推", "Custom Close-Grip Bench"), List.of("窄距推胸")),
            first.get(1)
        );

        // Second call hits official index cache and skips querying official exercises/translations again.
        var controller = new ExercisesController(service, null, null);
        var second = controller.index(userId);
        assertEquals(first, second);
        verify(contentMapper, times(1)).names(anyList());
        verify(exerciseMapper, times(3)).selectList(any());

        // Null user receives official index only without touching custom query.
        assertEquals(List.of(first.get(0)), service.index(null));
        verify(exerciseMapper, times(3)).selectList(any());
    }
}
