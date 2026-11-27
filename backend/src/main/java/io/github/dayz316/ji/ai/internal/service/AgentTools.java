package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.ai.internal.service.PrescriptionRules.LoadPolicy;
import io.github.dayz316.ji.ai.internal.service.ResearchModels.ClaimInput;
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
import static io.github.dayz316.ji.ai.internal.service.AgentModels.Preview;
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
        add("skill_read", "读取随项目发布的只读指引。id: plan-operations / training-prescription；相关训练写入前须加载", false, SkillRead.class);
        add("research_search", "按抽象训练主题搜索公开资料；不接受用户身份、聊天或训练流水。每轮最多3次；失败后使用适用的已有依据，不自动重试", false, ResearchModels.Search.class);
        add("research_read", "读取本会话 research_search 返回的来源编号；每轮最多6篇。只按返回 scope/status 引用，视频简介不等于字幕或观看演示", false, ResearchModels.Read.class);
        add("research_advice", "提交带依据的建议供页面展示；每项记录建议、适用条件、局限及已读来源编号、快照哈希与原文短摘录。仅校验引用对应关系，不代表自动确认科学结论", false, ResearchModels.Advice.class);
        add("ask_user", "需要用户补充信息或选择时必须调用；每次1至3题，每题2至5个具体选项。问题正文的字段名是 text，不是 question。示例：{\"questions\":[{\"id\":\"time\",\"text\":\"本次训练多久？\",\"options\":[\"20分钟\",\"40分钟\"],\"recommendedOption\":\"20分钟\"}]}。recommendedOption 可省略，由你判断是否推荐；仅有明确依据时填写，且必须与某个选项完全一致，询问用户事实或偏好时不要强行推荐。前端自动提供其他自定义回答，不要把其他写入选项。此工具暂停执行等待回答，不代表用户已同意推荐项；单独调用，不与业务操作并行", false, AskUser.class);
        add("profile_get", "查询本人身体与长期训练资料；生日原值、邮箱和凭据不提供", false, Empty.class);
        add("profile_update", "修改或清空本人一个资料字段；evidence 必须引用用户明确输入，不能推测", true, ProfileChange.class);
        add("exercise_search", "分页搜索当前可见的官方或本人动作；view 可选 ALL/OFFICIAL/MINE/FAVORITES", false, Search.class);
        add("exercise_get", "读取动作详情、稳定 ID、记录类型与教学", false, Id.class);
        add("exercise_source", "读取个人动作的复制来源", false, Id.class);
        add("exercise_create", "创建个人动作；复制时通过 copiedFromId 保留来源，id 必须为空", true, ExerciseWrite.class);
        add("exercise_update", "修改本人个人动作，官方动作只读；先获取详情保留未修改字段", true, ExerciseWrite.class);
        add("exercise_status", "修改本人个人动作的发布/归档状态；没有物理删除", true, ExerciseStatus.class);
        add("exercise_favorite", "设置或取消本人收藏", true, Favorite.class);
        add("plan_list", "分页查询本人训练计划摘要", false, Page.class);
        add("plan_get", "分页读取本人计划详情与版本；page 默认0，size 默认3，需完整方案时逐页获取", false, DetailPage.class);
        add("plan_create", "创建单次训练计划；id 为空。先读两个 Skill；非关键缺项省略以使用可见默认值；loadPolicies 逐动作混用已知重量/历史参考/试重", true, PlanWrite.class);
        add("plan_update", "修改本人计划；先读取版本；保留未要求修改的部分；conditions 与重量授权必须有原文依据", true, PlanWrite.class);
        add("plan_copy", "按指定版本复制本人计划", true, VersionedId.class);
        add("plan_delete", "按指定版本删除本人计划，既有训练记录保留", true, VersionedId.class);
        add("weekly_schedule_get", "查询本人当前周一至周日周课表、关联计划版本与本周完成进度；未配置时 exists=false、version=0", false, TimeZoneArg.class);
        add("weekly_plan_apply", "生成或更新一周训练计划并排入周一至周日周课表；先读两个 Skill 与 plan_list / weekly_schedule_get；多天同内容在 newPlans 中共用 planKey 以节省 10 份计划上限，也可复用 existingPlanId", true, WeeklyPlanWrite.class);
        add("weekly_schedule_update", "仅调整周一至周日周课表对已有计划或休息日的排期，不新建计划；先读取 weekly_schedule_get 获取最新 version", true, WeeklyScheduleWrite.class);
        add("workout_current", "读取本人当前训练摘要和 ID；没有时返回空；逐组详情使用 workout_get", false, Empty.class);
        add("workout_history", "分页查询本人训练历史摘要，需要具体组记录时再取详情", false, Page.class);
        add("workout_reference", "读取本人近90天最多10次已完成训练的动作、记录类型和最后实际值，仅作目标参考", false, Empty.class);
        add("workout_get", "按动作分页读取本人训练详情及组状态、实际值、计时；page 默认0，size 默认3，需要完整布局时逐页获取", false, DetailPage.class);
        add("workout_start", "从指定版本的本人计划开始训练", true, VersionedId.class);
        add("workout_command", "操作真实训练进度，复用训练页命令；COMPLETE_SET 的每个实际数值须提供 actualEvidence 同名字段的 value/evidence，均源自用户原文", true, WorkoutWrite.class);
        add("workout_adjust", "调整未开始部分的完整布局，已开始部分必须原样保留；新增重量需要本次明确 load 授权", true, Adjust.class);
        add("memory_list", "分页读取用户记忆，长期默认不能覆盖本次要求", false, Page.class);
        add("memory_create", "保存用户明确要求长期记住的偏好；资料字段使用 profile_update", true, MemoryWrite.class);
        add("memory_update", "按版本修改用户记忆，需要用户原文依据", true, MemoryWrite.class);
        add("memory_delete", "按版本删除本人记忆", true, VersionedId.class);
        add("navigate", "向客户端请求打开站内白名单页面（会先向用户弹出确认提示，用户同意后才跳转），详情页须提供资源 ID；不接受任意 URL", false, Navigation.class);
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
            var mapper = json.rebuild().enable(tools.jackson.databind.DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
                .enable(tools.jackson.databind.DeserializationFeature.FAIL_ON_TRAILING_TOKENS)
                .disable(tools.jackson.databind.DeserializationFeature.ACCEPT_FLOAT_AS_INT).build();
            var value = mapper.readValue(arguments, definition(name).input());
            if (value == null) {
                throw new InvalidArguments(List.of("arguments: 必须是工具定义要求的对象"));
            }
            var errors = validator.validate(value).stream().map(v -> v.getPropertyPath() + ": " + v.getMessage()).sorted().limit(10).toList();
            if (!errors.isEmpty()) {
                throw new InvalidArguments(errors);
            }
            if (value instanceof AskUser(List<Question> questions)) {
                var ids = new HashSet<String>();
                for (int i = 0; i < questions.size(); i++) {
                    var q = questions.get(i);
                    if (!ids.add(q.id())) {
                        throw new InvalidArguments(List.of("questions[" + i + "].id: 问题编号不能重复"));
                    }
                    if (new HashSet<>(q.options()).size() != q.options().size() || q.options().stream().anyMatch(o -> o.strip().startsWith("其他"))) {
                        throw new InvalidArguments(List.of("questions[" + i + "].options: 选项不能重复，其他自定义回答由页面提供"));
                    }
                    if (q.recommendedOption() != null && !q.options().contains(q.recommendedOption())) {
                        throw new InvalidArguments(List.of("questions[" + i + "].recommendedOption: 提供时必须与某个选项完全一致"));
                    }
                }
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
            case "skill_read" -> new RuntimeSkills().read(((SkillRead) a).id());
            case "research_search" -> research.search(ctx, (ResearchModels.Search) a);
            case "research_read" -> research.read(ctx, (ResearchModels.Read) a);
            case "research_advice" -> Map.of("claims", research.validate(ctx, ((ResearchModels.Advice) a).claims()));
            case "ask_user" -> a;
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
                yield Map.of("plan", new Plan(plan.id(), plan.name(), plan.notes(), plan.version(), plan.updatedAt(), part(plan.exercises(), page)), "pagination", pagination(plan.exercises().size(), page));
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
                var view = new Session(w.id(), w.planId(), w.name(), w.notes(), w.status(), w.version(), w.startedAt(), w.endedAt(), w.serverNow(), items, w.rests().stream().filter(r -> setIds.contains(r.afterSetId())).toList(), w.pauses());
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

    private Object slice(List<?> list, Page page) {
        var result = new LinkedHashMap<String, Object>();
        result.put("items", part(list, page));
        result.putAll(pagination(list.size(), page));
        return result;
    }

    private Page detailPage(DetailPage page) {
        return new Page(page.page() == null ? 0 : page.page(), page.size() == null ? 3 : page.size());
    }

    private <T> List<T> part(List<T> list, Page page) {
        int from = (int) Math.min(list.size(), (long) page.page() * page.size());
        return list.subList(from, Math.min(list.size(), from + page.size()));
    }

    private Map<String, Object> pagination(int size, Page page) {
        return Map.of("page", page.page(), "size", page.size(), "totalElements", size, "totalPages", (size + page.size() - 1) / page.size());
    }

    private String navigation(Context ctx, Navigation a) {
        return switch (a.page()) {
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
                exercises.detail(ctx.user(), requiredId(a.id()));
                yield "/exercises/" + a.id();
            }
            case PLAN -> {
                training.plan(ctx.user(), requiredId(a.id()));
                yield "/training/plans/" + a.id() + "/read";
            }
            case WORKOUT -> {
                training.session(ctx.user(), requiredId(a.id()));
                yield "/training/workouts/" + a.id();
            }
        };
    }

    private UUID requiredId(UUID id) {
        if (id == null) {
            throw problem(400, "AI_TOOL_ARGUMENTS_INVALID");
        }
        return id;
    }

    public Preview preview(Context ctx, String name, Object a) {
        return switch (name) {
            case "profile_update" -> {
                var p = (ProfileChange) a;
                evidence(ctx, p.evidence());
                if (p.value() != null && !p.evidence().contains(p.value()) && !Set.of("gender", "trainingExperience").contains(p.field().name())) {
                    throw problem(400, "AI_TOOL_NEEDS_INPUT");
                }
                var preview = json.valueToTree(profileUpdates.previewAgentChange(ctx.user(), p.field().name(), p.value()));
                yield new Preview(preview.path("before"), preview.path("after"), preview.path("before"));
            }
            case "exercise_create", "exercise_update" -> {
                var p = (ExerciseWrite) a;
                if (("exercise_create".equals(name)) != (p.id() == null)) {
                    throw problem(400, "AI_TOOL_ARGUMENTS_INVALID");
                }
                var before = p.id() == null ? null : exercises.detail(ctx.user(), p.id());
                if (before != null && before.origin() != Origin.CUSTOM) {
                    throw problem(403, "AI_TOOL_FORBIDDEN");
                }
                exercises.previewSave(ctx.user(), p.id(), p.exercise());
                yield new Preview(before, p.exercise(), before);
            }
            case "exercise_status", "exercise_favorite" -> {
                UUID id = a instanceof ExerciseStatus p ? p.id() : ((Favorite) a).id();
                var before = exercises.detail(ctx.user(), id);
                if (a instanceof ExerciseStatus && before.origin() != Origin.CUSTOM) {
                    throw problem(403, "AI_TOOL_FORBIDDEN");
                }
                if (a instanceof ExerciseStatus p && p.status() == Status.DRAFT) {
                    throw problem(400, "AI_TOOL_ARGUMENTS_INVALID");
                }
                yield new Preview(before, a, before);
            }
            case "plan_create", "plan_update" -> {
                var p = (PlanWrite) a;
                if ("plan_create".equals(name) != (p.id() == null)) {
                    throw problem(400, "AI_TOOL_ARGUMENTS_INVALID");
                }
                var before = p.id() == null ? null : training.plan(ctx.user(), p.id());
                if (p.id() == null && training.plans(ctx.user()).size() >= 10) {
                    throw new ToolFeedback("AI_PLAN_LIMIT", List.of(ToolFeedback.issue("draft", "CAPACITY", "计划已达10份上限", "最多10份计划", "说明容量，保留当前草稿；仅用户明确要求时删除旧计划")), ToolFeedback.NextAction.STOP);
                }
                if (before != null && before.version() != p.version()) {
                    throw problem(409, "AI_PLANNING_CONFLICT");
                }
                var issues = new ArrayList<ToolFeedback.Issue>();
                var conditions = PrescriptionRules.conditions(p.conditions(), ctx, PlanningRules.profileFacts(profiles.trainingProfile(ctx.user())), issues);
                var policies = PrescriptionRules.loads(ctx, p.draft().exercises(), p.loadPolicies(), p.conditions().facts().get("load"), loadHistory(ctx, p.loadPolicies()), issues);
                exerciseIssues(ctx, p.draft().exercises(), issues);
                ToolFeedback.check(issues);
                var draft = PrescriptionRules.annotate(p.draft(), policies, ctx.english());
                yield new Preview(before, planning.previewPlan(ctx.user(), draft), before == null ? null : before.version(), new PrescriptionRules.Advice(conditions, policies, RuntimeSkills.VERSION, claims(ctx, p.recommendations())));
            }
            case "weekly_plan_apply" -> previewWeeklyPlan(ctx, (WeeklyPlanWrite) a);
            case "weekly_schedule_update" -> previewWeeklyScheduleUpdate(ctx, (WeeklyScheduleWrite) a);
            case "plan_copy", "plan_delete", "workout_start" -> {
                var p = (VersionedId) a;
                var before = training.plan(ctx.user(), p.id());
                if (before.version() != p.version()) {
                    throw problem(409, "AI_PLANNING_CONFLICT");
                }
                if ("plan_copy".equals(name) && training.plans(ctx.user()).size() >= 10) {
                    throw problem(409, "AI_PLANNING_CONFLICT");
                }
                if ("workout_start".equals(name) && (training.current(ctx.user()) != null || before.exercises().isEmpty())) {
                    throw problem(409, "AI_PLANNING_CONFLICT");
                }
                if ("workout_start".equals(name)) {
                    planning.previewPlan(ctx.user(), new TrainingPlanning.Draft(before.name(), before.notes(), before.exercises().stream().map(e -> new PlanItemInput(e.exerciseId(), e.recordType(), e.restSeconds(), e.notes(), e.sets())).toList()));
                }
                yield new Preview(before, a, before.version());
            }
            case "workout_command" -> {
                var p = (WorkoutWrite) a;
                actual(ctx, p);
                if (p.action() == Action.ADD_EXERCISE && p.exercise() != null) {
                    load(ctx, p.load(), List.of(p.exercise()), p.loadPolicies());
                }
                if (p.action() == Action.ADD_SET && p.target() != null) {
                    var item = training.session(ctx.user(), p.id()).exercises().stream().filter(e -> e.id().equals(p.exerciseId())).findFirst().orElseThrow(() -> problem(400, "AI_TOOL_ARGUMENTS_INVALID"));
                    load(ctx, p.load(), List.of(new PlanItemInput(item.exerciseId(), item.recordType(), item.restSeconds(), item.notes(), List.of(p.target()))), p.loadPolicies());
                }
                var before = training.session(ctx.user(), p.id());
                training.previewCommand(ctx.user(), p.id(), command(p, ctx.operation(), Instant.now()));
                yield new Preview(before, p, before.version());
            }
            case "workout_adjust" -> {
                var p = (Adjust) a;
                var before = training.session(ctx.user(), p.id());
                var prepared = prepareAdjustment(ctx, p, before);
                var result = adjustments.previewAdjustment(ctx.user(), p.id(), prepared.adjustment());
                yield new Preview(result.before(), result.after(), before.version(), prepared.advice());
            }
            case "memory_create", "memory_update" -> {
                var p = (MemoryWrite) a;
                evidence(ctx, p.evidence());
                if (!p.evidence().matches("(?is).*(记住|记忆|以后|长期|偏好|今后|一直|平时|通常|\\b(remember|memorize|memory|always|usually|normally|prefer|preference|long[- ]term|from now on|in the future|keep in mind)\\b).*")) {
                    throw problem(400, "AI_TOOL_NEEDS_INPUT");
                }
                if ("memory_create".equals(name) != (p.id() == null)) {
                    throw problem(400, "AI_TOOL_ARGUMENTS_INVALID");
                }
                var before = p.id() == null ? null : memory(ctx.user(), p.id(), p.version());
                if (before == null && memories.list(ctx.user()).size() >= 100) {
                    throw problem(400, "AI_MEMORY_LIMIT");
                }
                yield new Preview(before, p.content(), before);
            }
            case "memory_delete" -> {
                var p = (VersionedId) a;
                var before = memory(ctx.user(), p.id(), p.version());
                yield new Preview(before, null, before);
            }
            default -> throw problem(400, "AI_TOOL_UNKNOWN");
        };
    }

    private TaskModels.Memory memory(UUID user, UUID id, long version) {
        return memories.list(user).stream().filter(m -> m.id().equals(id) && m.version() == version).findFirst().orElseThrow(() -> problem(409, "AI_PLANNING_CONFLICT"));
    }

    public Object execute(Context ctx, String name, Object a, Preview approved, UUID operation, Instant at) {
        var fresh = preview(ctx, name, a);
        if (!sameValue(json.valueToTree(fresh.guard()), json.valueToTree(approved.guard()))) {
            throw problem(409, "AI_PLANNING_CONFLICT");
        }
        return switch (name) {
            case "profile_update" -> {
                var p = (ProfileChange) a;
                profileUpdates.applyAgentChange(ctx.user(), p.field().name(), p.value(), json.convertValue(approved.guard(), Object.class));
                yield profiles.trainingProfile(ctx.user());
            }
            case "exercise_create", "exercise_update" -> {
                var p = (ExerciseWrite) a;
                yield exercises.save(ctx.user(), p.id(), p.exercise());
            }
            case "exercise_status" -> {
                var p = (ExerciseStatus) a;
                yield exercises.status(ctx.user(), p.id(), p.status());
            }
            case "exercise_favorite" -> {
                var p = (Favorite) a;
                exercises.favorite(ctx.user(), p.id(), p.favorite());
                yield Map.of("id", p.id(), "favorite", p.favorite());
            }
            case "plan_create", "plan_update" -> {
                var p = (PlanWrite) a;
                var d = p.draft();
                var issues = new ArrayList<ToolFeedback.Issue>();
                var policies = PrescriptionRules.loads(ctx, d.exercises(), p.loadPolicies(), p.conditions().facts().get("load"), loadHistory(ctx, p.loadPolicies()), issues);
                ToolFeedback.check(issues);
                d = PrescriptionRules.annotate(d, policies, ctx.english());
                var input = new PlanInput(operation, at, p.version(), d.name(), d.notes(), d.exercises());
                yield p.id() == null ? planning.createPlan(ctx.user(), input) : training.savePlan(ctx.user(), p.id(), input);
            }
            case "weekly_plan_apply" -> {
                var prepared = prepareWeeklyPlan(ctx, (WeeklyPlanWrite) a, new ArrayList<>());
                yield planning.applyWeeklyPlan(ctx.user(), new WeeklyPlanApplyInput(operation, at, prepared.draft()));
            }
            case "weekly_schedule_update" -> {
                var p = (WeeklyScheduleWrite) a;
                yield training.saveWeeklySchedule(ctx.user(), new WeeklyScheduleInput(operation, at, p.version(), p.name(), p.notes(), p.days()));
            }
            case "plan_copy" -> {
                var p = (VersionedId) a;
                yield training.copyPlan(ctx.user(), p.id(), new Mutation(operation, at, p.version()));
            }
            case "plan_delete" -> {
                var p = (VersionedId) a;
                training.deletePlan(ctx.user(), p.id(), new Mutation(operation, at, p.version()));
                yield Map.of("deleted", p.id());
            }
            case "workout_start" -> {
                var p = (VersionedId) a;
                yield training.start(ctx.user(), new StartInput(operation, at, p.id(), p.version()));
            }
            case "workout_command" -> {
                var p = (WorkoutWrite) a;
                yield training.command(ctx.user(), p.id(), command(p, operation, at));
            }
            case "workout_adjust" -> {
                var p = (Adjust) a;
                yield adjustments.applyAdjustment(ctx.user(), p.id(), operation, at, prepareAdjustment(ctx, p, training.session(ctx.user(), p.id())).adjustment());
            }
            case "memory_create" -> {
                var p = (MemoryWrite) a;
                memories.accept(ctx.user(), ctx.task(), new TaskModels.MemoryOffer(operation.toString(), "preference", p.content(), p.evidence(), null));
                yield Map.of("saved", true);
            }
            case "memory_update" -> {
                var p = (MemoryWrite) a;
                yield memories.update(ctx.user(), p.id(), new TaskModels.MemoryUpdate(operation, p.version(), p.content()));
            }
            case "memory_delete" -> {
                var p = (VersionedId) a;
                memories.delete(ctx.user(), p.id(), new PlanningModels.Mutation(operation, p.version()));
                yield Map.of("deleted", p.id());
            }
            default -> throw problem(400, "AI_TOOL_UNKNOWN");
        };
    }

    private Command command(WorkoutWrite p, UUID operation, Instant at) {
        return new Command(operation, at, p.version(), p.action(), p.setId(), p.exerciseId(), p.values(), p.exercise(), p.target(), p.notes());
    }

    private boolean sameValue(tools.jackson.databind.JsonNode left, tools.jackson.databind.JsonNode right) {
        if (left.isNumber() && right.isNumber()) {
            return left.decimalValue().compareTo(right.decimalValue()) == 0;
        }
        if (left.isObject() && right.isObject()) {
            if (left.size() != right.size()) {
                return false;
            }
            for (var entry : left.properties()) {
                if (!right.has(entry.getKey()) || !sameValue(entry.getValue(), right.get(entry.getKey()))) {
                    return false;
                }
            }
            return true;
        }
        if (left.isArray() && right.isArray()) {
            if (left.size() != right.size()) {
                return false;
            }
            for (int i = 0; i < left.size(); i++) {
                if (!sameValue(left.get(i), right.get(i))) {
                    return false;
                }
            }
            return true;
        }
        return left.equals(right);
    }

    private void evidence(Context ctx, String evidence) {
        if (evidence == null || evidence.isBlank() || ctx.userMessages().stream().noneMatch(m -> m.contains(evidence))) {
            throw problem(400, "AI_TOOL_NEEDS_INPUT");
        }
    }

    private void load(Context ctx, PlanningModels.Fact load, List<PlanItemInput> items, List<PrescriptionRules.LoadPolicy> policies) {
        var issues = new ArrayList<ToolFeedback.Issue>();
        PrescriptionRules.loads(ctx, items, policies, load, loadHistory(ctx, policies), issues);
        exerciseIssues(ctx, items, issues);
        ToolFeedback.check(issues);
    }

    private List<TrainingPlanning.HistoryEntry> loadHistory(Context ctx, List<PrescriptionRules.LoadPolicy> policies) {
        return policies != null && policies.stream().anyMatch(p -> p.mode() == PrescriptionRules.LoadMode.HISTORY_REFERENCE) ? planning.planningHistory(ctx.user()) : List.of();
    }

    private PreparedAdjustment prepareAdjustment(Context ctx, Adjust p, Session before) {
        var changed = new ArrayList<PlanItemInput>();
        var indexes = new ArrayList<Integer>();
        for (int i = 0; i < p.adjustment().exercises().size(); i++) {
            var item = p.adjustment().exercises().get(i);
            var old = before.exercises().stream().filter(e -> e.id().equals(item.workoutExerciseId())).findFirst().orElse(null);
            var sets = item.sets().stream().filter(s -> old == null || !old.exerciseId().equals(item.exerciseId()) || old.sets().stream().noneMatch(o -> o.id().equals(s.setId()) && Objects.equals(o.target().weight(), s.target().values() == null ? null : s.target().values().weight())))
                .map(TrainingAdjustments.AdjustedSet::target).toList();
            if (!sets.isEmpty()) {
                changed.add(new PlanItemInput(item.exerciseId(), item.recordType(), item.restSeconds(), item.notes(), sets));
                indexes.add(i);
            }
        }
        var issues = new ArrayList<ToolFeedback.Issue>();
        var supplied = adjustPolicies(p, before);
        var policies = PrescriptionRules.loads(ctx, changed, supplied, p.load(), loadHistory(ctx, supplied), issues);
        exerciseIssues(ctx, changed, issues);
        ToolFeedback.check(issues);
        var originalPolicies = policies.stream().map(policy -> new LoadPolicy(indexes.get(policy.exerciseIndex()), policy.mode(), policy.evidence(), policy.historyId(), policy.steps(), policy.intensity(), policy.adjustment())).toList();
        var items = new ArrayList<>(p.adjustment().exercises());
        for (var policy : originalPolicies) {
            var item = items.get(policy.exerciseIndex());
            var old = before.exercises().stream().filter(e -> e.id().equals(item.workoutExerciseId())).findFirst().orElse(null);
            if (old != null && old.sets().stream().anyMatch(s -> s.status() != SetStatus.PENDING)) {
                continue;
            } // Protected notes remain unchanged; advice lives in the snapshot.
            var input = new PlanItemInput(item.exerciseId(), item.recordType(), item.restSeconds(), item.notes(), item.sets().stream().map(TrainingAdjustments.AdjustedSet::target).toList());
            var local = new LoadPolicy(0, policy.mode(), policy.evidence(), policy.historyId(), policy.steps(), policy.intensity(), policy.adjustment());
            var notes = PrescriptionRules.annotate(new TrainingPlanning.Draft("调整", "", List.of(input)), List.of(local), ctx.english()).exercises().getFirst().notes();
            items.set(policy.exerciseIndex(), new TrainingAdjustments.AdjustedItem(item.workoutExerciseId(), item.exerciseId(), item.recordType(), item.restSeconds(), notes, item.sets()));
        }
        return new PreparedAdjustment(new TrainingAdjustments.Adjustment(p.adjustment().workoutVersion(), items), new PrescriptionRules.Advice(List.of(), originalPolicies, RuntimeSkills.VERSION, claims(ctx, p.recommendations())));
    }

    private List<ResearchModels.Claim> claims(Context ctx, List<ResearchModels.ClaimInput> input) {
        return input == null || input.isEmpty() ? List.of() : research.validate(ctx, input);
    }

    private void exerciseIssues(Context ctx, List<PlanItemInput> items, List<ToolFeedback.Issue> issues) {
        exerciseIssues(ctx, items, "draft.exercises[", issues);
    }

    private void exerciseIssues(Context ctx, List<PlanItemInput> items, String pathPrefix, List<ToolFeedback.Issue> issues) {
        for (int i = 0; i < items.size(); i++) {
            var item = items.get(i);
            String path = pathPrefix + i + "]";
            try {
                var exercise = exercises.detail(ctx.user(), item.exerciseId());
                if (exercise.status() != Status.ACTIVE) {
                    issues.add(ToolFeedback.issue(path + ".exerciseId", "EXERCISE_UNAVAILABLE", "动作当前不可训练", "已发布且可访问的动作", "重新 exercise_search 查找可用动作"));
                }
                if (exercise.recordType() != item.recordType()) {
                    issues.add(ToolFeedback.issue(path + ".recordType", "RECORD_TYPE_MISMATCH", "记录类型与动作不一致", exercise.recordType().name(), "使用 exercise_get 返回的类型，重新核对组值字段"));
                }
            } catch (ApiProblem ex) {
                issues.add(ToolFeedback.issue(path + ".exerciseId", "EXERCISE_UNAVAILABLE", "动作不可用", "可访问的有效动作ID", "重新查询本人可见动作；不要猜测ID"));
            }
        }
    }

    private Preview previewWeeklyPlan(Context ctx, WeeklyPlanWrite p) {
        var currentSchedule = training.weeklySchedule(ctx.user(), "UTC");
        if (currentSchedule.version() != p.scheduleVersion()) {
            throw problem(409, "AI_PLANNING_CONFLICT");
        }
        int existingCount = training.plans(ctx.user()).size();
        if (existingCount + p.newPlans().size() > 10) {
            throw new ToolFeedback("AI_PLAN_LIMIT", List.of(ToolFeedback.issue("newPlans", "CAPACITY",
                "已有 " + existingCount + " 份计划，新建 " + p.newPlans().size() + " 份将超过 10 份上限",
                "最多保存 10 份计划", "多天同内容请共用 planKey 或复用 existingPlanId；仅用户明确要求时删除旧计划")), ToolFeedback.NextAction.STOP);
        }
        var issues = new ArrayList<ToolFeedback.Issue>();
        var conditions = PrescriptionRules.conditions(p.conditions(), ctx, PlanningRules.profileFacts(profiles.trainingProfile(ctx.user())), issues);
        var prepared = prepareWeeklyPlan(ctx, p, issues);
        ToolFeedback.check(issues);
        var preview = planning.previewWeeklyPlan(ctx.user(), prepared.draft());
        var guard = new LinkedHashMap<String, Object>();
        guard.put("scheduleVersion", currentSchedule.version());
        guard.put("planCount", existingCount);
        guard.put("existingPlanVersions", prepared.existingPlanVersions());
        Object before = currentSchedule.exists() ? currentSchedule : null;
        return new Preview(before, preview, guard,
            new PrescriptionRules.Advice(conditions, List.of(), RuntimeSkills.VERSION, claims(ctx, p.recommendations())));
    }

    private PreparedWeeklyPlan prepareWeeklyPlan(Context ctx, WeeklyPlanWrite p, List<ToolFeedback.Issue> issues) {
        var definedKeys = new HashSet<String>();
        for (int i = 0; i < p.newPlans().size(); i++) {
            String key = p.newPlans().get(i).key().strip();
            if (!definedKeys.add(key)) {
                issues.add(ToolFeedback.issue("newPlans[" + i + "].key", "DUPLICATE_PLAN_KEY", "新建模板标识重复", "每个模板 key 唯一", "合并重复模板或改用不同 key"));
            }
        }

        var seenDow = new boolean[8];
        var usedKeys = new HashSet<String>();
        var existingPlanIds = new LinkedHashSet<UUID>();
        int trainingDays = 0;
        for (int i = 0; i < p.days().size(); i++) {
            var day = p.days().get(i);
            String dayPath = "days[" + i + "]";
            if (seenDow[day.dayOfWeek()]) {
                issues.add(ToolFeedback.issue(dayPath + ".dayOfWeek", "DUPLICATE_DAY", "星期序号重复", "1 至 7 各出现一次", "补齐周一至周日 7 天各一条"));
            } else {
                seenDow[day.dayOfWeek()] = true;
            }
            boolean hasKey = day.planKey() != null && !day.planKey().isBlank();
            boolean hasExisting = day.existingPlanId() != null;
            if (day.dayType() == ScheduleDayType.REST) {
                if (hasKey || hasExisting) {
                    issues.add(ToolFeedback.issue(dayPath, "REST_WITH_PLAN", "休息日不能关联训练计划", "planKey 与 existingPlanId 均为空", "将休息日的模板字段置空或改为 TRAINING"));
                }
                continue;
            }
            trainingDays++;
            if (hasKey == hasExisting) {
                issues.add(ToolFeedback.issue(dayPath, "PLAN_REFERENCE_REQUIRED", "训练日须二选一指定 planKey 或 existingPlanId", "仅指定一项", "引用 newPlans 中的 planKey 或本人已有计划 existingPlanId"));
                continue;
            }
            if (hasKey) {
                String key = day.planKey().strip();
                if (!definedKeys.contains(key)) {
                    issues.add(ToolFeedback.issue(dayPath + ".planKey", "UNKNOWN_PLAN_KEY", "引用的新建模板标识不存在", "在 newPlans 中定义对应 key", "补全 newPlans 或修正 planKey"));
                } else {
                    usedKeys.add(key);
                }
            } else {
                existingPlanIds.add(day.existingPlanId());
            }
        }
        if (trainingDays == 0) {
            issues.add(ToolFeedback.issue("days", "NO_TRAINING_DAY", "周计划至少需要安排 1 个训练日", "至少 1 天 dayType=TRAINING", "安排至少一个训练日"));
        }
        for (int i = 0; i < p.newPlans().size(); i++) {
            String key = p.newPlans().get(i).key().strip();
            if (!usedKeys.contains(key)) {
                issues.add(ToolFeedback.issue("newPlans[" + i + "].key", "UNUSED_NEW_PLAN", "存在未排入周课表的新建模板", "每个新建模板至少排入一天", "将该模板排入某天或从 newPlans 移除以节省名额"));
            }
        }

        var existingVersions = new LinkedHashMap<String, Long>();
        for (var id : existingPlanIds) {
            var plan = training.plan(ctx.user(), id);
            if (plan.exercises().isEmpty()) {
                issues.add(ToolFeedback.issue("days", "EMPTY_PLAN", "引用的既有计划没有动作", "包含至少 1 个动作的计划", "改用非空已有计划或通过 newPlans 新建"));
            }
            existingVersions.put(id.toString(), plan.version());
        }

        var annotatedPlans = new ArrayList<WeeklyNewPlanDraft>(p.newPlans().size());
        var needHistory = p.newPlans().stream().anyMatch(np ->
            np.loadPolicies() != null && np.loadPolicies().stream().anyMatch(lp -> lp.mode() == PrescriptionRules.LoadMode.HISTORY_REFERENCE));
        var history = needHistory ? planning.planningHistory(ctx.user()) : List.<TrainingPlanning.HistoryEntry>of();
        for (int i = 0; i < p.newPlans().size(); i++) {
            var np = p.newPlans().get(i);
            String prefix = "newPlans[" + i + "].";
            var policies = PrescriptionRules.loads(ctx, np.draft().exercises(), np.loadPolicies(),
                p.conditions().facts().get("load"), history, prefix, issues);
            exerciseIssues(ctx, np.draft().exercises(), prefix + "draft.exercises[", issues);
            var annotated = PrescriptionRules.annotate(np.draft(), policies, ctx.english());
            annotatedPlans.add(new WeeklyNewPlanDraft(np.key().strip(), annotated));
        }

        var sortedDays = new ArrayList<>(p.days());
        sortedDays.sort(Comparator.comparingInt(WeeklyDayDraft::dayOfWeek));
        var weeklyDraft = new WeeklyPlanDraft(p.scheduleVersion(), p.name(), p.notes(), annotatedPlans, sortedDays);
        return new PreparedWeeklyPlan(weeklyDraft, existingVersions);
    }

    private Preview previewWeeklyScheduleUpdate(Context ctx, WeeklyScheduleWrite p) {
        var currentSchedule = training.weeklySchedule(ctx.user(), "UTC");
        if (currentSchedule.version() != p.version()) {
            throw problem(409, "AI_PLANNING_CONFLICT");
        }
        var issues = new ArrayList<ToolFeedback.Issue>();
        var seenDow = new boolean[8];
        int trainingDays = 0;
        var existingPlanIds = new LinkedHashSet<UUID>();
        for (int i = 0; i < p.days().size(); i++) {
            var day = p.days().get(i);
            String dayPath = "days[" + i + "]";
            if (seenDow[day.dayOfWeek()]) {
                issues.add(ToolFeedback.issue(dayPath + ".dayOfWeek", "DUPLICATE_DAY", "星期序号重复", "1 至 7 各出现一次", "补齐周一至周日 7 天各一条"));
            } else {
                seenDow[day.dayOfWeek()] = true;
            }
            if (day.dayType() == ScheduleDayType.REST) {
                if (day.planId() != null) {
                    issues.add(ToolFeedback.issue(dayPath + ".planId", "REST_WITH_PLAN", "休息日不能关联训练计划", "planId 为空", "将休息日的 planId 设为 null"));
                }
            } else {
                trainingDays++;
                if (day.planId() == null) {
                    issues.add(ToolFeedback.issue(dayPath + ".planId", "PLAN_REQUIRED", "训练日必须关联一个已有计划", "有效的 planId", "选择本人已有计划，或改用 weekly_plan_apply 创建新计划"));
                } else {
                    existingPlanIds.add(day.planId());
                }
            }
        }
        if (trainingDays == 0) {
            issues.add(ToolFeedback.issue("days", "NO_TRAINING_DAY", "周课表至少需要安排 1 个训练日", "至少 1 天 dayType=TRAINING", "安排至少一个训练日"));
        }
        ToolFeedback.check(issues);

        var existingVersions = new LinkedHashMap<String, Long>();
        var planNames = new LinkedHashMap<UUID, String>();
        var planDetails = new LinkedHashMap<UUID, Plan>();
        for (var id : existingPlanIds) {
            var plan = training.plan(ctx.user(), id);
            existingVersions.put(id.toString(), plan.version());
            planNames.put(id, plan.name());
            planDetails.put(id, plan);
        }

        var dayPreviews = new ArrayList<WeeklyScheduleDayPreview>(7);
        var sorted = new ArrayList<>(p.days());
        sorted.sort(Comparator.comparingInt(ScheduleDayInput::dayOfWeek));
        int restDays = 0;
        for (var day : sorted) {
            if (day.dayType() == ScheduleDayType.REST) {
                restDays++;
                dayPreviews.add(new WeeklyScheduleDayPreview(day.dayOfWeek(), ScheduleDayType.REST, "REST",
                    null, null, null, 0, 0, List.of(), day.label() == null ? "" : day.label().strip(), day.notes() == null ? "" : day.notes().strip()));
            } else {
                var plan = planDetails.get(day.planId());
                int totalSets = plan.exercises().stream().mapToInt(e -> e.sets().size()).sum();
                var muscles = plan.exercises().stream()
                    .flatMap(e -> e.snapshot() == null ? java.util.stream.Stream.<Muscle>empty() : e.snapshot().primaryMuscles().stream())
                    .distinct().toList();
                dayPreviews.add(new WeeklyScheduleDayPreview(day.dayOfWeek(), ScheduleDayType.TRAINING, "EXISTING",
                    null, plan.id(), planNames.get(plan.id()), plan.exercises().size(), totalSets, muscles,
                    day.label() == null ? "" : day.label().strip(), day.notes() == null ? "" : day.notes().strip()));
            }
        }
        var preview = new WeeklyPlanPreview(p.name().strip(), p.notes() == null ? "" : p.notes().strip(),
            trainingDays, restDays, 0, existingPlanIds.size(), List.of(), dayPreviews, List.of());
        var guard = Map.of("scheduleVersion", currentSchedule.version(), "existingPlanVersions", existingVersions);
        Object before = currentSchedule.exists() ? currentSchedule : null;
        return new Preview(before, preview, guard);
    }

    private List<PrescriptionRules.LoadPolicy> adjustPolicies(Adjust p, Session before) {
        if (p.loadPolicies() == null) {
            return null;
        }
        var result = new ArrayList<PrescriptionRules.LoadPolicy>();
        int index = 0;
        for (int i = 0; i < p.adjustment().exercises().size(); i++) {
            var item = p.adjustment().exercises().get(i);
            var old = before.exercises().stream().filter(e -> e.id().equals(item.workoutExerciseId())).findFirst().orElse(null);
            boolean changed = item.sets().stream().anyMatch(s -> old == null || !old.exerciseId().equals(item.exerciseId()) || old.sets().stream().noneMatch(o -> o.id().equals(s.setId()) && Objects.equals(o.target().weight(), s.target().values() == null ? null : s.target().values().weight())));
            if (!changed) {
                continue;
            }
            final int original = i, mapped = index++;
            p.loadPolicies().stream().filter(policy -> policy.exerciseIndex() == original).forEach(policy -> result.add(new PrescriptionRules.LoadPolicy(mapped, policy.mode(), policy.evidence(), policy.historyId(), policy.steps(), policy.intensity(), policy.adjustment())));
        }
        return result;
    }

    private void actual(Context ctx, WorkoutWrite input) {
        if (input.action() != Action.COMPLETE_SET) {
            return;
        }
        if (input.values() == null) {
            throw new ToolFeedback("AI_TOOL_NEEDS_INPUT", List.of(ToolFeedback.issue("values", "MISSING_USER_FACT", "缺少本组实际完成值", "用户实际完成值", "调用 ask_user 询问，不使用计划或历史代填")), ToolFeedback.NextAction.ASK_USER);
        }
        var issues = new ArrayList<ToolFeedback.Issue>();
        var fields = json.valueToTree(input.values()).properties();
        for (var entry : fields) {
            if (!entry.getValue().isNull()) {
                var fact = input.actualEvidence() == null ? null : input.actualEvidence().get(entry.getKey());
                boolean valid = fact != null && ctx.userMessages().stream().anyMatch(m -> m.contains(fact.evidence()));
                try {
                    var value = new java.math.BigDecimal(entry.getValue().asString());
                    valid = valid && value.compareTo(new java.math.BigDecimal(fact.value())) == 0 && PrescriptionRules.containsNumber(fact.evidence(), value);
                } catch (NumberFormatException ex) {
                    valid = false;
                }
                if (!valid) {
                    issues.add(ToolFeedback.issue("actualEvidence." + entry.getKey(), "ACTUAL_EVIDENCE", "本次实际值缺少相符的用户原文", "value 与实际值一致，evidence 为连续用户原文", "先从本次回答修正；用户未提供才 ask_user，绝不以目标值代填"));
                }
            }
        }
        ToolFeedback.check(issues);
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
            if (c == PlanningModels.Assessment.class && "facts".equals(field.getName())) {
                var factProperties = new LinkedHashMap<String, Object>();
                for (var key : List.of("goal", "experience", "time", "equipment", "limitations", "load")) {
                    factProperties.put(key, schema(PlanningModels.Fact.class));
                }
                property.put("properties", factProperties);
                property.put("additionalProperties", false);
                property.put("description", "只使用这六个条件键；训练部位并入 goal。时间/经验/器械未知可省略以采用可见默认值；目标/限制未知才询问，不伪造原文。");
            }
            if (c == PlanningModels.Fact.class && "evidence".equals(field.getName())) {
                property.put("description", "逐字引用一条用户消息中的连续原文，或原样使用 profile_get 的同字段 evidence。不要加用户前缀、引号、解释或拼接不同来源。");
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

    public record Question(@NotBlank @Size(max = 80) String id, @NotBlank @Size(max = 500) String text,
                           @NotNull @Size(min = 2, max = 5) List<@NotBlank @Size(max = 200) String> options,
                           @Size(min = 1, max = 200) String recommendedOption) {
    }

    public record AskUser(@NotNull @Size(min = 1, max = 3) List<@NotNull @Valid Question> questions) {
    }

    public record Id(@NotNull UUID id) {
    }

    public record DetailPage(@NotNull UUID id, @Min(0) @Max(100000) Integer page, @Min(1) @Max(10) Integer size) {
    }

    public record Page(@Min(0) @Max(100000) int page, @Min(1) @Max(30) int size) {
    }

    public record Search(@Size(max = 100) String query, View view, boolean archived, Muscle muscle, Equipment equipment,
                         Category category, RecordType recordType, @Min(0) @Max(100000) int page,
                         @Min(1) @Max(30) int size) {
    }

    public record ProfileChange(@NotNull ProfileField field, @Size(max = 500) String value,
                                @NotBlank @Size(max = 4000) String evidence) {
    }

    public record ExerciseWrite(UUID id, @NotNull @Valid Input exercise) {
    }

    public record ExerciseStatus(@NotNull UUID id, @NotNull Status status) {
    }

    public record Favorite(@NotNull UUID id, boolean favorite) {
    }

    public record PlanWrite(UUID id, @Min(0) long version, @NotNull @Valid TrainingPlanning.Draft draft,
                            @NotNull @Valid PlanningModels.Assessment conditions,
                            @Size(max = 50) List<@NotNull @Valid LoadPolicy> loadPolicies,
                            @Size(max = 8) List<@NotNull @Valid ClaimInput> recommendations) {
        public PlanWrite(UUID id, long version, TrainingPlanning.Draft draft, PlanningModels.Assessment conditions) {
            this(id, version, draft, conditions, null, null);
        }

        public PlanWrite(UUID id, long version, TrainingPlanning.Draft draft, PlanningModels.Assessment conditions, List<LoadPolicy> loadPolicies) {
            this(id, version, draft, conditions, loadPolicies, null);
        }
    }

    public record VersionedId(@NotNull UUID id, @Min(0) long version) {
    }

    public record WorkoutWrite(@NotNull UUID id, @Min(0) long version, @NotNull Action action, UUID setId,
                               UUID exerciseId,
                               @Valid Values values, @Valid PlanItemInput exercise, @Valid Target target,
                               @Size(max = 2000) String notes,
                               Map<String, PlanningModels.Fact> actualEvidence, PlanningModels.Fact load,
                               @Size(max = 50) List<@NotNull @Valid LoadPolicy> loadPolicies) {
        public WorkoutWrite(UUID id, long version, Action action, UUID setId, UUID exerciseId, Values values, PlanItemInput exercise, Target target, String notes, Map<String, PlanningModels.Fact> actualEvidence, PlanningModels.Fact load) {
            this(id, version, action, setId, exerciseId, values, exercise, target, notes, actualEvidence, load, null);
        }
    }

    public record Adjust(@NotNull UUID id, @NotNull @Valid TrainingAdjustments.Adjustment adjustment,
                         PlanningModels.Fact load,
                         @Size(max = 50) List<@NotNull @Valid LoadPolicy> loadPolicies,
                         @Size(max = 8) List<@NotNull @Valid ClaimInput> recommendations) {
        public Adjust(UUID id, TrainingAdjustments.Adjustment adjustment, PlanningModels.Fact load) {
            this(id, adjustment, load, null, null);
        }

        public Adjust(UUID id, TrainingAdjustments.Adjustment adjustment, PlanningModels.Fact load, List<LoadPolicy> loadPolicies) {
            this(id, adjustment, load, loadPolicies, null);
        }
    }

    public record SkillRead(@NotBlank @Size(max = 64) String id) {
    }

    public record MemoryWrite(UUID id, @Min(0) long version, @NotBlank @Size(max = 1000) String content,
                              @NotBlank @Size(max = 4000) String evidence) {
    }

    public record Navigation(@NotNull Destination page, UUID id) {
    }

    public record TimeZoneArg(@Size(max = 64) String timeZone) {
    }

    public record WeeklyNewPlanInput(
        @NotBlank @Size(max = 40) String key,
        @NotNull @Valid TrainingPlanning.Draft draft,
        @Size(max = 50) List<@NotNull @Valid LoadPolicy> loadPolicies) {
    }

    public record WeeklyPlanWrite(
        @Min(0) long scheduleVersion,
        @NotBlank @Size(max = 100) String name,
        @Size(max = 2000) String notes,
        @NotNull @Size(max = 7) List<@NotNull @Valid WeeklyNewPlanInput> newPlans,
        @NotNull @Size(min = 7, max = 7) List<@NotNull @Valid WeeklyDayDraft> days,
        @NotNull @Valid PlanningModels.Assessment conditions,
        @Size(max = 8) List<@NotNull @Valid ClaimInput> recommendations) {
    }

    public record WeeklyScheduleWrite(
        @Min(0) long version,
        @NotBlank @Size(max = 100) String name,
        @Size(max = 2000) String notes,
        @NotNull @Size(min = 7, max = 7) List<@NotNull @Valid ScheduleDayInput> days) {
    }

    private record Definition(String name, String description, boolean write, Class<?> input) {
    }

    private record PreparedAdjustment(TrainingAdjustments.Adjustment adjustment, PrescriptionRules.Advice advice) {
    }

    private record PreparedWeeklyPlan(WeeklyPlanDraft draft, Map<String, Long> existingPlanVersions) {
    }
}
