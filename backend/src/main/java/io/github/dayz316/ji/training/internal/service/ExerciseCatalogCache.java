package io.github.dayz316.ji.training.internal.service;

import io.github.dayz316.ji.training.api.ExerciseModels.Equipment;
import io.github.dayz316.ji.training.api.ExerciseModels.IndexItem;
import io.github.dayz316.ji.training.api.ExerciseModels.Media;
import io.github.dayz316.ji.training.api.ExerciseModels.Muscle;
import io.github.dayz316.ji.training.api.ExerciseModels.Origin;
import io.github.dayz316.ji.training.api.ExerciseModels.Translation;
import io.github.dayz316.ji.training.internal.entity.Exercise;
import io.github.dayz316.ji.training.internal.mapper.ExerciseContentMapper.SourceRow;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Metrics;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Bounded process-local LRU/TTL cache for user-independent official exercise definitions.
 * User-specific favorite state is never stored here, and write transactions always bypass it.
 */
@Component
public class ExerciseCatalogCache {
    static final int MAX_ENTRIES = 1000;
    static final Duration TTL = Duration.ofMinutes(10);

    private final Object lock = new Object();
    private final Map<UUID, OfficialEntry> entries = new LinkedHashMap<>(64, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<UUID, OfficialEntry> eldest) {
            return size() > MAX_ENTRIES;
        }
    };
    private OfficialIndexEntry officialIndex;
    private final Clock clock;
    private final MeterRegistry meters;

    @Autowired
    public ExerciseCatalogCache(Clock clock, MeterRegistry meters) {
        this.clock = clock;
        this.meters = meters;
    }

    public ExerciseCatalogCache(Clock clock) {
        this(clock, Metrics.globalRegistry);
    }

    public boolean bypass() {
        return TransactionSynchronizationManager.isActualTransactionActive()
            && !TransactionSynchronizationManager.isCurrentTransactionReadOnly();
    }

    public OfficialEntry get(UUID id) {
        if (id == null || bypass()) {
            return null;
        }
        Instant now = clock.instant();
        OfficialEntry entry;
        synchronized (lock) {
            entry = entries.get(id);
            if (entry != null && !now.isBefore(entry.expiresAt())) {
                entries.remove(id);
                entry = null;
            }
        }
        event(entry != null ? "hit" : "miss");
        return entry;
    }

    public void putAll(Map<UUID, OfficialEntry> batch) {
        if (batch.isEmpty() || bypass()) {
            return;
        }
        Instant now = clock.instant();
        Instant expiresAt = now.plus(TTL);
        synchronized (lock) {
            entries.entrySet().removeIf(item -> !now.isBefore(item.getValue().expiresAt()));
            for (var item : batch.entrySet()) {
                var value = item.getValue();
                if (value != null && value.exercise().origin == Origin.SYSTEM) {
                    entries.put(item.getKey(), value.withExpiresAt(expiresAt));
                }
            }
        }
    }

    public List<IndexItem> getOfficialIndex() {
        if (bypass()) {
            return null;
        }
        Instant now = clock.instant();
        synchronized (lock) {
            if (officialIndex == null) {
                return null;
            }
            if (!now.isBefore(officialIndex.expiresAt())) {
                officialIndex = null;
                return null;
            }
            return officialIndex.items();
        }
    }

    public void putOfficialIndex(List<IndexItem> items) {
        if (bypass()) {
            return;
        }
        Instant expiresAt = clock.instant().plus(TTL);
        synchronized (lock) {
            officialIndex = new OfficialIndexEntry(List.copyOf(items), expiresAt);
        }
    }

    public void evictAfterCommit(UUID id) {
        if (id == null) {
            return;
        }
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    evict(id);
                }
            });
        } else {
            evict(id);
        }
    }

    private void evict(UUID id) {
        boolean removed;
        synchronized (lock) {
            removed = entries.remove(id) != null;
            officialIndex = null;
        }
        if (removed) {
            event("evict");
        }
    }

    private record OfficialIndexEntry(List<IndexItem> items, Instant expiresAt) {
    }

    private void event(String event) {
        Counter.builder("ji.training.exercise_cache").tag("event", event).register(meters).increment();
    }

    static Exercise snapshot(Exercise source) {
        var copy = new Exercise();
        copy.id = source.id;
        copy.name = source.name;
        copy.englishName = source.englishName;
        copy.normalizedName = source.normalizedName;
        copy.normalizedEnglishName = source.normalizedEnglishName;
        copy.origin = source.origin;
        copy.ownerId = source.ownerId;
        copy.status = source.status;
        copy.category = source.category;
        copy.recordType = source.recordType;
        copy.instructions = source.instructions;
        copy.tips = source.tips;
        copy.mistakes = source.mistakes;
        copy.sourceName = source.sourceName;
        copy.sourceUrl = source.sourceUrl;
        copy.author = source.author;
        copy.license = source.license;
        copy.licenseUrl = source.licenseUrl;
        copy.changes = source.changes;
        copy.createdAt = source.createdAt;
        copy.updatedAt = source.updatedAt;
        copy.copiedFromId = source.copiedFromId;
        copy.officialSourceId = source.officialSourceId;
        copy.copiedFromName = source.copiedFromName;
        return copy;
    }

    public record OfficialEntry(Exercise exercise, List<String> aliases, List<Muscle> primaryMuscles,
                                List<Muscle> secondaryMuscles, List<Equipment> equipment, List<Media> media,
                                Map<String, Translation> translations, SourceRow source, Instant expiresAt) {
        public OfficialEntry {
            exercise = snapshot(exercise);
            aliases = List.copyOf(aliases);
            primaryMuscles = List.copyOf(primaryMuscles);
            secondaryMuscles = List.copyOf(secondaryMuscles);
            equipment = List.copyOf(equipment);
            media = List.copyOf(media);
            translations = Map.copyOf(translations);
        }

        OfficialEntry withExpiresAt(Instant nextExpiresAt) {
            return new OfficialEntry(exercise, aliases, primaryMuscles, secondaryMuscles, equipment,
                media, translations, source, nextExpiresAt);
        }
    }
}
