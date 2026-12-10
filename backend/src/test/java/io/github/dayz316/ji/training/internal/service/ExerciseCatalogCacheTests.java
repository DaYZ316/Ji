package io.github.dayz316.ji.training.internal.service;

import io.github.dayz316.ji.training.api.ExerciseModels.Category;
import io.github.dayz316.ji.training.api.ExerciseModels.Equipment;
import io.github.dayz316.ji.training.api.ExerciseModels.IndexItem;
import io.github.dayz316.ji.training.api.ExerciseModels.Muscle;
import io.github.dayz316.ji.training.api.ExerciseModels.Origin;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import io.github.dayz316.ji.training.api.ExerciseModels.Status;
import io.github.dayz316.ji.training.internal.entity.Exercise;
import io.github.dayz316.ji.training.internal.service.ExerciseCatalogCache.OfficialEntry;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class ExerciseCatalogCacheTests {
    private final MutableClock clock = new MutableClock(Instant.parse("2026-12-04T00:00:00Z"));
    private final ExerciseCatalogCache cache = new ExerciseCatalogCache(clock);

    @AfterEach
    void clearTransactions() {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.clearSynchronization();
        }
        TransactionSynchronizationManager.clear();
    }

    private OfficialEntry entry(UUID id, Origin origin, String name) {
        var e = new Exercise();
        e.id = id;
        e.origin = origin;
        e.status = Status.ACTIVE;
        e.name = name;
        e.englishName = "Bench Press";
        e.category = Category.STRENGTH;
        e.recordType = RecordType.WEIGHT_REPS;
        e.updatedAt = clock.instant();
        return new OfficialEntry(e, List.of("卧推"), List.of(Muscle.CHEST), List.of(Muscle.TRICEPS),
            List.of(Equipment.BARBELL), List.of(), Map.of(), null, clock.instant());
    }

    @Test
    void hitsWithinTtlExpiresAfterDeadlineAndIgnoresPersonalExercises() {
        UUID officialId = UUID.randomUUID();
        UUID personalId = UUID.randomUUID();
        cache.putAll(Map.of(
            officialId, entry(officialId, Origin.SYSTEM, "杠铃卧推"),
            personalId, entry(personalId, Origin.CUSTOM, "个人动作")
        ));

        assertNull(cache.get(personalId));
        assertNotNull(cache.get(officialId));

        clock.advance(Duration.ofMinutes(9));
        assertNotNull(cache.get(officialId));

        // Hits do not renew TTL; entry expires at original 10-minute deadline.
        clock.advance(Duration.ofMinutes(1));
        assertNull(cache.get(officialId));
    }

    @Test
    void evictsLeastRecentlyUsedEntriesBeyondCapacity() {
        var batch = new LinkedHashMap<UUID, OfficialEntry>();
        UUID first = UUID.randomUUID();
        UUID second = UUID.randomUUID();
        batch.put(first, entry(first, Origin.SYSTEM, "动作1"));
        batch.put(second, entry(second, Origin.SYSTEM, "动作2"));
        for (int i = 2; i < ExerciseCatalogCache.MAX_ENTRIES; i++) {
            UUID id = UUID.randomUUID();
            batch.put(id, entry(id, Origin.SYSTEM, "动作" + i));
        }
        cache.putAll(batch);

        // Touch `first` so `second` becomes least-recently-used.
        assertNotNull(cache.get(first));

        UUID extra = UUID.randomUUID();
        cache.putAll(Map.of(extra, entry(extra, Origin.SYSTEM, "溢出动作")));

        assertNotNull(cache.get(first));
        assertNull(cache.get(second));
        assertNotNull(cache.get(extra));
    }

    @Test
    void writeTransactionsBypassCacheAndRollbackDoesNotEvict() {
        UUID id = UUID.randomUUID();
        cache.putAll(Map.of(id, entry(id, Origin.SYSTEM, "硬拉")));
        assertNotNull(cache.get(id));

        TransactionSynchronizationManager.setActualTransactionActive(true);
        TransactionSynchronizationManager.setCurrentTransactionReadOnly(false);
        TransactionSynchronizationManager.initSynchronization();

        assertTrue(cache.bypass());
        assertNull(cache.get(id));
        UUID ignored = UUID.randomUUID();
        cache.putAll(Map.of(ignored, entry(ignored, Origin.SYSTEM, "事务内不缓存")));
        cache.evictAfterCommit(id);

        var syncs = TransactionSynchronizationManager.getSynchronizations();
        syncs.forEach(s -> s.afterCompletion(TransactionSynchronization.STATUS_ROLLED_BACK));
        TransactionSynchronizationManager.clearSynchronization();
        TransactionSynchronizationManager.setActualTransactionActive(false);

        assertNotNull(cache.get(id));
        assertNull(cache.get(ignored));

        TransactionSynchronizationManager.setActualTransactionActive(true);
        TransactionSynchronizationManager.setCurrentTransactionReadOnly(false);
        TransactionSynchronizationManager.initSynchronization();
        cache.evictAfterCommit(id);
        var commitSyncs = TransactionSynchronizationManager.getSynchronizations();
        commitSyncs.forEach(TransactionSynchronization::afterCommit);
        TransactionSynchronizationManager.clearSynchronization();
        TransactionSynchronizationManager.setActualTransactionActive(false);

        assertNull(cache.get(id));
    }

    @Test
    void officialIndexCachesWithinTtlBypassesWritesAndClearsOnEviction() {
        UUID id = UUID.randomUUID();
        var items = List.of(new IndexItem(id, Origin.SYSTEM, List.of("杠铃卧推", "Barbell Bench Press"), List.of("平板卧推")));
        assertNull(cache.getOfficialIndex());

        cache.putOfficialIndex(items);
        assertEquals(items, cache.getOfficialIndex());

        clock.advance(Duration.ofMinutes(9));
        assertEquals(items, cache.getOfficialIndex());

        TransactionSynchronizationManager.setActualTransactionActive(true);
        TransactionSynchronizationManager.setCurrentTransactionReadOnly(false);
        assertNull(cache.getOfficialIndex());
        TransactionSynchronizationManager.setActualTransactionActive(false);

        assertEquals(items, cache.getOfficialIndex());

        cache.evictAfterCommit(id);
        assertNull(cache.getOfficialIndex());

        cache.putOfficialIndex(items);
        clock.advance(Duration.ofMinutes(10));
        assertNull(cache.getOfficialIndex());
    }

    private static final class MutableClock extends Clock {
        private Instant now;

        MutableClock(Instant now) {
            this.now = now;
        }

        void advance(Duration duration) {
            now = now.plus(duration);
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    }
}
