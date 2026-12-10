package io.github.dayz316.ji.training.internal.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.training.api.ExerciseAdministration;
import io.github.dayz316.ji.training.internal.entity.*;
import io.github.dayz316.ji.training.internal.mapper.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.util.*;
import java.util.stream.Collectors;

import static io.github.dayz316.ji.training.api.ExerciseModels.*;

@Service
@Transactional
public class ExerciseService implements ExerciseAdministration, io.github.dayz316.ji.training.api.ExerciseCatalog {
    private static final Set<String> MEDIA_PATHS = mediaPaths();
    private final ExerciseMapper exercises;
    private final ExerciseAliasMapper aliases;
    private final ExerciseMuscleMapper muscles;
    private final ExerciseEquipmentMapper equipment;
    private final ExerciseMediaMapper media;
    private final ExerciseFavoriteMapper favorites;
    private final UserDirectory users;
    private final Clock clock;
    private final ExerciseLocalization localization;
    private final ExerciseStorage storage;
    private final ExerciseCatalogCache catalogCache;

    @Autowired
    public ExerciseService(ExerciseMapper exercises, ExerciseAliasMapper aliases, ExerciseMuscleMapper muscles,
                           ExerciseEquipmentMapper equipment, ExerciseMediaMapper media,
                           ExerciseFavoriteMapper favorites, UserDirectory users, Clock clock, ExerciseLocalization localization,
                           ExerciseStorage storage, ExerciseCatalogCache catalogCache) {
        this.exercises = exercises;
        this.aliases = aliases;
        this.muscles = muscles;
        this.equipment = equipment;
        this.media = media;
        this.favorites = favorites;
        this.users = users;
        this.clock = clock;
        this.localization = localization;
        this.storage = storage;
        this.catalogCache = catalogCache;
    }

    public ExerciseService(ExerciseMapper exercises, ExerciseAliasMapper aliases, ExerciseMuscleMapper muscles,
                           ExerciseEquipmentMapper equipment, ExerciseMediaMapper media,
                           ExerciseFavoriteMapper favorites, UserDirectory users, Clock clock, ExerciseLocalization localization,
                           ExerciseStorage storage) {
        this(exercises, aliases, muscles, equipment, media, favorites, users, clock, localization, storage,
            new ExerciseCatalogCache(clock));
    }

    private static Reference reference(Detail detail) {
        return new Reference(detail.id(), detail.name(), detail.englishName(), detail.instructions());
    }

    private static Credit credit(Exercise e) {
        var changes = "free-exercise-db".equals(e.sourceName)
            && "Imported text; normalized classifications; no media imported".equals(e.changes)
            ? "Imported text; normalized classifications; see separate media credits" : e.changes;
        return new Credit(e.sourceName, e.sourceUrl, e.author, e.license, e.licenseUrl, changes);
    }

    private static void copyCredit(Exercise e, Credit c) {
        e.sourceName = c == null ? "" : clean(c.sourceName());
        e.sourceUrl = c == null ? "" : clean(c.sourceUrl());
        e.author = c == null ? "" : clean(c.author());
        e.license = c == null ? "" : clean(c.license());
        e.licenseUrl = c == null ? "" : clean(c.licenseUrl());
        e.changes = c == null ? "" : clean(c.changes());
    }

    private static void validateMedia(List<MediaInput> images) {
        for (var m : images) {
            var c = m.credit();
            if (!m.path().matches("/exercise-media/[a-zA-Z0-9/_-]+\\.webp") || !MEDIA_PATHS.contains(m.path()) || c == null || clean(c.sourceName()).isBlank()
                || clean(c.author()).isBlank() || clean(c.license()).isBlank() || !https(c.sourceUrl()) || !https(c.licenseUrl())) {
                throw invalid();
            }
        }
    }

    private static Set<String> mediaPaths() {
        var resource = ExerciseService.class.getResourceAsStream("/exercises/media-paths.txt");
        if (resource == null) {
            throw new IllegalStateException("Missing exercise media manifest");
        }
        try (var reader = new BufferedReader(new InputStreamReader(resource, StandardCharsets.UTF_8))) {
            return reader.lines().filter(line -> !line.isBlank()).collect(Collectors.toUnmodifiableSet());
        } catch (IOException ex) {
            throw new IllegalStateException("Unable to read exercise media manifest", ex);
        }
    }

    private static boolean https(String value) {
        try {
            var uri = java.net.URI.create(clean(value));
            return "https".equals(uri.getScheme()) && uri.getHost() != null && uri.getUserInfo() == null;
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    private static void validatePage(String query, int page, int size) {
        if (query == null || query.length() > 128 || page < 0 || size < 1 || size > 100 || (long) page * size > Integer.MAX_VALUE) {
            throw new ApiProblem(400, "INVALID_PAGINATION", "problem.invalidPagination");
        }
    }

    private static String clean(String value) {
        return value == null ? "" : value.strip();
    }

    private static String normalize(String value) {
        return clean(value).toLowerCase(Locale.ROOT);
    }

    private static String escapeLike(String value) {
        return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }

    private static ApiProblem notFound() {
        return new ApiProblem(404, "EXERCISE_NOT_FOUND", "problem.exerciseNotFound");
    }

    private static ApiProblem invalid() {
        return new ApiProblem(400, "EXERCISE_INVALID", "problem.exerciseInvalid");
    }

    @Override
    @Transactional(readOnly = true)
    public Page list(UUID user, String query, View view, boolean archived, Muscle muscle,
                     Equipment device, Category category, RecordType type, int page, int size) {
        var filter = Wrappers.lambdaQuery(Exercise.class);
        if (view == View.MINE) {
            filter.eq(Exercise::getOwnerId, user).eq(Exercise::getStatus, archived ? Status.ARCHIVED : Status.ACTIVE);
        } else {
            filter.and(w -> w.eq(Exercise::getOrigin, Origin.SYSTEM).eq(Exercise::getStatus, Status.ACTIVE)
                .or(x -> x.eq(Exercise::getOwnerId, user).eq(Exercise::getStatus, Status.ACTIVE)));
        }
        if (view == View.OFFICIAL) {
            filter.eq(Exercise::getOrigin, Origin.SYSTEM);
        }
        if (view == View.FAVORITES) {
            var ids = favorites.selectList(Wrappers.lambdaQuery(ExerciseFavorite.class).eq(ExerciseFavorite::getUserId, user))
                .stream().map(f -> f.exerciseId).toList();
            if (ids.isEmpty()) {
                validatePage(query, page, size);
                return new Page(List.of(), page, size, 0, 0);
            }
            filter.in(Exercise::getId, ids);
        }
        return search(user, filter, query, muscle, device, category, type, page, size);
    }

    @Override
    @Transactional(readOnly = true)
    public Page listSystem(String query, Status status, Muscle muscle, Equipment device,
                           Category category, RecordType type, int page, int size) {
        return search(null, Wrappers.lambdaQuery(Exercise.class).eq(Exercise::getOrigin, Origin.SYSTEM)
            .eq(status != null, Exercise::getStatus, status), query, muscle, device, category, type, page, size);
    }

    private Page search(UUID user, LambdaQueryWrapper<Exercise> filter, String query, Muscle muscle,
                        Equipment device, Category category, RecordType type, int page, int size) {
        validatePage(query, page, size);
        if (muscle != null) {
            var ids = muscles.selectList(Wrappers.lambdaQuery(ExerciseMuscle.class)
                .eq(ExerciseMuscle::getMuscle, muscle).eq(ExerciseMuscle::getIsPrimary, true)).stream().map(m -> m.exerciseId).toList();
            if (ids.isEmpty()) {
                return new Page(List.of(), page, size, 0, 0);
            }
            filter.in(Exercise::getId, ids);
        }
        if (device != null) {
            var ids = equipment.selectList(Wrappers.lambdaQuery(ExerciseEquipment.class).eq(ExerciseEquipment::getEquipment, device))
                .stream().map(e -> e.exerciseId).toList();
            if (ids.isEmpty()) {
                return new Page(List.of(), page, size, 0, 0);
            }
            filter.in(Exercise::getId, ids);
        }
        String normalized = normalize(query), escaped = escapeLike(normalized);
        if (!normalized.isEmpty()) {
            filter.and(w -> {
                w.like(Exercise::getNormalizedName, escaped).or().like(Exercise::getNormalizedEnglishName, escaped);
                w.or().apply("exists (select 1 from exercise_alias_catalog alias where alias.exercise_id=exercise_catalog.id and alias.normalized_name like {0})", "%" + escaped + "%")
                    .or().apply("exists (select 1 from exercise_translation text where text.exercise_id=exercise_catalog.id and lower(text.name) like {0})", "%" + escaped + "%");
            });
        }
        filter.eq(category != null, Exercise::getCategory, category).eq(type != null, Exercise::getRecordType, type);
        var pagination = new com.baomidou.mybatisplus.extension.plugins.pagination.Page<Exercise>((long) page + 1, size, false);
        pagination.setTotal(exercises.selectCount(filter));
        var found = exercises.search(pagination, filter, normalized);
        var details = details(found.getRecords(), user);
        var items = details.stream().map(d -> new Summary(d.id(), d.name(), d.englishName(), d.origin(), d.status(),
            d.primaryMuscles(), d.equipment(), d.category(), d.recordType(), d.favorite(),
            d.media().isEmpty() ? null : d.media().getFirst().path(),
            d.media().stream().limit(2).map(Media::path).toList(), d.source(), d.sourceId(), d.difficulty(), d.provenance())).toList();
        return new Page(items, page, size, found.getTotal(), (int) found.getPages());
    }

    @Transactional(readOnly = true)
    public List<IndexItem> index(UUID user) {
        var official = catalogCache.getOfficialIndex();
        if (official == null) {
            var rows = exercises.selectList(Wrappers.lambdaQuery(Exercise.class)
                .select(Exercise::getId, Exercise::getName, Exercise::getEnglishName)
                .eq(Exercise::getOrigin, Origin.SYSTEM)
                .eq(Exercise::getStatus, Status.ACTIVE)
                .orderByAsc(Exercise::getId));
            official = buildIndexItems(rows, Origin.SYSTEM, true);
            catalogCache.putOfficialIndex(official);
        }
        if (user == null) {
            return official;
        }
        var customRows = exercises.selectList(Wrappers.lambdaQuery(Exercise.class)
            .select(Exercise::getId, Exercise::getName, Exercise::getEnglishName)
            .eq(Exercise::getOrigin, Origin.CUSTOM)
            .eq(Exercise::getOwnerId, user)
            .eq(Exercise::getStatus, Status.ACTIVE)
            .orderByAsc(Exercise::getId));
        if (customRows.isEmpty()) {
            return official;
        }
        var custom = buildIndexItems(customRows, Origin.CUSTOM, false);
        var combined = new ArrayList<IndexItem>(official.size() + custom.size());
        combined.addAll(official);
        combined.addAll(custom);
        return List.copyOf(combined);
    }

    private List<IndexItem> buildIndexItems(List<Exercise> rows, Origin origin, boolean includeTranslations) {
        if (rows.isEmpty()) {
            return List.of();
        }
        var ids = rows.stream().map(e -> e.id).toList();
        var translated = new HashMap<UUID, Map<String, String>>();
        var aliasMap = new HashMap<UUID, List<String>>();
        for (int start = 0; start < ids.size(); start += 500) {
            var chunk = ids.subList(start, Math.min(ids.size(), start + 500));
            if (includeTranslations) {
                translated.putAll(localization.translatedNames(chunk));
            }
            for (var alias : aliases.selectList(Wrappers.lambdaQuery(ExerciseAlias.class)
                .select(ExerciseAlias::getExerciseId, ExerciseAlias::getName)
                .in(ExerciseAlias::getExerciseId, chunk)
                .orderByAsc(ExerciseAlias::getNormalizedName))) {
                if (alias.name != null && !alias.name.isBlank()) {
                    aliasMap.computeIfAbsent(alias.exerciseId, ignored -> new ArrayList<>()).add(alias.name.strip());
                }
            }
        }
        var result = new ArrayList<IndexItem>(rows.size());
        for (var e : rows) {
            var names = new LinkedHashSet<String>();
            if (includeTranslations) {
                var localeMap = translated.getOrDefault(e.id, Map.of());
                addNonBlank(names, localeMap.get("zh-CN"));
                addNonBlank(names, localeMap.get("en"));
            }
            addNonBlank(names, e.name);
            addNonBlank(names, e.englishName);
            var aliasSet = new LinkedHashSet<String>();
            for (var alias : aliasMap.getOrDefault(e.id, List.of())) {
                if (!names.contains(alias)) {
                    aliasSet.add(alias);
                }
            }
            result.add(new IndexItem(e.id, origin, List.copyOf(names), List.copyOf(aliasSet)));
        }
        return List.copyOf(result);
    }

    private static void addNonBlank(Set<String> target, String value) {
        if (value != null && !value.isBlank()) {
            target.add(value.strip());
        }
    }

    @Override
    @Transactional(readOnly = true)
    public Detail detail(UUID user, UUID id) {
        var cached = catalogCache.get(id);
        if (cached != null && cached.exercise().status == Status.ACTIVE) {
            return toDetail(cached, isFavorite(user, id), true);
        }
        return details(List.of(accessible(user, id, false)), user).getFirst();
    }

    @Transactional(readOnly = true)
    public Optional<Detail> planningDetail(UUID user, UUID id) {
        var cached = catalogCache.get(id);
        if (cached != null && cached.exercise().status == Status.ACTIVE) {
            return Optional.of(toDetail(cached, isFavorite(user, id), true));
        }
        var e = exercises.selectOne(Wrappers.lambdaQuery(Exercise.class).eq(Exercise::getId, id).and(w ->
            w.eq(Exercise::getOrigin, Origin.SYSTEM).eq(Exercise::getStatus, Status.ACTIVE)
                .or(x -> x.eq(Exercise::getOwnerId, user))));
        return e == null ? Optional.empty() : Optional.of(details(List.of(e), user).getFirst());
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, String> localizedOfficialNames(Collection<UUID> ids) {
        if (ids == null || ids.isEmpty()) {
            return Map.of();
        }
        var unique = new LinkedHashSet<UUID>();
        for (var id : ids) {
            if (id != null) {
                unique.add(id);
            }
        }
        if (unique.isEmpty()) {
            return Map.of();
        }
        var result = new LinkedHashMap<UUID, String>();
        var missing = new ArrayList<UUID>();
        for (var id : unique) {
            var cached = catalogCache.get(id);
            if (cached != null) {
                if (cached.exercise().origin == Origin.SYSTEM && cached.exercise().status != Status.DRAFT) {
                    var name = localization.display(cached.exercise(), cached.translations()).name();
                    if (name != null && !name.isBlank()) {
                        result.put(id, name.strip());
                    }
                }
            } else {
                missing.add(id);
            }
        }
        if (!missing.isEmpty()) {
            var found = exercises.selectByIds(missing).stream()
                .filter(e -> e.origin == Origin.SYSTEM && e.status != Status.DRAFT)
                .toList();
            if (!found.isEmpty()) {
                var texts = localization.translations(found.stream().map(e -> e.id).toList());
                for (var e : found) {
                    var name = localization.display(e, texts.getOrDefault(e.id, Map.of())).name();
                    if (name != null && !name.isBlank()) {
                        result.put(e.id, name.strip());
                    }
                }
            }
        }
        return Map.copyOf(result);
    }

    @Override
    @Transactional(readOnly = true)
    public SourceSummary copySource(UUID user, UUID id) {
        var copy = accessible(user, id, false);
        if (copy.copiedFromId == null) {
            throw notFound();
        }
        var source = exercises.selectById(copy.copiedFromId);
        if (source == null || (source.origin == Origin.CUSTOM && !user.equals(source.ownerId))) {
            throw notFound();
        }
        // Only reveal the saved name and status of an unavailable source, never draft content.
        return new SourceSummary(source.id, source.status == Status.ACTIVE ? detail(user, source.id).name() : copy.copiedFromName, source.status);
    }

    @Override
    @Transactional(readOnly = true)
    public List<Reference> candidates(UUID user, String query, int page, int size) {
        var result = list(user, query, View.ALL, false, null, null, null, null, page, size);
        var ids = result.items().stream().map(Summary::id).toList();
        if (ids.isEmpty()) {
            return List.of();
        }
        var selected = exercises.selectByIds(ids);
        var byId = details(selected, user).stream().collect(Collectors.toMap(Detail::id, ExerciseService::reference));
        return ids.stream().map(byId::get).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public Reference reference(UUID user, UUID id) {
        return reference(detail(user, id));
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Reference> match(UUID user, String exactName) {
        validatePage(exactName, 0, 2);
        String term = normalize(exactName);
        if (term.isEmpty()) {
            return Optional.empty();
        }
        var selected = exercises.selectList(Wrappers.lambdaQuery(Exercise.class).eq(Exercise::getStatus, Status.ACTIVE)
            .and(w -> w.eq(Exercise::getOrigin, Origin.SYSTEM).or().eq(Exercise::getOwnerId, user))
            .and(w -> w.eq(Exercise::getNormalizedName, term).or().eq(Exercise::getNormalizedEnglishName, term)
                .or().apply("exists(select 1 from exercise_translation text where text.exercise_id=exercise_catalog.id and lower(text.name)={0})", term)
                .or().apply("exists(select 1 from exercise_alias_catalog alias where alias.exercise_id=exercise_catalog.id and alias.normalized_name={0})", term))
            .last("LIMIT 2"));
        return selected.size() == 1 ? Optional.of(reference(details(selected, user).getFirst())) : Optional.empty();
    }

    @Override
    @Transactional(readOnly = true)
    public CandidatePool planningCandidates(UUID user, List<Equipment> devices, List<Muscle> targets,
                                            List<String> names, List<UUID> preferred) {
        var active = exercises.selectList(Wrappers.lambdaQuery(Exercise.class).eq(Exercise::getStatus, Status.ACTIVE)
            .and(w -> w.eq(Exercise::getOrigin, Origin.SYSTEM).or().eq(Exercise::getOwnerId, user)));
        if (active.isEmpty()) {
            return new CandidatePool(List.of(), List.copyOf(names));
        }
        var available = details(active, user).stream().filter(d ->
            (devices.isEmpty() || d.equipment().stream().allMatch(e -> e == Equipment.BODYWEIGHT || devices.contains(e)))
                && (targets.isEmpty() || d.primaryMuscles().stream().anyMatch(targets::contains))).toList();
        var selected = new LinkedHashMap<UUID, Detail>();
        var unresolved = new ArrayList<String>();
        for (var name : names) {
            Origin requested = name.startsWith("个人：") ? Origin.CUSTOM : name.startsWith("官方：") ? Origin.SYSTEM : null;
            var term = normalize(requested == null ? name : name.substring(3));
            var matches = available.stream().filter(d -> requested == null || d.origin() == requested).filter(d -> normalize(d.name()).equals(term)
                || normalize(d.englishName()).equals(term) || d.aliases().stream().anyMatch(a -> normalize(a).equals(term))).toList();
            if (matches.size() == 1) {
                selected.put(matches.getFirst().id(), matches.getFirst());
            } else {
                unresolved.add(name);
            }
        }
        var preferredSet = new HashSet<>(preferred);
        available.stream().filter(d -> preferredSet.contains(d.id())).sorted(Comparator.comparing(Detail::name).thenComparing(Detail::id))
            .limit(Math.clamp(100 - selected.size(), 0, 40)).forEach(d -> selected.put(d.id(), d));
        var official = available.stream().filter(d -> d.origin() == Origin.SYSTEM)
            .sorted(Comparator.comparing(Detail::name).thenComparing(Detail::id)).toList();
        var personal = available.stream().filter(d -> d.origin() == Origin.CUSTOM)
            .sorted(Comparator.comparing(Detail::name).thenComparing(Detail::id)).toList();
        for (int i = 0; selected.size() < 100 && i < Math.max(official.size(), personal.size()); i++) {
            if (i < personal.size()) {
                selected.putIfAbsent(personal.get(i).id(), personal.get(i));
            }
            if (selected.size() < 100 && i < official.size()) {
                selected.putIfAbsent(official.get(i).id(), official.get(i));
            }
        }
        return new CandidatePool(selected.values().stream().map(d -> new PlanningCandidate(d.id(), d.name(), d.englishName(),
            d.origin(), d.recordType(), d.primaryMuscles(), d.equipment(), d.category(), d.difficulty(),
            d.instructions() == null ? "" : d.instructions().substring(0, Math.min(1000, d.instructions().length())))).toList(), unresolved);
    }

    @Override
    @Transactional(readOnly = true)
    public Detail systemDetail(UUID id) {
        return details(List.of(system(id, false)), null, false).getFirst();
    }

    @Override
    public Object previewSave(UUID user, UUID id, Input input) {
        var before = id == null ? null : detail(user, id);
        var e = id == null ? fresh(Origin.CUSTOM, user) : owned(user, id);
        apply(e, input);
        if (input.copiedFromId() != null) {
            accessible(user, input.copiedFromId(), true);
        }
        var result = new LinkedHashMap<String, Object>();
        result.put("before", before);
        result.put("after", input);
        return result;
    }

    @Override
    public Detail save(UUID user, UUID id, Input input) {
        users.lockExisting(user);
        Exercise e = id == null ? fresh(Origin.CUSTOM, user) : owned(user, id);
        apply(e, input);
        if (id == null && input.copiedFromId() != null) {
            Exercise source = accessible(user, input.copiedFromId(), true);
            e.copiedFromId = source.id;
            e.officialSourceId = source.origin == Origin.SYSTEM ? source.id : source.officialSourceId;
            e.copiedFromName = detail(user, source.id).name();
            copyCredit(e, credit(source));
            // Provenance is stored separately; preserve the original credit text without truncation.
            persist(e, input, true);
            for (var original : media.selectList(Wrappers.lambdaQuery(ExerciseMedia.class).eq(ExerciseMedia::getExerciseId, source.id))) {
                original.id = UUID.randomUUID();
                original.exerciseId = e.id;
                storage.insert(original, Origin.CUSTOM);
            }
        } else {
            persist(e, input, id == null);
        }
        return detail(user, e.id);
    }

    @Override
    public Detail status(UUID user, UUID id, Status status) {
        if (status == Status.DRAFT) {
            throw invalid();
        }
        users.lockExisting(user);
        Exercise e = owned(user, id);
        e.status = status;
        e.updatedAt = clock.instant();
        storage.save(e, false);
        return detail(user, id);
    }

    @Override
    public void favorite(UUID user, UUID id, boolean add) {
        users.lockExisting(user);
        Exercise e = accessible(user, id, true);
        if (add && e.status != Status.ACTIVE) {
            throw notFound();
        }
        var filter = Wrappers.lambdaQuery(ExerciseFavorite.class).eq(ExerciseFavorite::getUserId, user).eq(ExerciseFavorite::getExerciseId, id);
        if (!add) {
            favorites.delete(filter);
        } else if (favorites.selectCount(filter) == 0) {
            var favorite = new ExerciseFavorite();
            favorite.id = UUID.randomUUID();
            favorite.userId = user;
            favorite.exerciseId = id;
            favorite.createdAt = clock.instant();
            favorites.insert(favorite);
        }
    }

    @Override
    public Detail saveSystem(UUID actor, UUID id, AdminInput input) {
        users.lockExisting(actor);
        Exercise e = id == null ? fresh(Origin.SYSTEM, null) : system(id, true);
        apply(e, input.exercise());
        copyCredit(e, input.credit());
        validateMedia(input.media());
        if (e.status == Status.ACTIVE) {
            validatePublished(e, input.media());
        }
        persist(e, input.exercise(), id == null);
        if (input.translations() == null || !input.translations().containsKey("zh-CN")) {
            localization.save(e.id, "zh-CN", new Translation(e.name, e.instructions, e.tips, e.mistakes));
        }
        if (input.translations() != null) {
            if (!Set.of("zh-CN", "en").containsAll(input.translations().keySet())) {
                throw invalid();
            }
            input.translations().forEach((locale, text) -> localization.save(e.id, locale, text));
        }
        storage.clearMedia(e.id);
        int position = 0;
        for (var item : input.media()) {
            var m = new ExerciseMedia();
            m.id = UUID.randomUUID();
            m.exerciseId = e.id;
            m.position = position++;
            m.path = item.path();
            m.caption = item.caption();
            var c = item.credit();
            m.sourceName = clean(c.sourceName());
            m.sourceUrl = clean(c.sourceUrl());
            m.author = clean(c.author());
            m.license = clean(c.license());
            m.licenseUrl = clean(c.licenseUrl());
            m.changes = clean(c.changes());
            storage.insert(m, Origin.SYSTEM);
        }
        catalogCache.evictAfterCommit(e.id);
        return systemDetail(e.id);
    }

    @Override
    public Detail systemStatus(UUID actor, UUID id, Status status) {
        users.lockExisting(actor);
        Exercise e = system(id, true);
        if (status == Status.ACTIVE) {
            var current = systemDetail(id);
            validatePublished(e, current.media().stream().map(m -> new MediaInput(m.path(), m.caption(), m.credit())).toList());
        }
        e.status = status;
        e.updatedAt = clock.instant();
        storage.save(e, false);
        catalogCache.evictAfterCommit(e.id);
        return systemDetail(id);
    }

    private void apply(Exercise e, Input input) {
        if (input.primaryMuscles().stream().anyMatch(input.secondaryMuscles()::contains)) {
            throw invalid();
        }
        e.name = clean(input.name());
        e.englishName = clean(input.englishName());
        if (e.name.isEmpty()) {
            throw invalid();
        }
        e.normalizedName = normalize(e.name);
        e.normalizedEnglishName = normalize(e.englishName);
        e.category = input.category();
        e.recordType = input.recordType();
        e.instructions = clean(input.instructions());
        e.tips = clean(input.tips());
        e.mistakes = clean(input.mistakes());
        e.updatedAt = clock.instant();
    }

    private void persist(Exercise e, Input input, boolean create) {
        storage.save(e, create);
        storage.clear(e.id, e.origin);
        var seen = new HashSet<String>();
        for (var value : input.aliases()) {
            String name = clean(value), normalized = normalize(name);
            if (normalized.isEmpty() || !seen.add(normalized)) {
                continue;
            }
            var a = new ExerciseAlias();
            a.id = UUID.randomUUID();
            a.exerciseId = e.id;
            a.name = name;
            a.normalizedName = normalized;
            storage.insert(a, e.origin);
        }
        for (var muscle : new LinkedHashSet<>(input.primaryMuscles())) {
            saveMuscle(e, muscle, true);
        }
        for (var muscle : new LinkedHashSet<>(input.secondaryMuscles())) {
            saveMuscle(e, muscle, false);
        }
        for (var device : new LinkedHashSet<>(input.equipment())) {
            var d = new ExerciseEquipment();
            d.id = UUID.randomUUID();
            d.exerciseId = e.id;
            d.equipment = device;
            storage.insert(d, e.origin);
        }
    }

    private void saveMuscle(Exercise e, Muscle muscle, boolean primary) {
        var m = new ExerciseMuscle();
        m.id = UUID.randomUUID();
        m.exerciseId = e.id;
        m.muscle = muscle;
        m.isPrimary = primary;
        storage.insert(m, e.origin);
    }

    private Exercise fresh(Origin origin, UUID owner) {
        var e = new Exercise();
        e.id = UUID.randomUUID();
        e.origin = origin;
        e.ownerId = owner;
        e.status = origin == Origin.SYSTEM ? Status.DRAFT : Status.ACTIVE;
        e.createdAt = clock.instant();
        copyCredit(e, null);
        return e;
    }

    private Exercise accessible(UUID user, UUID id, boolean lock) {
        var filter = Wrappers.lambdaQuery(Exercise.class).eq(Exercise::getId, id).and(w ->
            w.eq(Exercise::getOrigin, Origin.SYSTEM).eq(Exercise::getStatus, Status.ACTIVE).or(x -> x.eq(Exercise::getOwnerId, user)));
        if (lock) {
            storage.lock(id);
        }
        var e = exercises.selectOne(filter);
        if (e == null) {
            throw notFound();
        }
        return e;
    }

    private Exercise owned(UUID user, UUID id) {
        storage.lock(id);
        var e = exercises.selectOne(Wrappers.lambdaQuery(Exercise.class).eq(Exercise::getId, id)
            .eq(Exercise::getOwnerId, user).eq(Exercise::getOrigin, Origin.CUSTOM));
        if (e == null) {
            throw notFound();
        }
        return e;
    }

    private Exercise system(UUID id, boolean lock) {
        var filter = Wrappers.lambdaQuery(Exercise.class).eq(Exercise::getId, id).eq(Exercise::getOrigin, Origin.SYSTEM);
        if (lock) {
            storage.lock(id);
        }
        var e = exercises.selectOne(filter);
        if (e == null) {
            throw notFound();
        }
        return e;
    }

    private boolean isFavorite(UUID user, UUID exerciseId) {
        return user != null && favorites.selectCount(Wrappers.lambdaQuery(ExerciseFavorite.class)
            .eq(ExerciseFavorite::getUserId, user).eq(ExerciseFavorite::getExerciseId, exerciseId)) > 0;
    }

    private List<Detail> details(List<Exercise> items, UUID user) {
        return details(items, user, true);
    }

    private List<Detail> details(List<Exercise> items, UUID user, boolean localized) {
        if (items.isEmpty()) {
            return List.of();
        }
        var ids = items.stream().map(e -> e.id).toList();
        var cachedEntries = new HashMap<UUID, ExerciseCatalogCache.OfficialEntry>();
        var uncachedIds = new ArrayList<UUID>(items.size());
        for (var e : items) {
            if (e.origin == Origin.SYSTEM) {
                var cached = catalogCache.get(e.id);
                if (cached != null) {
                    cachedEntries.put(e.id, cached);
                    continue;
                }
            }
            uncachedIds.add(e.id);
        }
        Map<UUID, Map<String, Translation>> translations = Map.of();
        Map<UUID, ExerciseContentMapper.SourceRow> sources = Map.of();
        Map<UUID, List<ExerciseAlias>> a = Map.of();
        Map<UUID, List<ExerciseMuscle>> m = Map.of();
        Map<UUID, List<ExerciseEquipment>> d = Map.of();
        Map<UUID, List<ExerciseMedia>> images = Map.of();
        if (!uncachedIds.isEmpty()) {
            translations = localization.translations(uncachedIds);
            sources = localization.sources(uncachedIds);
            a = aliases.selectList(Wrappers.lambdaQuery(ExerciseAlias.class).in(ExerciseAlias::getExerciseId, uncachedIds).orderByAsc(ExerciseAlias::getNormalizedName))
                .stream().collect(Collectors.groupingBy(x -> x.exerciseId));
            m = muscles.selectList(Wrappers.lambdaQuery(ExerciseMuscle.class).in(ExerciseMuscle::getExerciseId, uncachedIds).orderByAsc(ExerciseMuscle::getMuscle))
                .stream().collect(Collectors.groupingBy(x -> x.exerciseId));
            d = equipment.selectList(Wrappers.lambdaQuery(ExerciseEquipment.class).in(ExerciseEquipment::getExerciseId, uncachedIds).orderByAsc(ExerciseEquipment::getEquipment))
                .stream().collect(Collectors.groupingBy(x -> x.exerciseId));
            images = media.selectList(Wrappers.lambdaQuery(ExerciseMedia.class).in(ExerciseMedia::getExerciseId, uncachedIds).orderByAsc(ExerciseMedia::getPosition))
                .stream().collect(Collectors.groupingBy(x -> x.exerciseId));
        }
        Set<UUID> starred = user == null ? Set.of() : favorites.selectList(Wrappers.lambdaQuery(ExerciseFavorite.class)
            .eq(ExerciseFavorite::getUserId, user).in(ExerciseFavorite::getExerciseId, ids)).stream().map(f -> f.exerciseId).collect(Collectors.toSet());
        var toCache = new LinkedHashMap<UUID, ExerciseCatalogCache.OfficialEntry>();
        var result = new ArrayList<Detail>(items.size());
        for (var e : items) {
            var entry = cachedEntries.get(e.id);
            if (entry == null) {
                var texts = e.origin == Origin.SYSTEM ? translations.getOrDefault(e.id, Map.of()) : Map.<String, Translation>of();
                var muscleRows = m.getOrDefault(e.id, List.of());
                entry = new ExerciseCatalogCache.OfficialEntry(
                    e,
                    a.getOrDefault(e.id, List.of()).stream().map(x -> x.name).toList(),
                    muscleRows.stream().filter(x -> x.isPrimary).map(x -> x.muscle).sorted(Comparator.comparing(Enum::name)).toList(),
                    muscleRows.stream().filter(x -> !x.isPrimary).map(x -> x.muscle).sorted(Comparator.comparing(Enum::name)).toList(),
                    d.getOrDefault(e.id, List.of()).stream().map(x -> x.equipment).sorted(Comparator.comparing(Enum::name)).toList(),
                    images.getOrDefault(e.id, List.of()).stream().map(x -> new Media(x.path, x.caption,
                        new Credit(x.sourceName, x.sourceUrl, x.author, x.license, x.licenseUrl, x.changes))).toList(),
                    texts,
                    sources.get(e.id),
                    clock.instant());
                if (e.origin == Origin.SYSTEM) {
                    toCache.put(e.id, entry);
                }
            }
            result.add(toDetail(entry, starred.contains(e.id), localized));
        }
        catalogCache.putAll(toCache);
        return List.copyOf(result);
    }

    private Detail toDetail(ExerciseCatalogCache.OfficialEntry entry, boolean favorite, boolean localized) {
        var e = entry.exercise();
        var texts = entry.translations();
        var text = localized && e.origin == Origin.SYSTEM ? localization.display(e, texts)
            : new Translation(e.name, e.instructions, e.tips, e.mistakes);
        var source = entry.source();
        return new Detail(e.id, text.name(), localized ? localization.englishName(e, texts) : e.englishName, e.origin, e.status,
            entry.aliases(), entry.primaryMuscles(), entry.secondaryMuscles(), entry.equipment(), e.category, e.recordType,
            text.instructions(), text.tips(), text.mistakes(), favorite, credit(e), entry.media(), e.updatedAt,
            source == null ? "ji" : source.source(), source == null ? null : source.sourceId(),
            source == null || source.difficulty() == null ? null : List.of("BEGINNER", "INTERMEDIATE", "EXPERT").get(source.difficulty()),
            texts, source == null ? null : new Credit(source.source(), "https://github.com/yuhonas/free-exercise-db/tree/" + source.revision(),
            "free-exercise-db contributors / wrkout", "Unlicense", "https://unlicense.org/", "Imported text; normalized classifications; see separate media credits"),
            e.copiedFromId == null ? null : new Provenance(e.copiedFromId, e.officialSourceId, e.copiedFromName));
    }

    private void validatePublished(Exercise e, List<MediaInput> images) {
        boolean imported = localization.sources(List.of(e.id)).containsKey(e.id);
        if (e.englishName.isBlank() || (!imported && (e.instructions.isBlank() || e.tips.isBlank() || e.mistakes.isBlank()))
            || e.sourceName.isBlank() || e.author.isBlank() || e.license.isBlank() || !https(e.sourceUrl) || !https(e.licenseUrl)) {
            throw new ApiProblem(400, "EXERCISE_INCOMPLETE", "problem.exerciseIncomplete");
        }
        validateMedia(images);
    }
}
