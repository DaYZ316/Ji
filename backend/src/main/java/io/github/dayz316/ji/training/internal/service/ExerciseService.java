package io.github.dayz316.ji.training.internal.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.training.api.ExerciseAdministration;
import io.github.dayz316.ji.training.internal.entity.*;
import io.github.dayz316.ji.training.internal.mapper.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Clock;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.stream.Collectors;
import static io.github.dayz316.ji.training.api.ExerciseModels.*;

@Service
@Transactional
public class ExerciseService implements ExerciseAdministration {
    private static final Set<String> MEDIA_PATHS = mediaPaths();
    private final ExerciseMapper exercises;
    private final ExerciseAliasMapper aliases;
    private final ExerciseMuscleMapper muscles;
    private final ExerciseEquipmentMapper equipment;
    private final ExerciseMediaMapper media;
    private final ExerciseFavoriteMapper favorites;
    private final UserDirectory users;
    private final Clock clock;

    public ExerciseService(ExerciseMapper exercises, ExerciseAliasMapper aliases, ExerciseMuscleMapper muscles,
                           ExerciseEquipmentMapper equipment, ExerciseMediaMapper media,
                           ExerciseFavoriteMapper favorites, UserDirectory users, Clock clock) {
        this.exercises = exercises; this.aliases = aliases; this.muscles = muscles; this.equipment = equipment;
        this.media = media; this.favorites = favorites; this.users = users; this.clock = clock;
    }

    @Transactional(readOnly = true)
    public Page list(UUID user, String query, View view, boolean archived, Muscle muscle,
                     Equipment device, Category category, RecordType type, int page, int size) {
        var filter = Wrappers.lambdaQuery(Exercise.class);
        if (view == View.MINE) filter.eq(Exercise::getOwnerId, user).eq(Exercise::getStatus, archived ? Status.ARCHIVED : Status.ACTIVE);
        else filter.and(w -> w.eq(Exercise::getOrigin, Origin.SYSTEM).eq(Exercise::getStatus, Status.ACTIVE)
            .or(x -> x.eq(Exercise::getOwnerId, user).eq(Exercise::getStatus, Status.ACTIVE)));
        if (view == View.FAVORITES) {
            var ids = favorites.selectList(Wrappers.lambdaQuery(ExerciseFavorite.class).eq(ExerciseFavorite::getUserId, user))
                .stream().map(f -> f.exerciseId).toList();
            if (ids.isEmpty()) { validatePage(query, page, size); return new Page(List.of(), page, size, 0, 0); }
            filter.in(Exercise::getId, ids);
        }
        return search(user, filter, query, muscle, device, category, type, page, size);
    }

    @Override @Transactional(readOnly = true)
    public Page listSystem(String query, Status status, int page, int size) {
        return search(null, Wrappers.lambdaQuery(Exercise.class).eq(Exercise::getOrigin, Origin.SYSTEM)
            .eq(status != null, Exercise::getStatus, status), query, null, null, null, null, page, size);
    }

    private Page search(UUID user, LambdaQueryWrapper<Exercise> filter, String query, Muscle muscle,
                        Equipment device, Category category, RecordType type, int page, int size) {
        validatePage(query, page, size);
        if (muscle != null) {
            var ids = muscles.selectList(Wrappers.lambdaQuery(ExerciseMuscle.class)
                .eq(ExerciseMuscle::getMuscle, muscle).eq(ExerciseMuscle::getIsPrimary, true)).stream().map(m -> m.exerciseId).toList();
            if (ids.isEmpty()) return new Page(List.of(), page, size, 0, 0);
            filter.in(Exercise::getId, ids);
        }
        if (device != null) {
            var ids = equipment.selectList(Wrappers.lambdaQuery(ExerciseEquipment.class).eq(ExerciseEquipment::getEquipment, device))
                .stream().map(e -> e.exerciseId).toList();
            if (ids.isEmpty()) return new Page(List.of(), page, size, 0, 0);
            filter.in(Exercise::getId, ids);
        }
        String normalized = normalize(query), escaped = escapeLike(normalized);
        if (!normalized.isEmpty()) {
            var ids = aliases.selectList(Wrappers.lambdaQuery(ExerciseAlias.class).like(ExerciseAlias::getNormalizedName, escaped))
                .stream().map(a -> a.exerciseId).toList();
            filter.and(w -> {
                w.like(Exercise::getNormalizedName, escaped).or().like(Exercise::getNormalizedEnglishName, escaped);
                if (!ids.isEmpty()) w.or().in(Exercise::getId, ids);
            });
        }
        filter.eq(category != null, Exercise::getCategory, category).eq(type != null, Exercise::getRecordType, type);
        // The initial catalogue is small: rank filtered rows in Java without dialect-specific CASE SQL.
        // Relations and media are hydrated only for the requested page, in bounded batch queries.
        var found = exercises.selectList(filter);
        found.sort(Comparator.comparingInt((Exercise e) -> rank(e, normalized))
            .thenComparing(e -> e.normalizedName).thenComparing(e -> e.id));
        int start = (int) Math.min((long) page * size, found.size());
        var selected = found.subList(start, Math.min(start + size, found.size()));
        var details = details(selected, user);
        var items = details.stream().map(d -> new Summary(d.id(), d.name(), d.englishName(), d.origin(), d.status(),
            d.primaryMuscles(), d.equipment(), d.category(), d.recordType(), d.favorite(),
            d.media().isEmpty() ? null : d.media().getFirst().path())).toList();
        return new Page(items, page, size, found.size(), (found.size() + size - 1) / size);
    }

    @Transactional(readOnly = true)
    public Detail detail(UUID user, UUID id) { return details(List.of(accessible(user, id, false)), user).getFirst(); }

    @Override @Transactional(readOnly = true)
    public Detail systemDetail(UUID id) { return details(List.of(system(id, false)), null).getFirst(); }

    public Detail save(UUID user, UUID id, Input input) {
        users.lockExisting(user);
        Exercise e = id == null ? fresh(Origin.CUSTOM, user) : owned(user, id);
        apply(e, input);
        if (id == null && input.copiedFromId() != null) {
            Exercise source = accessible(user, input.copiedFromId(), true);
            copyCredit(e, credit(source));
            if (!e.sourceName.isBlank()) e.changes = e.changes + "；复制为个人动作并由用户编辑";
            persist(e, input, id == null);
            for (var original : media.selectList(Wrappers.lambdaQuery(ExerciseMedia.class).eq(ExerciseMedia::getExerciseId, source.id))) {
                original.id = UUID.randomUUID(); original.exerciseId = e.id; media.insert(original);
            }
        } else persist(e, input, id == null);
        return detail(user, e.id);
    }

    public Detail status(UUID user, UUID id, Status status) {
        if (status == Status.DRAFT) throw invalid();
        users.lockExisting(user);
        Exercise e = owned(user, id);
        e.status = status; e.updatedAt = clock.instant(); exercises.updateById(e);
        return detail(user, id);
    }

    public void favorite(UUID user, UUID id, boolean add) {
        users.lockExisting(user);
        Exercise e = accessible(user, id, true);
        if (add && e.status != Status.ACTIVE) throw notFound();
        var filter = Wrappers.lambdaQuery(ExerciseFavorite.class).eq(ExerciseFavorite::getUserId, user).eq(ExerciseFavorite::getExerciseId, id);
        if (!add) favorites.delete(filter);
        else if (favorites.selectCount(filter) == 0) {
            var favorite = new ExerciseFavorite(); favorite.id = UUID.randomUUID(); favorite.userId = user;
            favorite.exerciseId = id; favorite.createdAt = clock.instant(); favorites.insert(favorite);
        }
    }

    @Override
    public Detail saveSystem(UUID actor, UUID id, AdminInput input) {
        users.lockExisting(actor);
        Exercise e = id == null ? fresh(Origin.SYSTEM, null) : system(id, true);
        apply(e, input.exercise()); copyCredit(e, input.credit());
        validateMedia(input.media());
        if (e.status == Status.ACTIVE) validatePublished(e, input.media());
        persist(e, input.exercise(), id == null);
        media.delete(Wrappers.lambdaQuery(ExerciseMedia.class).eq(ExerciseMedia::getExerciseId, e.id));
        int position = 0;
        for (var item : input.media()) {
            var m = new ExerciseMedia(); m.id = UUID.randomUUID(); m.exerciseId = e.id; m.position = position++;
            m.path = item.path(); m.caption = item.caption();
            var c = item.credit(); m.sourceName = clean(c.sourceName()); m.sourceUrl = clean(c.sourceUrl());
            m.author = clean(c.author()); m.license = clean(c.license()); m.licenseUrl = clean(c.licenseUrl()); m.changes = clean(c.changes());
            media.insert(m);
        }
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
        e.status = status; e.updatedAt = clock.instant(); exercises.updateById(e);
        return systemDetail(id);
    }

    private void apply(Exercise e, Input input) {
        if (input.primaryMuscles().stream().anyMatch(input.secondaryMuscles()::contains)) throw invalid();
        e.name = clean(input.name()); e.englishName = clean(input.englishName());
        if (e.name.isEmpty()) throw invalid();
        e.normalizedName = normalize(e.name); e.normalizedEnglishName = normalize(e.englishName);
        e.category = input.category(); e.recordType = input.recordType(); e.instructions = clean(input.instructions());
        e.tips = clean(input.tips()); e.mistakes = clean(input.mistakes()); e.updatedAt = clock.instant();
    }

    private void persist(Exercise e, Input input, boolean create) {
        if (create) exercises.insert(e); else exercises.updateById(e);
        aliases.delete(Wrappers.lambdaQuery(ExerciseAlias.class).eq(ExerciseAlias::getExerciseId, e.id));
        muscles.delete(Wrappers.lambdaQuery(ExerciseMuscle.class).eq(ExerciseMuscle::getExerciseId, e.id));
        equipment.delete(Wrappers.lambdaQuery(ExerciseEquipment.class).eq(ExerciseEquipment::getExerciseId, e.id));
        var seen = new HashSet<String>();
        for (var value : input.aliases()) {
            String name = clean(value), normalized = normalize(name);
            if (normalized.isEmpty() || !seen.add(normalized)) continue;
            var a = new ExerciseAlias(); a.id = UUID.randomUUID(); a.exerciseId = e.id; a.name = name; a.normalizedName = normalized; aliases.insert(a);
        }
        for (var muscle : new LinkedHashSet<>(input.primaryMuscles())) saveMuscle(e.id, muscle, true);
        for (var muscle : new LinkedHashSet<>(input.secondaryMuscles())) saveMuscle(e.id, muscle, false);
        for (var device : new LinkedHashSet<>(input.equipment())) {
            var d = new ExerciseEquipment(); d.id = UUID.randomUUID(); d.exerciseId = e.id; d.equipment = device; equipment.insert(d);
        }
    }

    private void saveMuscle(UUID id, Muscle muscle, boolean primary) {
        var m = new ExerciseMuscle(); m.id = UUID.randomUUID(); m.exerciseId = id; m.muscle = muscle; m.isPrimary = primary; muscles.insert(m);
    }

    private Exercise fresh(Origin origin, UUID owner) {
        var e = new Exercise(); e.id = UUID.randomUUID(); e.origin = origin; e.ownerId = owner;
        e.status = origin == Origin.SYSTEM ? Status.DRAFT : Status.ACTIVE;
        e.createdAt = clock.instant(); copyCredit(e, null); return e;
    }

    private Exercise accessible(UUID user, UUID id, boolean lock) {
        var filter = Wrappers.lambdaQuery(Exercise.class).eq(Exercise::getId, id).and(w ->
            w.eq(Exercise::getOrigin, Origin.SYSTEM).eq(Exercise::getStatus, Status.ACTIVE).or(x -> x.eq(Exercise::getOwnerId, user)));
        if (lock) filter.last("FOR UPDATE");
        var e = exercises.selectOne(filter);
        if (e == null) throw notFound();
        return e;
    }

    private Exercise owned(UUID user, UUID id) {
        var e = exercises.selectOne(Wrappers.lambdaQuery(Exercise.class).eq(Exercise::getId, id)
            .eq(Exercise::getOwnerId, user).eq(Exercise::getOrigin, Origin.CUSTOM).last("FOR UPDATE"));
        if (e == null) throw notFound();
        return e;
    }

    private Exercise system(UUID id, boolean lock) {
        var filter = Wrappers.lambdaQuery(Exercise.class).eq(Exercise::getId, id).eq(Exercise::getOrigin, Origin.SYSTEM);
        if (lock) filter.last("FOR UPDATE");
        var e = exercises.selectOne(filter);
        if (e == null) throw notFound();
        return e;
    }

    private List<Detail> details(List<Exercise> items, UUID user) {
        if (items.isEmpty()) return List.of();
        var ids = items.stream().map(e -> e.id).toList();
        var a = aliases.selectList(Wrappers.lambdaQuery(ExerciseAlias.class).in(ExerciseAlias::getExerciseId, ids).orderByAsc(ExerciseAlias::getNormalizedName))
            .stream().collect(Collectors.groupingBy(x -> x.exerciseId));
        var m = muscles.selectList(Wrappers.lambdaQuery(ExerciseMuscle.class).in(ExerciseMuscle::getExerciseId, ids).orderByAsc(ExerciseMuscle::getMuscle))
            .stream().collect(Collectors.groupingBy(x -> x.exerciseId));
        var d = equipment.selectList(Wrappers.lambdaQuery(ExerciseEquipment.class).in(ExerciseEquipment::getExerciseId, ids).orderByAsc(ExerciseEquipment::getEquipment))
            .stream().collect(Collectors.groupingBy(x -> x.exerciseId));
        var images = media.selectList(Wrappers.lambdaQuery(ExerciseMedia.class).in(ExerciseMedia::getExerciseId, ids).orderByAsc(ExerciseMedia::getPosition))
            .stream().collect(Collectors.groupingBy(x -> x.exerciseId));
        Set<UUID> starred = user == null ? Set.of() : favorites.selectList(Wrappers.lambdaQuery(ExerciseFavorite.class)
            .eq(ExerciseFavorite::getUserId, user).in(ExerciseFavorite::getExerciseId, ids)).stream().map(f -> f.exerciseId).collect(Collectors.toSet());
        return items.stream().map(e -> new Detail(e.id, e.name, e.englishName, e.origin, e.status,
            a.getOrDefault(e.id, List.of()).stream().map(x -> x.name).toList(),
            m.getOrDefault(e.id, List.of()).stream().filter(x -> x.isPrimary).map(x -> x.muscle).sorted(Comparator.comparing(Enum::name)).toList(),
            m.getOrDefault(e.id, List.of()).stream().filter(x -> !x.isPrimary).map(x -> x.muscle).sorted(Comparator.comparing(Enum::name)).toList(),
            d.getOrDefault(e.id, List.of()).stream().map(x -> x.equipment).sorted(Comparator.comparing(Enum::name)).toList(), e.category, e.recordType,
            e.instructions, e.tips, e.mistakes, starred.contains(e.id), credit(e),
            images.getOrDefault(e.id, List.of()).stream().map(x -> new Media(x.path, x.caption,
                new Credit(x.sourceName, x.sourceUrl, x.author, x.license, x.licenseUrl, x.changes))).toList(), e.updatedAt)).toList();
    }

    private static Credit credit(Exercise e) { return new Credit(e.sourceName, e.sourceUrl, e.author, e.license, e.licenseUrl, e.changes); }
    private static void copyCredit(Exercise e, Credit c) {
        e.sourceName = c == null ? "" : clean(c.sourceName()); e.sourceUrl = c == null ? "" : clean(c.sourceUrl());
        e.author = c == null ? "" : clean(c.author()); e.license = c == null ? "" : clean(c.license());
        e.licenseUrl = c == null ? "" : clean(c.licenseUrl()); e.changes = c == null ? "" : clean(c.changes());
    }
    private static void validatePublished(Exercise e, List<MediaInput> images) {
        if (e.englishName.isBlank() || e.instructions.isBlank() || e.tips.isBlank() || e.mistakes.isBlank()
            || e.sourceName.isBlank() || e.author.isBlank() || e.license.isBlank() || !https(e.sourceUrl) || !https(e.licenseUrl))
            throw new ApiProblem(400, "EXERCISE_INCOMPLETE", "problem.exerciseIncomplete");
        validateMedia(images);
    }
    private static void validateMedia(List<MediaInput> images) {
        for (var m : images) {
            var c = m.credit();
            if (!m.path().matches("/exercise-media/[a-zA-Z0-9/_-]+\\.webp") || !MEDIA_PATHS.contains(m.path()) || c == null || clean(c.sourceName()).isBlank()
                || clean(c.author()).isBlank() || clean(c.license()).isBlank() || !https(c.sourceUrl()) || !https(c.licenseUrl())) throw invalid();
        }
    }
    private static Set<String> mediaPaths() {
        var resource = ExerciseService.class.getResourceAsStream("/exercises/media-paths.txt");
        if (resource == null) throw new IllegalStateException("Missing exercise media manifest");
        try (var reader = new BufferedReader(new InputStreamReader(resource, StandardCharsets.UTF_8))) {
            return reader.lines().filter(line -> !line.isBlank()).collect(Collectors.toUnmodifiableSet());
        } catch (IOException ex) { throw new IllegalStateException("Unable to read exercise media manifest", ex); }
    }
    private static boolean https(String value) {
        try { var uri = java.net.URI.create(clean(value)); return "https".equals(uri.getScheme()) && uri.getHost() != null && uri.getUserInfo() == null; }
        catch (IllegalArgumentException ex) { return false; }
    }
    private static int rank(Exercise e, String query) {
        if (query.isEmpty() || e.normalizedName.equals(query) || e.normalizedEnglishName.equals(query)) return 0;
        return e.normalizedName.contains(query) || e.normalizedEnglishName.contains(query) ? 1 : 2;
    }
    private static void validatePage(String query, int page, int size) {
        if (query == null || query.length() > 128 || page < 0 || size < 1 || size > 100 || (long) page * size > Integer.MAX_VALUE)
            throw new ApiProblem(400, "INVALID_PAGINATION", "problem.invalidPagination");
    }
    private static String clean(String value) { return value == null ? "" : value.strip(); }
    private static String normalize(String value) { return clean(value).toLowerCase(Locale.ROOT); }
    private static String escapeLike(String value) { return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_"); }
    private static ApiProblem notFound() { return new ApiProblem(404, "EXERCISE_NOT_FOUND", "problem.exerciseNotFound"); }
    private static ApiProblem invalid() { return new ApiProblem(400, "EXERCISE_INVALID", "problem.exerciseInvalid"); }
}
