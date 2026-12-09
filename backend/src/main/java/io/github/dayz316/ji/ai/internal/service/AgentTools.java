package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.identity.api.TrainingProfileQueries;
import io.github.dayz316.ji.identity.api.TrainingProfileUpdates;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.training.api.ExerciseCatalog;
import io.github.dayz316.ji.training.api.TrainingAdjustments;
import io.github.dayz316.ji.training.api.TrainingAgentAccess;
import io.github.dayz316.ji.training.api.TrainingPlanning;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

import java.lang.reflect.ParameterizedType;
import java.lang.reflect.Type;
import java.time.Instant;
import java.util.*;

import static io.github.dayz316.ji.ai.internal.service.AgentModels.Context;
import static io.github.dayz316.ji.ai.internal.service.AiService.problem;
import static io.github.dayz316.ji.training.api.ExerciseModels.*;
import static io.github.dayz316.ji.training.api.TrainingModels.*;

/**
 * Explicit business tools. Authentication, operation IDs and timestamps never come from the model.
 */
@Component
public class AgentTools {
    private final Map<String, Definition> registry = new LinkedHashMap<>();
    private final ExerciseCatalog exercises;
    private final TrainingAgentAccess training;
    private final TrainingPlanning planning;
    private final TrainingAdjustments adjustments;
    private final TrainingProfileQueries profiles;
    private final TrainingProfileUpdates profileUpdates;
    private final AiMemoryService memories;
    private final jakarta.validation.Validator validator;
    private final JsonMapper json;
    private final ResearchService research;

    public AgentTools(ExerciseCatalog exercises, TrainingAgentAccess training, TrainingPlanning planning, TrainingAdjustments adjustments,
                      TrainingProfileQueries profiles, TrainingProfileUpdates profileUpdates, AiMemoryService memories, jakarta.validation.Validator validator, JsonMapper json) {
        this(exercises, training, planning, adjustments, profiles, profileUpdates, memories, validator, json, null);
    }

    @org.springframework.beans.factory.annotation.Autowired
    public AgentTools(ExerciseCatalog exercises, TrainingAgentAccess training, TrainingPlanning planning, TrainingAdjustments adjustments,
                      TrainingProfileQueries profiles, TrainingProfileUpdates profileUpdates, AiMemoryService memories, jakarta.validation.Validator validator, JsonMapper json, ResearchService research) {
        this.exercises = exercises;
        this.training = training;
        this.planning = planning;
        this.adjustments = adjustments;
        this.profiles = profiles;
        this.profileUpdates = profileUpdates;
        this.memories = memories;
        this.validator = validator;
        this.json = json;
        this.research = research;
        add("research_search", "按抽象训练主题搜索公开资料；不接受用户身份、聊天或训练流水", false, ResearchModels.Search.class);
        add("research_read", "读取本会话 research_search 返回的来源编号；每轮最多6篇", false, ResearchModels.Read.class);
        add("research_advice", "提交带依据的建议；引用已读来源编号、快照哈希与原文短摘录", false, ResearchModels.Advice.class);
        add("profile_get", "查询本人身体与长期训练资料", false, Empty.class);
        add("profile_update", "修改或清空本人一个训练资料字段", true, ProfileChange.class);
        add("exercise_search", "分页搜索当前可见的官方或本人动作；view 可选 ALL/OFFICIAL/MINE/FAVORITES", false, Search.class);
        add("exercise_get", "读取动作详情、稳定 ID、记录类型与教学", false, Id.class);
        add("exercise_source", "读取个人动作的复制来源", false, Id.class);
        add("exercise_create", "创建个人动作；复制时通过 copiedFromId 保留来源，id 必须为空", true, ExerciseWrite.class);
        add("exercise_update", "修改本人个人动作，官方动作只读；先获取详情保留未修改字段", true, ExerciseWrite.class);
        add("exercise_status", "修改本人个人动作的发布/归档状态", true, ExerciseStatus.class);
        add("exercise_favorite", "设置或取消本人动作收藏", true, Favorite.class);
        add("plan_list", "分页查询本人训练计划摘要", false, Page.class);
        add("plan_get", "分页读取本人计划详情与版本；page 默认0，size 默认10", false, DetailPage.class);
        add("plan_create", "创建单次训练计划；id 必须为空。动作 ID 和 recordType 须来自真实查询结果", true, PlanWrite.class);
        add("plan_update", "修改本人计划；先读取版本并保留未要求修改的部分", true, PlanWrite.class);
        add("plan_copy", "按指定版本复制本人计划", true, VersionedId.class);
        add("plan_delete", "按指定版本删除本人计划，既有训练记录保留", true, VersionedId.class);
        add("weekly_schedule_get", "查询本人当前周一至周日周课表、关联计划版本与本周完成进度", false, TimeZoneArg.class);
        add("weekly_plan_apply", "生成或更新一周训练计划并排入周一至周日周课表；多天同内容可共用 planKey 或复用 existingPlanId", true, WeeklyPlanWrite.class);
        add("weekly_schedule_update", "仅调整周一至周日周课表对已有计划或休息日的排期，不新建计划", true, WeeklyScheduleWrite.class);
        add("workout_current", "读取本人当前训练摘要和 ID；没有时返回空", false, Empty.class);
        add("workout_history", "分页查询本人训练历史摘要", false, Page.class);
        add("workout_reference", "读取本人近90天最多10次已完成训练的动作与实际值参考", false, Empty.class);
        add("workout_get", "按动作分页读取本人训练详情及组状态、实际值、计时；page 默认0，size 默认10", false, DetailPage.class);
        add("workout_start", "仅在用户明确要求立即开始训练时调用：从指定版本的本人计划开始训练；严禁在制定/修改计划或日常沟通后自主替用户开启训练", true, VersionedId.class);
        add("workout_command", "操作真实训练进度，复用训练页命令", true, WorkoutWrite.class);
        add("workout_adjust", "调整当前训练未开始部分的完整布局，已开始部分必须原样保留", true, Adjust.class);
        add("memory_list", "分页读取用户长期记忆", false, Page.class);
        add("memory_create", "保存用户希望长期记住的偏好；资料字段使用 profile_update", true, MemoryWrite.class);
        add("memory_update", "按版本修改用户记忆", true, MemoryWrite.class);
        add("memory_delete", "按版本删除本人记忆", true, VersionedId.class);
        add("navigate", "向前端输出一个站内页面跳转按钮，供用户点击打开；详情页须提供资源 ID，可用 label 指定按钮文字", false, Navigation.class);
    }

    private void add(String name, String description, boolean write, Class<?> input) {
        registry.put(name, new Definition(name, description, write, input));
    }

    public boolean write(String name) {
        return definition(name).write();
    }

    public boolean knownWrite(String name) {
        var d = registry.get(name);
        return d != null && d.write();
    }

    Map<UUID, String> localizedOfficialExerciseNames(Collection<UUID> ids) {
        return exercises == null || ids == null || ids.isEmpty() ? Map.of() : exercises.localizedOfficialNames(ids);
    }

    public List<Object> definitions() {
        return registry.values().stream().map(d -> (Object) Map.of("type", "function", "function", Map.of("name", d.name(), "description", d.description(), "parameters", schema(d.input())))).toList();
    }

    private Definition definition(String name) {
        var d = registry.get(name);
        if (d == null) {
            throw problem(400, "AI_TOOL_UNKNOWN");
        }
        return d;
    }

    public Object decode(String name, String arguments) {
        try {
            var builder = json.rebuild()
                .enable(tools.jackson.databind.DeserializationFeature.FAIL_ON_TRAILING_TOKENS)
                .disable(tools.jackson.databind.DeserializationFeature.ACCEPT_FLOAT_AS_INT);
            if ("research_search".equals(name) || "navigate".equals(name)) {
                builder.enable(tools.jackson.databind.DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES);
            } else {
                builder.disable(tools.jackson.databind.DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES);
            }
            var mapper = builder.build();
            var value = mapper.readValue(arguments, definition(name).input());
            if (value == null) {
                throw new InvalidArguments(List.of("arguments: 必须是工具定义要求的对象"));
            }
            var errors = validator.validate(value).stream().map(v -> v.getPropertyPath() + ": " + v.getMessage()).sorted().limit(10).toList();
            if (!errors.isEmpty()) {
                throw new InvalidArguments(errors);
            }
            return value;
        } catch (ApiProblem ex) {
            throw ex;
        } catch (tools.jackson.databind.DatabindException ex) {
            var path = ex.getPath().stream().map(r -> r.getPropertyName() != null ? r.getPropertyName() : "[" + r.getIndex() + "]").collect(java.util.stream.Collectors.joining("."));
            throw new InvalidArguments(List.of((path.isEmpty() ? "arguments" : path) + ": 字段名称、类型或枚举不符合工具定义，请按 parameters 修正"));
        } catch (RuntimeException ex) {
            throw new InvalidArguments(List.of("arguments: JSON 格式不符合工具定义，请按 parameters 修正"));
        }
    }

    public Object read(Context ctx, String name, Object a) {
        return switch (name) {
            case "research_search" -> research.search(ctx, (ResearchModels.Search) a);
            case "research_read" -> research.read(ctx, (ResearchModels.Read) a);
            case "research_advice" -> Map.of("claims", research.validate(ctx, ((ResearchModels.Advice) a).claims()));
            case "profile_get" ->
                Map.of("profile", profiles.trainingProfile(ctx.user()), "profileConditions", PlanningRules.profileFacts(profiles.trainingProfile(ctx.user())));
            case "exercise_search" -> {
                var p = (Search) a;
                yield exercises.list(ctx.user(), p.query() == null ? "" : p.query(), p.view() == null ? View.ALL : p.view(), p.archived(), p.muscle(), p.equipment(), p.category(), p.recordType(), p.page(), p.size());
            }
            case "exercise_get" -> exercises.detail(ctx.user(), ((Id) a).id());
            case "exercise_source" -> exercises.copySource(ctx.user(), ((Id) a).id());
            case "plan_list" -> slice(training.plans(ctx.user()), (Page) a);
            case "plan_get" -> {
                var p = (DetailPage) a;
                var plan = training.plan(ctx.user(), p.id());
                var page = detailPage(p);
                yield Map.of("plan", new CompactPlan(plan.id(), plan.name(), plan.notes(), plan.version(), plan.updatedAt(), compactPlanItems(part(plan.exercises(), page))), "pagination", pagination(plan.exercises().size(), page));
            }
            case "weekly_schedule_get" -> {
                var tz = ((TimeZoneArg) a).timeZone();
                yield training.weeklySchedule(ctx.user(), tz == null || tz.isBlank() ? "UTC" : tz);
            }
            case "workout_current" -> {
                var w = training.current(ctx.user());
                yield w == null ? null : Map.of("id", w.id(), "name", w.name(), "status", w.status(), "version", w.version(), "exerciseCount", w.exercises().size());
            }
            case "workout_get" -> {
                var p = (DetailPage) a;
                var w = training.session(ctx.user(), p.id());
                var page = detailPage(p);
                var items = part(w.exercises(), page);
                var setIds = items.stream().flatMap(e -> e.sets().stream()).map(SetView::id).collect(java.util.stream.Collectors.toSet());
                var view = new CompactSession(w.id(), w.planId(), w.name(), w.notes(), w.status(), w.version(), w.startedAt(), w.endedAt(), w.serverNow(), compactWorkoutItems(items), w.rests().stream().filter(r -> setIds.contains(r.afterSetId())).toList(), w.pauses());
                yield Map.of("workout", view, "pagination", pagination(w.exercises().size(), page));
            }
            case "workout_history" -> {
                var p = (Page) a;
                yield training.history(ctx.user(), p.page(), p.size());
            }
            case "workout_reference" -> planning.planningHistory(ctx.user());
            case "memory_list" -> slice(memories.list(ctx.user()), (Page) a);
            case "navigate" -> navigation(ctx, (Navigation) a);
            default -> throw problem(400, "AI_TOOL_UNKNOWN");
        };
    }

    public Object execute(Context ctx, String name, Object a, UUID operation, Instant at) {
        return switch (name) {
            case "profile_update" -> {
                var p = (ProfileChange) a;
                var preview = json.valueToTree(profileUpdates.previewAgentChange(ctx.user(), p.field().name(), p.value()));
                var expected = json.convertValue(preview.path("before"), Object.class);
                profileUpdates.applyAgentChange(ctx.user(), p.field().name(), p.value(), expected);
                yield profiles.trainingProfile(ctx.user());
            }
            case "exercise_create", "exercise_update" -> {
                var p = (ExerciseWrite) a;
                if ("exercise_create".equals(name) != (p.id() == null)) {
                    throw problem(400, "AI_TOOL_ARGUMENTS_INVALID");
                }
                if (p.id() != null && exercises.detail(ctx.user(), p.id()).origin() != Origin.CUSTOM) {
                    throw problem(403, "AI_TOOL_FORBIDDEN");
                }
                yield exercises.save(ctx.user(), p.id(), p.exercise());
            }
            case "exercise_status" -> {
                var p = (ExerciseStatus) a;
                if (exercises.detail(ctx.user(), p.id()).origin() != Origin.CUSTOM) {
                    throw problem(403, "AI_TOOL_FORBIDDEN");
                }
                if (p.status() == Status.DRAFT) {
                    throw problem(400, "AI_TOOL_ARGUMENTS_INVALID");
                }
                yield exercises.status(ctx.user(), p.id(), p.status());
            }
            case "exercise_favorite" -> {
                var p = (Favorite) a;
                exercises.detail(ctx.user(), p.id());
                exercises.favorite(ctx.user(), p.id(), p.favorite());
                yield Map.of("id", p.id(), "favorite", p.favorite());
            }
            case "plan_create", "plan_update" -> {
                var p = (PlanWrite) a;
                if ("plan_create".equals(name) != (p.id() == null)) {
                    throw problem(400, "AI_TOOL_ARGUMENTS_INVALID");
                }
                var before = p.id() == null ? null : training.plan(ctx.user(), p.id());
                if (p.id() == null && training.plans(ctx.user()).size() >= 10) {
                    throw problem(400, "AI_PLAN_LIMIT");
                }
                if (before != null && before.version() != p.version()) {
                    throw problem(409, "AI_PLANNING_CONFLICT");
                }
                validateExercises(ctx.user(), p.draft().exercises());
                var input = new PlanInput(operation, at, p.version(), p.draft().name(), p.draft().notes(), p.draft().exercises());
                yield compactPlan(p.id() == null ? planning.createPlan(ctx.user(), input) : training.savePlan(ctx.user(), p.id(), input));
            }
            case "weekly_plan_apply" -> {
                var draft = prepareWeeklyPlan(ctx, (WeeklyPlanWrite) a);
                yield planning.applyWeeklyPlan(ctx.user(), new WeeklyPlanApplyInput(operation, at, draft));
            }
            case "weekly_schedule_update" -> {
                var p = (WeeklyScheduleWrite) a;
                validateWeeklyScheduleUpdate(ctx.user(), p);
                yield training.saveWeeklySchedule(ctx.user(), new WeeklyScheduleInput(operation, at, p.version(), p.name(), p.notes(), p.days()));
            }
            case "plan_copy" -> {
                var p = (VersionedId) a;
                var before = training.plan(ctx.user(), p.id());
                if (before.version() != p.version() || training.plans(ctx.user()).size() >= 10) {
                    throw problem(409, "AI_PLANNING_CONFLICT");
                }
                yield compactPlan(training.copyPlan(ctx.user(), p.id(), new Mutation(operation, at, p.version())));
            }
            case "plan_delete" -> {
                var p = (VersionedId) a;
                var before = training.plan(ctx.user(), p.id());
                if (before.version() != p.version()) {
                    throw problem(409, "AI_PLANNING_CONFLICT");
                }
                training.deletePlan(ctx.user(), p.id(), new Mutation(operation, at, p.version()));
                yield Map.of("deleted", p.id());
            }
            case "workout_start" -> {
                var p = (VersionedId) a;
                var before = training.plan(ctx.user(), p.id());
                if (before.version() != p.version() || training.current(ctx.user()) != null || before.exercises().isEmpty()) {
                    throw problem(409, "AI_PLANNING_CONFLICT");
                }
                yield compactSession(training.start(ctx.user(), new StartInput(operation, at, p.id(), p.version())));
            }
            case "workout_command" -> {
                var p = (WorkoutWrite) a;
                yield compactSession(training.command(ctx.user(), p.id(), command(p, operation, at)));
            }
            case "workout_adjust" -> {
                var p = (Adjust) a;
                validateAdjustmentExercises(ctx.user(), p.adjustment());
                yield compactSession(adjustments.applyAdjustment(ctx.user(), p.id(), operation, at, p.adjustment()));
            }
            case "memory_create" -> {
                var p = (MemoryWrite) a;
                if (p.id() != null) {
                    throw problem(400, "AI_TOOL_ARGUMENTS_INVALID");
                }
                if (memories.list(ctx.user()).size() >= 100) {
                    throw problem(400, "AI_MEMORY_LIMIT");
                }
                memories.accept(ctx.user(), ctx.task(), new TaskModels.MemoryOffer(operation.toString(), "preference", p.content(), p.content(), null));
                yield Map.of("saved", true);
            }
            case "memory_update" -> {
                var p = (MemoryWrite) a;
                if (p.id() == null) {
                    throw problem(400, "AI_TOOL_ARGUMENTS_INVALID");
                }
                memory(ctx.user(), p.id(), p.version());
                yield memories.update(ctx.user(), p.id(), new TaskModels.MemoryUpdate(operation, p.version(), p.content()));
            }
            case "memory_delete" -> {
                var p = (VersionedId) a;
                memory(ctx.user(), p.id(), p.version());
                memories.delete(ctx.user(), p.id(), new PlanningModels.Mutation(operation, p.version()));
                yield Map.of("deleted", p.id());
            }
            default -> throw problem(400, "AI_TOOL_UNKNOWN");
        };
    }

    private Object slice(List<?> list, Page page) {
        var result = new LinkedHashMap<String, Object>();
        result.put("items", part(list, page));
        result.putAll(pagination(list.size(), page));
        return result;
    }

    private Page detailPage(DetailPage page) {
        return new Page(page.page() == null ? 0 : page.page(), page.size() == null ? 10 : page.size());
    }

    private <T> List<T> part(List<T> list, Page page) {
        int from = (int) Math.min(list.size(), (long) page.page() * page.size());
        return list.subList(from, Math.min(list.size(), from + page.size()));
    }

    private Map<String, Object> pagination(int size, Page page) {
        return Map.of("page", page.page(), "size", page.size(), "totalElements", size, "totalPages", (size + page.size() - 1) / page.size());
    }

    private Map<String, Object> navigation(Context ctx, Navigation a) {
        String resourceTitle = null;
        String destination = switch (a.page()) {
            case HOME -> "/home";
            case PROFILE -> "/profile";
            case ACCOUNT -> "/account";
            case AI_SETTINGS -> "/account#ai";
            case EXERCISES -> "/exercises";
            case PLANS, TRAINING -> "/training";
            case WEEKLY_SCHEDULE -> "/training#schedule";
            case HISTORY -> "/training/history";
            case MEMORIES -> "/ai/memories";
            case EXERCISE -> {
                var detail = exercises.detail(ctx.user(), requiredId(a.id()));
                resourceTitle = detail.name();
                yield "/exercises/" + a.id();
            }
            case PLAN -> {
                var plan = training.plan(ctx.user(), requiredId(a.id()));
                resourceTitle = plan.name();
                yield "/training/plans/" + a.id() + "/read";
            }
            case WORKOUT -> {
                var session = training.session(ctx.user(), requiredId(a.id()));
                resourceTitle = session.name();
                yield "/training/workouts/" + a.id();
            }
        };
        String label = a.label() != null && !a.label().isBlank() ? a.label().strip() : defaultNavigationLabel(ctx.english(), a.page(), resourceTitle);
        var result = new LinkedHashMap<String, Object>();
        result.put("destination", destination);
        result.put("target", a.page().name());
        result.put("label", label);
        if (a.id() != null) {
            result.put("resourceId", a.id().toString());
        }
        return result;
    }

    private static String defaultNavigationLabel(boolean english, Destination page, String resourceTitle) {
        if (resourceTitle != null && !resourceTitle.isBlank()) {
            return resourceTitle;
        }
        if (english) {
            return switch (page) {
                case HOME -> "Open Home";
                case PROFILE -> "Open Profile";
                case ACCOUNT -> "Open Account";
                case AI_SETTINGS -> "AI Settings";
                case EXERCISES -> "Browse Exercises";
                case EXERCISE -> "View Exercise";
                case PLANS, TRAINING -> "Training Plans";
                case PLAN -> "View Training Plan";
                case WEEKLY_SCHEDULE -> "Weekly Schedule";
                case HISTORY -> "Training History";
                case WORKOUT -> "Open Workout";
                case MEMORIES -> "Manage Memories";
            };
        }
        return switch (page) {
            case HOME -> "回到首页";
            case PROFILE -> "查看个人资料";
            case ACCOUNT -> "前往账号设置";
            case AI_SETTINGS -> "前往 AI 设置";
            case EXERCISES -> "查看动作库";
            case EXERCISE -> "查看动作详情";
            case PLANS, TRAINING -> "查看训练页";
            case PLAN -> "查看训练计划";
            case WEEKLY_SCHEDULE -> "查看本周课表";
            case HISTORY -> "查看训练历史";
            case WORKOUT -> "前往当前训练";
            case MEMORIES -> "管理小迹记忆";
        };
    }

    private UUID requiredId(UUID id) {
        if (id == null) {
            throw problem(400, "AI_TOOL_ARGUMENTS_INVALID");
        }
        return id;
    }

    private TaskModels.Memory memory(UUID user, UUID id, long version) {
        return memories.list(user).stream().filter(m -> m.id().equals(id) && m.version() == version).findFirst().orElseThrow(() -> problem(409, "AI_PLANNING_CONFLICT"));
    }

    private Command command(WorkoutWrite p, UUID operation, Instant at) {
        return new Command(operation, at, p.version(), p.action(), p.setId(), p.exerciseId(), p.values(), p.exercise(), p.target(), p.notes());
    }

    private void validateExercises(UUID user, List<PlanItemInput> items) {
        for (var item : items) {
            var exercise = exercises.detail(user, item.exerciseId());
            if (exercise.status() != Status.ACTIVE || exercise.recordType() != item.recordType()) {
                throw problem(400, "AI_TOOL_ARGUMENTS_INVALID");
            }
        }
    }

    private void validateAdjustmentExercises(UUID user, TrainingAdjustments.Adjustment adjustment) {
        for (var item : adjustment.exercises()) {
            var exercise = exercises.detail(user, item.exerciseId());
            if (exercise.status() != Status.ACTIVE || exercise.recordType() != item.recordType()) {
                throw problem(400, "AI_TOOL_ARGUMENTS_INVALID");
            }
        }
    }

    private WeeklyPlanDraft prepareWeeklyPlan(Context ctx, WeeklyPlanWrite p) {
        var currentSchedule = training.weeklySchedule(ctx.user(), "UTC");
        if (currentSchedule.version() != p.scheduleVersion()) {
            throw problem(409, "AI_PLANNING_CONFLICT");
        }
        if (training.plans(ctx.user()).size() + p.newPlans().size() > 10) {
            throw problem(400, "AI_PLAN_LIMIT");
        }
        var definedKeys = new HashSet<String>();
        for (var np : p.newPlans()) {
            if (!definedKeys.add(np.key().strip())) {
                throw problem(400, "AI_TOOL_ARGUMENTS_INVALID");
            }
            validateExercises(ctx.user(), np.draft().exercises());
        }
        var seenDow = new boolean[8];
        var usedKeys = new HashSet<String>();
        int trainingDays = 0;
        for (var day : p.days()) {
            if (seenDow[day.dayOfWeek()]) {
                throw problem(400, "AI_TOOL_ARGUMENTS_INVALID");
            }
            seenDow[day.dayOfWeek()] = true;
            boolean hasKey = day.planKey() != null && !day.planKey().isBlank();
            boolean hasExisting = day.existingPlanId() != null;
            if (day.dayType() == ScheduleDayType.REST) {
                if (hasKey || hasExisting) {
                    throw problem(400, "AI_TOOL_ARGUMENTS_INVALID");
                }
                continue;
            }
            trainingDays++;
            if (hasKey == hasExisting) {
                throw problem(400, "AI_TOOL_ARGUMENTS_INVALID");
            }
            if (hasKey) {
                String key = day.planKey().strip();
                if (!definedKeys.contains(key)) {
                    throw problem(400, "AI_TOOL_ARGUMENTS_INVALID");
                }
                usedKeys.add(key);
            } else {
                var plan = training.plan(ctx.user(), day.existingPlanId());
                if (plan.exercises().isEmpty()) {
                    throw problem(400, "AI_TOOL_ARGUMENTS_INVALID");
                }
            }
        }
        if (trainingDays == 0 || usedKeys.size() != definedKeys.size()) {
            throw problem(400, "AI_TOOL_ARGUMENTS_INVALID");
        }
        var newPlans = p.newPlans().stream()
            .map(np -> new WeeklyNewPlanDraft(np.key().strip(), np.draft()))
            .toList();
        var sortedDays = new ArrayList<>(p.days());
        sortedDays.sort(Comparator.comparingInt(WeeklyDayDraft::dayOfWeek));
        return new WeeklyPlanDraft(p.scheduleVersion(), p.name(), p.notes(), newPlans, sortedDays);
    }

    private void validateWeeklyScheduleUpdate(UUID user, WeeklyScheduleWrite p) {
        var currentSchedule = training.weeklySchedule(user, "UTC");
        if (currentSchedule.version() != p.version()) {
            throw problem(409, "AI_PLANNING_CONFLICT");
        }
        var seenDow = new boolean[8];
        int trainingDays = 0;
        for (var day : p.days()) {
            if (seenDow[day.dayOfWeek()]) {
                throw problem(400, "AI_TOOL_ARGUMENTS_INVALID");
            }
            seenDow[day.dayOfWeek()] = true;
            if (day.dayType() == ScheduleDayType.REST) {
                if (day.planId() != null) {
                    throw problem(400, "AI_TOOL_ARGUMENTS_INVALID");
                }
            } else {
                trainingDays++;
                if (day.planId() == null) {
                    throw problem(400, "AI_TOOL_ARGUMENTS_INVALID");
                }
                training.plan(user, day.planId());
            }
        }
        if (trainingDays == 0) {
            throw problem(400, "AI_TOOL_ARGUMENTS_INVALID");
        }
    }

    private static String sizeKey(String kind, String arrayKey, String objectKey, String stringKey) {
        return "array".equals(kind) ? arrayKey : "object".equals(kind) ? objectKey : stringKey;
    }

    private Object schema(Type type) {
        if (type instanceof ParameterizedType p) {
            if (p.getRawType() == List.class) {
                return Map.of("type", "array", "items", schema(p.getActualTypeArguments()[0]));
            }
            if (p.getRawType() == Map.class) {
                return Map.of("type", "object", "additionalProperties", schema(p.getActualTypeArguments()[1]));
            }
        }
        if (!(type instanceof Class<?> c)) {
            throw new IllegalArgumentException("Unsupported tool schema");
        }
        if (c.isEnum()) {
            return Map.of("type", "string", "enum", Arrays.stream(c.getEnumConstants()).map(Object::toString).toList());
        }
        if (c == boolean.class || c == Boolean.class) {
            return Map.of("type", "boolean");
        }
        if (c == int.class || c == Integer.class || c == long.class || c == Long.class) {
            return Map.of("type", "integer");
        }
        if (Number.class.isAssignableFrom(c)) {
            return Map.of("type", "number");
        }
        if (!c.isRecord()) {
            return Map.of("type", "string");
        }
        var properties = new LinkedHashMap<String, Object>();
        var required = new ArrayList<String>();
        for (var field : c.getRecordComponents()) {
            @SuppressWarnings("unchecked") var property = new LinkedHashMap<>((Map<String, Object>) schema(field.getGenericType()));
            var accessor = field.getAccessor();
            var size = accessor.getAnnotation(Size.class);
            String kind = Objects.toString(property.get("type"));
            if (size != null) {
                String min = sizeKey(kind, "minItems", "minProperties", "minLength");
                String max = sizeKey(kind, "maxItems", "maxProperties", "maxLength");
                property.put(min, size.min());
                property.put(max, size.max());
            }
            if (accessor.isAnnotationPresent(NotEmpty.class)) {
                property.put(sizeKey(kind, "minItems", "minProperties", "minLength"), Math.max(1, size == null ? 0 : size.min()));
            }
            if (accessor.isAnnotationPresent(NotBlank.class)) {
                property.put("minLength", Math.max(1, size == null ? 0 : size.min()));
            }
            var min = accessor.getAnnotation(Min.class);
            if (min != null) {
                property.put("minimum", min.value());
            }
            var max = accessor.getAnnotation(Max.class);
            if (max != null) {
                property.put("maximum", max.value());
            }
            var decimalMin = accessor.getAnnotation(DecimalMin.class);
            if (decimalMin != null) {
                property.put(decimalMin.inclusive() ? "minimum" : "exclusiveMinimum", new java.math.BigDecimal(decimalMin.value()));
            }
            var decimalMax = accessor.getAnnotation(DecimalMax.class);
            if (decimalMax != null) {
                property.put(decimalMax.inclusive() ? "maximum" : "exclusiveMaximum", new java.math.BigDecimal(decimalMax.value()));
            }
            properties.put(field.getName(), property);
            if (field.getType().isPrimitive() || Arrays.stream(field.getAccessor().getAnnotations()).anyMatch(a -> Set.of("NotNull", "NotBlank", "NotEmpty").contains(a.annotationType().getSimpleName()))) {
                required.add(field.getName());
            }
        }
        return Map.of("type", "object", "properties", properties, "required", required, "additionalProperties", false);
    }

    public enum ProfileField {gender, heightCm, weightKg, trainingGoal, trainingExperience, trainingLocation, trainingLimitations}

    public enum Destination {HOME, PROFILE, ACCOUNT, AI_SETTINGS, EXERCISES, EXERCISE, PLANS, PLAN, TRAINING, WEEKLY_SCHEDULE, HISTORY, WORKOUT, MEMORIES}

    public static final class InvalidArguments extends ApiProblem {
        public final List<String> errors;

        InvalidArguments(List<String> errors) {
            super(400, "AI_TOOL_ARGUMENTS_INVALID", "problem.ai.AI_TOOL_ARGUMENTS_INVALID");
            this.errors = List.copyOf(errors);
        }
    }

    public record Empty() {
    }

    public record Id(@NotNull UUID id) {
    }

    private static CompactExerciseSnapshot compactSnapshot(Detail snapshot) {
        if (snapshot == null) {
            return null;
        }
        return new CompactExerciseSnapshot(
            snapshot.englishName(),
            snapshot.origin(),
            snapshot.status(),
            snapshot.primaryMuscles(),
            snapshot.secondaryMuscles(),
            snapshot.equipment(),
            snapshot.category(),
            snapshot.recordType()
        );
    }

    private static List<CompactPlanItem> compactPlanItems(List<PlanItem> items) {
        return items.stream()
            .map(i -> new CompactPlanItem(i.id(), i.exerciseId(), i.name(), i.recordType(), i.restSeconds(), i.notes(), compactSnapshot(i.snapshot()), i.sets()))
            .toList();
    }

    private static CompactPlan compactPlan(Plan plan) {
        return new CompactPlan(plan.id(), plan.name(), plan.notes(), plan.version(), plan.updatedAt(), compactPlanItems(plan.exercises()));
    }

    private static List<CompactWorkoutItem> compactWorkoutItems(List<WorkoutItem> items) {
        return items.stream()
            .map(i -> new CompactWorkoutItem(i.id(), i.exerciseId(), i.name(), i.recordType(), i.restSeconds(), i.notes(), compactSnapshot(i.snapshot()), i.sets()))
            .toList();
    }

    private static CompactSession compactSession(Session session) {
        return new CompactSession(
            session.id(),
            session.planId(),
            session.name(),
            session.notes(),
            session.status(),
            session.version(),
            session.startedAt(),
            session.endedAt(),
            session.serverNow(),
            compactWorkoutItems(session.exercises()),
            session.rests(),
            session.pauses()
        );
    }

    public record DetailPage(@NotNull UUID id, @Min(0) @Max(100000) Integer page, @Min(1) @Max(20) Integer size) {
    }

    public record CompactExerciseSnapshot(
        String englishName,
        Origin origin,
        Status status,
        List<Muscle> primaryMuscles,
        List<Muscle> secondaryMuscles,
        List<Equipment> equipment,
        Category category,
        RecordType recordType) {
    }

    public record CompactPlanItem(
        UUID id,
        UUID exerciseId,
        String name,
        RecordType recordType,
        int restSeconds,
        String notes,
        CompactExerciseSnapshot snapshot,
        List<Target> sets) {
    }

    public record CompactPlan(
        UUID id,
        String name,
        String notes,
        long version,
        Instant updatedAt,
        List<CompactPlanItem> exercises) {
    }

    public record CompactWorkoutItem(
        UUID id,
        UUID exerciseId,
        String name,
        RecordType recordType,
        int restSeconds,
        String notes,
        CompactExerciseSnapshot snapshot,
        List<SetView> sets) {
    }

    public record CompactSession(
        UUID id,
        UUID planId,
        String name,
        String notes,
        WorkoutStatus status,
        long version,
        Instant startedAt,
        Instant endedAt,
        Instant serverNow,
        List<CompactWorkoutItem> exercises,
        List<Rest> rests,
        List<Pause> pauses) {
    }

    public record Page(@Min(0) @Max(100000) int page, @Min(1) @Max(30) int size) {
    }

    public record Search(@Size(max = 100) String query, View view, boolean archived, Muscle muscle, Equipment equipment,
                         Category category, RecordType recordType, @Min(0) @Max(100000) int page,
                         @Min(1) @Max(30) int size) {
    }

    public record ProfileChange(@NotNull ProfileField field, @Size(max = 500) String value) {
    }

    public record ExerciseWrite(UUID id, @NotNull @Valid Input exercise) {
    }

    public record ExerciseStatus(@NotNull UUID id, @NotNull Status status) {
    }

    public record Favorite(@NotNull UUID id, boolean favorite) {
    }

    public record PlanWrite(UUID id, @Min(0) long version, @NotNull @Valid TrainingPlanning.Draft draft) {
    }

    public record VersionedId(@NotNull UUID id, @Min(0) long version) {
    }

    public record WorkoutWrite(@NotNull UUID id, @Min(0) long version, @NotNull Action action, UUID setId,
                               UUID exerciseId, @Valid Values values, @Valid PlanItemInput exercise,
                               @Valid Target target, @Size(max = 2000) String notes) {
    }

    public record Adjust(@NotNull UUID id, @NotNull @Valid TrainingAdjustments.Adjustment adjustment) {
    }

    public record MemoryWrite(UUID id, @Min(0) long version, @NotBlank @Size(max = 1000) String content) {
    }

    public record Navigation(@NotNull Destination page, UUID id, @Size(max = 80) String label) {
        public Navigation(Destination page, UUID id) {
            this(page, id, null);
        }
    }

    public record TimeZoneArg(@Size(max = 64) String timeZone) {
    }

    public record WeeklyNewPlanInput(
        @NotBlank @Size(max = 40) String key,
        @NotNull @Valid TrainingPlanning.Draft draft) {
    }

    public record WeeklyPlanWrite(
        @Min(0) long scheduleVersion,
        @NotBlank @Size(max = 100) String name,
        @Size(max = 2000) String notes,
        @NotNull @Size(max = 7) List<@NotNull @Valid WeeklyNewPlanInput> newPlans,
        @NotNull @Size(min = 7, max = 7) List<@NotNull @Valid WeeklyDayDraft> days) {
    }

    public record WeeklyScheduleWrite(
        @Min(0) long version,
        @NotBlank @Size(max = 100) String name,
        @Size(max = 2000) String notes,
        @NotNull @Size(min = 7, max = 7) List<@NotNull @Valid ScheduleDayInput> days) {
    }

    private record Definition(String name, String description, boolean write, Class<?> input) {
    }
}
