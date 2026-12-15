package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.identity.api.TrainingProfileQueries;
import io.github.dayz316.ji.identity.api.TrainingProfileUpdates;
import io.github.dayz316.ji.nutrition.api.NutritionAgentAccess;
import io.github.dayz316.ji.nutrition.api.NutritionModels;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.training.api.ExerciseCatalog;
import io.github.dayz316.ji.training.api.TrainingAdjustments;
import io.github.dayz316.ji.training.api.TrainingAgentAccess;
import io.github.dayz316.ji.training.api.TrainingPlanning;
import io.github.dayz316.ji.training.api.TrainingStatusQueries;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

import java.lang.reflect.ParameterizedType;
import java.lang.reflect.Type;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;

import static io.github.dayz316.ji.ai.internal.service.AgentModels.*;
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
    private final NutritionAgentAccess nutrition;
    private final TrainingStatusQueries trainingStatus;

    public AgentTools(ExerciseCatalog exercises, TrainingAgentAccess training, TrainingPlanning planning, TrainingAdjustments adjustments,
                      TrainingProfileQueries profiles, TrainingProfileUpdates profileUpdates, AiMemoryService memories, jakarta.validation.Validator validator, JsonMapper json) {
        this(exercises, training, planning, adjustments, profiles, profileUpdates, memories, validator, json, null, null, null);
    }

    public AgentTools(ExerciseCatalog exercises, TrainingAgentAccess training, TrainingPlanning planning, TrainingAdjustments adjustments,
                      TrainingProfileQueries profiles, TrainingProfileUpdates profileUpdates, AiMemoryService memories, jakarta.validation.Validator validator, JsonMapper json, ResearchService research) {
        this(exercises, training, planning, adjustments, profiles, profileUpdates, memories, validator, json, research, null, null);
    }

    @org.springframework.beans.factory.annotation.Autowired
    public AgentTools(ExerciseCatalog exercises, TrainingAgentAccess training, TrainingPlanning planning, TrainingAdjustments adjustments,
                      TrainingProfileQueries profiles, TrainingProfileUpdates profileUpdates, AiMemoryService memories, jakarta.validation.Validator validator, JsonMapper json, ResearchService research,
                      NutritionAgentAccess nutrition, TrainingStatusQueries trainingStatus) {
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
        this.nutrition = nutrition;
        this.trainingStatus = trainingStatus;
        // 餐饮与营养
        add("nutrition_daily", PermissionDomain.NUTRITION, "查询指定日期与时区的营养目标、训练日加成、已摄入、剩余营养及当日所有餐食明细；date 留空默认今天（YYYY-MM-DD）", false, NutritionDailyArg.class);
        add("nutrition_profile_get", PermissionDomain.NUTRITION, "查询本人营养目标方向、热量与三大营养素目标、推荐值及自适应 TDEE 概览", false, TimeZoneArg.class);
        add("nutrition_calendar", PermissionDomain.NUTRITION, "查询指定月份（YYYY-MM）每日记餐次数与热量概览", false, MonthArg.class);
        add("nutrition_templates_list", PermissionDomain.NUTRITION, "查询本人已保存的常吃模板列表", false, Empty.class);
        add("nutrition_weekly_reports", PermissionDomain.NUTRITION, "查询本周最新或历史每周代谢校准报告；latest=true 返回本周最新报告，否则按 limit 返回历史列表", false, WeeklyReportQueryArg.class);
        add("nutrition_profile_update", PermissionDomain.NUTRITION, "更新本人营养目标方向、热量、蛋白质/碳水/脂肪克数与训练日加成开关；先读取当前版本", true, NutritionProfileWrite.class);
        add("nutrition_meal_create", PermissionDomain.NUTRITION, "记录一餐饮食（含餐次、标题、油量口径与食材明细，可选同步保存为常吃模板）", true, NutritionMealWrite.class);
        add("nutrition_meal_update", PermissionDomain.NUTRITION, "按版本修改已有餐食记录；先通过 nutrition_daily 读取原记录与版本", true, NutritionMealWrite.class);
        add("nutrition_meal_delete", PermissionDomain.NUTRITION, "按版本删除本人指定餐食记录", true, VersionedId.class);
        add("nutrition_template_create", PermissionDomain.NUTRITION, "新建常吃模板（名称、默认餐次、油量与食材明细）", true, NutritionTemplateWrite.class);
        add("nutrition_template_update", PermissionDomain.NUTRITION, "按版本更新本人常吃模板", true, NutritionTemplateWrite.class);
        add("nutrition_template_delete", PermissionDomain.NUTRITION, "按版本删除本人常吃模板", true, VersionedId.class);
        add("nutrition_template_log", PermissionDomain.NUTRITION, "将指定常吃模板一键记录为某日餐食", true, NutritionTemplateLogWrite.class);
        add("nutrition_weekly_report_action", PermissionDomain.NUTRITION, "应用（APPLY）或忽略（DISMISS）指定版本的每周代谢校准报告", true, WeeklyReportActionWrite.class);
        // 体重与身体指标
        add("weight_trend_get", PermissionDomain.BODY_METRICS, "查询本人体重、体脂率与身体围度 EMA 趋势窗口（默认近 90 天）、最新测量值及自适应 TDEE 详情", false, DaysTimeZoneArg.class);
        add("weight_save", PermissionDomain.BODY_METRICS, "按日期记录或更新本人的体重、体脂率或胸/腰/臀/臂/腿围度（至少填写一项）；先读取当前版本，新建时 version=0", true, WeightWrite.class);
        add("weight_delete", PermissionDomain.BODY_METRICS, "按日期与版本删除本人该日体重与围度记录", true, VersionedDate.class);
        // 身体资料
        add("profile_get", PermissionDomain.PROFILE, "查询本人身体与长期训练资料", false, Empty.class);
        add("profile_update", PermissionDomain.PROFILE, "修改或清空本人一个训练资料字段", true, ProfileChange.class);
        // 训练计划与周期
        add("plan_list", PermissionDomain.TRAINING_PLANS, "分页查询本人训练计划摘要", false, Page.class);
        add("plan_get", PermissionDomain.TRAINING_PLANS, "分页读取本人计划详情与版本；page 默认0，size 默认10", false, DetailPage.class);
        add("weekly_schedule_get", PermissionDomain.TRAINING_PLANS, "查询本人当前周一至周日周课表、关联计划版本与本周完成进度", false, TimeZoneArg.class);
        add("mesocycle_active_get", PermissionDomain.TRAINING_PLANS, "查询本人当前激活的训练小周期、周次安排与减载周状态", false, TimeZoneArg.class);
        add("weekly_progression_get", PermissionDomain.TRAINING_PLANS, "查询本人最新一周训练负荷递进建议与目标调整", false, TimeZoneArg.class);
        add("plan_create", PermissionDomain.TRAINING_PLANS, "创建单次训练计划；id 必须为空。动作 ID 和 recordType 须来自真实查询结果；计划 name 只写训练主题，严禁包含已完成、今天、待练等临时状态或相对时间词；计划与动作 notes 只写长期可复用的定位、稳定个人条件与执行要点（无须时留空），严禁写入短期状态、相对时间、修改过程或第一人称提醒", true, PlanWrite.class);
        add("plan_update", PermissionDomain.TRAINING_PLANS, "修改本人计划；先读取版本并保留未要求修改的部分；计划 name 只写训练主题，严禁包含已完成、今天、待练等临时状态或相对时间词；计划与动作 notes 只写长期可复用的定位、稳定个人条件与执行要点（无须时留空），严禁写入短期状态、相对时间、本次改动说明或第一人称提醒", true, PlanWrite.class);
        add("plan_copy", PermissionDomain.TRAINING_PLANS, "按指定版本复制本人计划", true, VersionedId.class);
        add("plan_delete", PermissionDomain.TRAINING_PLANS, "按指定版本删除本人计划，既有训练记录保留", true, VersionedId.class);
        add("weekly_plan_apply", PermissionDomain.TRAINING_PLANS, "生成或更新一周训练计划并排入周一至周日周课表；多天同内容可共用 planKey 或复用 existingPlanId；周课表 name、各计划 name 与每日 label 只写训练或休息主题，严禁包含已完成、今天、今日、明天、待练、本周等临时状态或相对时间词；周课表、各计划、动作与每日 notes 只写长期可复用的分化定位、稳定个人条件与执行原则（无须时留空），严禁写入本周已练/待补记等短期状态、相对时间、修改过程或第一人称提醒", true, WeeklyPlanWrite.class);
        add("weekly_schedule_update", PermissionDomain.TRAINING_PLANS, "仅调整周一至周日周课表对已有计划或休息日的排期，不新建计划；周课表 name 与每日 label 只写训练或休息主题，严禁包含已完成、今天、今日、明天、待练、本周等临时状态或相对时间词；周课表与每日 notes 只写长期可复用的安排与恢复提示（无须时留空），严禁写入本周已练/待补记等短期状态、相对时间、修改过程或第一人称提醒", true, WeeklyScheduleWrite.class);
        // 动作库
        add("exercise_search", PermissionDomain.EXERCISES, "分页搜索当前可见的官方或本人动作；view 可选 ALL/OFFICIAL/MINE/FAVORITES", false, Search.class);
        add("exercise_get", PermissionDomain.EXERCISES, "读取动作详情、稳定 ID、记录类型与教学", false, Id.class);
        add("exercise_source", PermissionDomain.EXERCISES, "读取个人动作的复制来源", false, Id.class);
        add("exercise_stats_get", PermissionDomain.EXERCISES, "查询指定动作在近 N 天（默认 90 天）的估算 1RM 趋势、最大重量与容量记录", false, ExerciseStatsArg.class);
        add("exercise_create", PermissionDomain.EXERCISES, "创建个人动作；复制时通过 copiedFromId 保留来源，id 必须为空", true, ExerciseWrite.class);
        add("exercise_update", PermissionDomain.EXERCISES, "修改本人个人动作，官方动作只读；先获取详情保留未修改字段", true, ExerciseWrite.class);
        add("exercise_status", PermissionDomain.EXERCISES, "修改本人个人动作的发布/归档状态", true, ExerciseStatus.class);
        add("exercise_favorite", PermissionDomain.EXERCISES, "设置或取消本人动作收藏", true, Favorite.class);
        // 训练记录与执行
        add("workout_current", PermissionDomain.WORKOUTS, "读取本人当前训练摘要和 ID；没有时返回空", false, Empty.class);
        add("workout_history", PermissionDomain.WORKOUTS, "分页查询本人训练历史摘要", false, Page.class);
        add("workout_reference", PermissionDomain.WORKOUTS, "读取本人近90天最多10次已完成训练的动作与实际值参考", false, Empty.class);
        add("workout_get", PermissionDomain.WORKOUTS, "按动作分页读取本人训练详情及组状态、实际值、计时；page 默认0，size 默认10", false, DetailPage.class);
        add("workout_calendar_get", PermissionDomain.WORKOUTS, "查询指定月份（YYYY-MM）的每日训练打卡与场次日历", false, MonthTimeZoneArg.class);
        add("workout_muscle_stats_get", PermissionDomain.WORKOUTS, "查询近 7 天或近 30 天各肌群有效组数分布统计", false, DaysTimeZoneArg.class);
        add("workout_daily_brief_get", PermissionDomain.WORKOUTS, "查询今日训练状态简报、各肌群恢复状态与今日周课表推荐", false, TimeZoneArg.class);
        add("workout_summary_get", PermissionDomain.WORKOUTS, "查询指定训练场次的完整总结报告（有效组、总容量、PR 与肌群统计）", false, Id.class);
        add("workout_start", PermissionDomain.WORKOUTS, "仅在用户明确要求立即开始训练时调用：从指定版本的本人计划开始训练；严禁在制定/修改计划或日常沟通后自主替用户开启训练", true, VersionedId.class);
        add("workout_command", PermissionDomain.WORKOUTS, "操作真实训练进度（开始/完成/跳过组、跳过动作、暂停/恢复、改组类型/RPE、批量调重或替换已开始动作、结束/放弃训练等），需传当前最新 version", true, WorkoutWrite.class);
        add("workout_adjust", PermissionDomain.WORKOUTS, "按增量 Patch 调整进行中/暂停中训练的未开始部分及备注（可同时调整已开始动作的 notes/默认 restSeconds 与剩余 PENDING 组）。仅传需修改的字段和动作，未提及的动作及已开始/已完成的组自动原样保留；支持与用户训练页打卡并发安全合入", true, Adjust.class);
        // 长期记忆
        add("memory_list", PermissionDomain.MEMORY, "分页读取用户长期记忆", false, Page.class);
        add("memory_create", PermissionDomain.MEMORY, "保存用户希望长期记住的偏好；资料字段使用 profile_update", true, MemoryWrite.class);
        add("memory_update", PermissionDomain.MEMORY, "按版本修改用户记忆", true, MemoryWrite.class);
        add("memory_delete", PermissionDomain.MEMORY, "按版本删除本人记忆", true, VersionedId.class);
        // 公开资料研究
        add("research_search", PermissionDomain.RESEARCH, "按抽象训练或营养主题搜索公开资料；不接受用户身份、聊天或个人流水", false, ResearchModels.Search.class);
        add("research_read", PermissionDomain.RESEARCH, "读取本会话 research_search 返回的来源编号；每轮最多6篇", false, ResearchModels.Read.class);
        add("research_advice", PermissionDomain.RESEARCH, "提交带依据的建议；引用已读来源编号、快照哈希与原文短摘录", false, ResearchModels.Advice.class);
        // 基础交互（常开）
        addAlwaysEnabled("navigate", "向前端输出一个站内页面跳转按钮，供用户点击打开；具体训练场次使用 WORKOUT+id，计划详情使用 PLAN+id，动作详情使用 EXERCISE+id，训练列表使用 TRAINING/PLANS，可用 label 指定按钮文字", Navigation.class);
    }

    private void add(String name, PermissionDomain domain, String description, boolean write, Class<?> input) {
        registry.put(name, new Definition(name, domain, description, write, false, input));
    }

    private void addAlwaysEnabled(String name, String description, Class<?> input) {
        registry.put(name, new Definition(name, null, description, false, true, input));
    }

    public List<PermissionGroup> permissionCatalog() {
        var grouped = new EnumMap<PermissionDomain, List<PermissionItem>>(PermissionDomain.class);
        for (var domain : PermissionDomain.values()) {
            grouped.put(domain, new ArrayList<>());
        }
        for (var d : registry.values()) {
            if (d.alwaysEnabled() || d.domain() == null) {
                continue;
            }
            grouped.get(d.domain()).add(new PermissionItem(d.name(), d.write() ? PermissionAccess.WRITE : PermissionAccess.READ));
        }
        var result = new ArrayList<PermissionGroup>();
        for (var entry : grouped.entrySet()) {
            if (!entry.getValue().isEmpty()) {
                result.add(new PermissionGroup(entry.getKey(), List.copyOf(entry.getValue())));
            }
        }
        return List.copyOf(result);
    }

    public List<String> normalizeDisabledTools(Collection<String> requested) {
        if (requested == null || requested.isEmpty()) {
            return List.of();
        }
        var selected = new HashSet<String>();
        for (var raw : requested) {
            if (raw == null || raw.isBlank()) {
                throw problem(400, "AI_REQUEST_INVALID");
            }
            String name = raw.strip();
            var d = registry.get(name);
            if (d == null || d.alwaysEnabled()) {
                throw problem(400, "AI_REQUEST_INVALID");
            }
            selected.add(name);
        }
        return registry.keySet().stream().filter(selected::contains).toList();
    }

    public boolean isAllowed(String name, Set<String> disabledTools) {
        var d = registry.get(name);
        if (d == null) {
            return false;
        }
        if (d.alwaysEnabled() || disabledTools == null || disabledTools.isEmpty()) {
            return true;
        }
        return !disabledTools.contains(name);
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
        return definitions(Set.of());
    }

    public List<Object> definitions(Set<String> disabledTools) {
        var disabled = disabledTools == null ? Set.<String>of() : disabledTools;
        return registry.values().stream()
            .filter(d -> d.alwaysEnabled() || !disabled.contains(d.name()))
            .map(d -> (Object) Map.of("type", "function", "function", Map.of("name", d.name(), "description", d.description(), "parameters", schema(d.input()))))
            .toList();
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
            case "nutrition_daily" -> {
                var p = (NutritionDailyArg) a;
                String tz = resolveTimeZone(p.timeZone(), ctx.timeZone());
                LocalDate date = p.date() != null ? p.date() : LocalDate.now(safeZone(tz));
                yield requireNutrition().daily(ctx.user(), date, tz);
            }
            case "nutrition_profile_get" -> {
                var p = (TimeZoneArg) a;
                yield requireNutrition().profile(ctx.user(), resolveTimeZone(p.timeZone(), ctx.timeZone()));
            }
            case "nutrition_calendar" -> {
                var p = (MonthArg) a;
                yield requireNutrition().calendar(ctx.user(), p.month());
            }
            case "nutrition_templates_list" -> requireNutrition().templates(ctx.user());
            case "nutrition_weekly_reports" -> {
                var p = (WeeklyReportQueryArg) a;
                if (Boolean.TRUE.equals(p.latest())) {
                    yield requireNutrition().latestWeeklyReport(ctx.user(), resolveTimeZone(p.timeZone(), ctx.timeZone()));
                }
                yield requireNutrition().weeklyReports(ctx.user(), p.limit() == null ? 8 : p.limit());
            }
            case "weight_trend_get" -> {
                var p = (DaysTimeZoneArg) a;
                int days = p.days() == null ? 90 : p.days();
                yield requireNutrition().weightTrend(ctx.user(), days, resolveTimeZone(p.timeZone(), ctx.timeZone()));
            }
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
                yield training.weeklySchedule(ctx.user(), resolveTimeZone(tz, ctx.timeZone()));
            }
            case "mesocycle_active_get" -> {
                var tz = ((TimeZoneArg) a).timeZone();
                yield training.activeMesocycle(ctx.user(), resolveTimeZone(tz, ctx.timeZone()));
            }
            case "weekly_progression_get" -> {
                var tz = ((TimeZoneArg) a).timeZone();
                yield training.latestWeeklyProgression(ctx.user(), resolveTimeZone(tz, ctx.timeZone()));
            }
            case "exercise_stats_get" -> {
                var p = (ExerciseStatsArg) a;
                int days = p.days() == null ? 90 : p.days();
                yield requireTrainingStatus().exerciseStats(ctx.user(), p.id(), days, resolveTimeZone(p.timeZone(), ctx.timeZone()));
            }
            case "workout_calendar_get" -> {
                var p = (MonthTimeZoneArg) a;
                yield training.calendar(ctx.user(), p.month(), resolveTimeZone(p.timeZone(), ctx.timeZone()));
            }
            case "workout_muscle_stats_get" -> {
                var p = (DaysTimeZoneArg) a;
                int days = p.days() == null ? 7 : p.days();
                yield requireTrainingStatus().muscleStats(ctx.user(), days, resolveTimeZone(p.timeZone(), ctx.timeZone()));
            }
            case "workout_daily_brief_get" -> {
                var tz = ((TimeZoneArg) a).timeZone();
                yield requireTrainingStatus().dailyBrief(ctx.user(), resolveTimeZone(tz, ctx.timeZone()));
            }
            case "workout_summary_get" -> requireTrainingStatus().workoutReport(ctx.user(), ((Id) a).id());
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
            case "nutrition_profile_update" -> {
                var p = (NutritionProfileWrite) a;
                var input = new NutritionModels.ProfileInput(
                    operation, at, p.goal(), p.targetCaloriesKcal(), p.targetProteinG(), p.targetCarbsG(), p.targetFatG(),
                    Boolean.TRUE.equals(p.trainingDayBonusEnabled()), p.version());
                yield requireNutrition().saveProfile(ctx.user(), input, resolveTimeZone(p.timeZone(), ctx.timeZone()));
            }
            case "nutrition_meal_create", "nutrition_meal_update" -> {
                var p = (NutritionMealWrite) a;
                if ("nutrition_meal_create".equals(name) != (p.id() == null)) {
                    throw problem(400, "AI_TOOL_ARGUMENTS_INVALID");
                }
                var input = new NutritionModels.MealInput(
                    operation, at, p.mealDate(), p.mealType(), p.title(),
                    p.oilLevel() == null ? NutritionModels.OilLevel.NORMAL : p.oilLevel(),
                    NutritionModels.MealEntrySource.AI_TEXT,
                    p.confidence() == null ? NutritionModels.NutritionConfidence.MEDIUM : p.confidence(),
                    p.rawInputSnapshot(), p.workoutId(), p.items(), p.notes(),
                    p.eatenAt() == null ? at : p.eatenAt(),
                    Boolean.TRUE.equals(p.saveAsTemplate()), p.templateName(), p.version());
                yield p.id() == null
                    ? requireNutrition().createMeal(ctx.user(), input)
                    : requireNutrition().updateMeal(ctx.user(), p.id(), input);
            }
            case "nutrition_meal_delete" -> {
                var p = (VersionedId) a;
                requireNutrition().deleteMeal(ctx.user(), p.id(), new NutritionModels.Mutation(operation, at, p.version()));
                yield Map.of("deleted", p.id());
            }
            case "nutrition_template_create", "nutrition_template_update" -> {
                var p = (NutritionTemplateWrite) a;
                if ("nutrition_template_create".equals(name) != (p.id() == null)) {
                    throw problem(400, "AI_TOOL_ARGUMENTS_INVALID");
                }
                var input = new NutritionModels.TemplateInput(
                    operation, at, p.name(), p.defaultMealType(),
                    p.oilLevel() == null ? NutritionModels.OilLevel.NORMAL : p.oilLevel(),
                    p.items(), p.version());
                yield p.id() == null
                    ? requireNutrition().createTemplate(ctx.user(), input)
                    : requireNutrition().updateTemplate(ctx.user(), p.id(), input);
            }
            case "nutrition_template_delete" -> {
                var p = (VersionedId) a;
                requireNutrition().deleteTemplate(ctx.user(), p.id(), new NutritionModels.Mutation(operation, at, p.version()));
                yield Map.of("deleted", p.id());
            }
            case "nutrition_template_log" -> {
                var p = (NutritionTemplateLogWrite) a;
                String tz = resolveTimeZone(p.timeZone(), ctx.timeZone());
                LocalDate date = p.mealDate() != null ? p.mealDate() : LocalDate.now(safeZone(tz));
                var input = new NutritionModels.TemplateLogInput(
                    operation, at, date, p.mealType(), p.eatenAt() == null ? at : p.eatenAt(), false);
                yield requireNutrition().logTemplate(ctx.user(), p.templateId(), input);
            }
            case "nutrition_weekly_report_action" -> {
                var p = (WeeklyReportActionWrite) a;
                var mutation = new NutritionModels.Mutation(operation, at, p.version());
                yield p.action() == WeeklyReportAction.APPLY
                    ? requireNutrition().applyWeeklyReport(ctx.user(), p.id(), mutation)
                    : requireNutrition().dismissWeeklyReport(ctx.user(), p.id(), mutation);
            }
            case "weight_save" -> {
                var p = (WeightWrite) a;
                String tz = resolveTimeZone(p.timeZone(), ctx.timeZone());
                LocalDate date = p.date() != null ? p.date() : LocalDate.now(safeZone(tz));
                var input = new NutritionModels.WeightInput(
                    operation, at, p.weightKg(), p.bodyFatPct(), p.chestCm(), p.waistCm(), p.hipCm(),
                    p.armCm(), p.thighCm(), p.notes(), p.version());
                yield requireNutrition().saveWeight(ctx.user(), date, input, tz);
            }
            case "weight_delete" -> {
                var p = (VersionedDate) a;
                requireNutrition().deleteWeight(ctx.user(), p.date(), new NutritionModels.Mutation(operation, at, p.version()));
                yield Map.of("deletedDate", p.date().toString());
            }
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
                try {
                    yield compactSession(training.command(ctx.user(), p.id(), command(p, operation, at)));
                } catch (ApiProblem ex) {
                    if ("TRAINING_VERSION_CONFLICT".equals(ex.code)) {
                        try {
                            var latest = training.session(ctx.user(), p.id());
                            ex.withDetail("当前训练版本已更新（最新 version=" + latest.version() + "），请先调用 workout_get 读取最新进度后再操作");
                        } catch (RuntimeException ignored) {
                            // keep original conflict
                        }
                    }
                    throw ex;
                }
            }
            case "workout_adjust" -> {
                var p = (Adjust) a;
                validatePatchExercises(ctx.user(), p);
                var patch = new TrainingAdjustments.Patch(p.workoutNotes(), p.updates(), p.addExercises(), p.removeExerciseIds());
                var outcome = adjustments.applyPatch(ctx.user(), p.id(), operation, at, patch);
                var result = new LinkedHashMap<String, Object>();
                result.put("workout", compactSession(outcome.session()));
                if (outcome.skippedSets() != null && !outcome.skippedSets().isEmpty()) {
                    result.put("skippedSets", outcome.skippedSets());
                }
                yield result;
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
            case NUTRITION -> "/nutrition";
            case PROGRESS -> "/progress";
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
                case NUTRITION -> "Open Nutrition";
                case PROGRESS -> "Open Progress";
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
            case NUTRITION -> "前往饮食工作台";
            case PROGRESS -> "查看进步中枢";
        };
    }

    private NutritionAgentAccess requireNutrition() {
        if (nutrition == null) {
            throw problem(503, "AI_UPSTREAM_FAILED");
        }
        return nutrition;
    }

    private TrainingStatusQueries requireTrainingStatus() {
        if (trainingStatus == null) {
            throw problem(503, "AI_UPSTREAM_FAILED");
        }
        return trainingStatus;
    }

    private static String resolveTimeZone(String requested, String fallback) {
        String candidate = requested != null && !requested.isBlank() ? requested.strip() : fallback;
        if (candidate == null || candidate.isBlank()) {
            return "Asia/Shanghai";
        }
        try {
            return ZoneId.of(candidate).getId();
        } catch (RuntimeException ignored) {
            return "Asia/Shanghai";
        }
    }

    private static ZoneId safeZone(String timeZone) {
        try {
            return ZoneId.of(timeZone);
        } catch (RuntimeException ignored) {
            return ZoneId.of("Asia/Shanghai");
        }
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

    List<String> memoryContents(UUID user, Set<String> disabledTools) {
        if (memories == null || !isAllowed("memory_list", disabledTools)) {
            return List.of();
        }
        var list = memories.list(user);
        if (list == null || list.isEmpty()) {
            return List.of();
        }
        return list.stream()
            .map(TaskModels.Memory::content)
            .filter(content -> content != null && !content.isBlank())
            .toList();
    }

    private Command command(WorkoutWrite p, UUID operation, Instant at) {
        return new Command(operation, at, p.version(), p.action(), p.setId(), p.exerciseId(), p.values(), p.exercise(), p.target(), p.notes(), p.setType(), p.rpe());
    }

    private void validateExercises(UUID user, List<PlanItemInput> items) {
        for (var item : items) {
            var exercise = exercises.detail(user, item.exerciseId());
            if (exercise.status() != Status.ACTIVE || exercise.recordType() != item.recordType()) {
                throw problem(400, "AI_TOOL_ARGUMENTS_INVALID")
                    .withDetail("动作「" + exercise.name() + "」当前不可用或 recordType 不匹配（实际为 " + exercise.recordType() + "）");
            }
        }
    }

    private void validatePatchExercises(UUID user, Adjust adjust) {
        var toCheck = new ArrayList<PlanItemInput>();
        if (adjust.addExercises() != null) {
            toCheck.addAll(adjust.addExercises());
        }
        if (adjust.updates() != null) {
            for (var patch : adjust.updates()) {
                if (patch != null && patch.replaceWith() != null) {
                    toCheck.add(patch.replaceWith());
                }
            }
        }
        if (!toCheck.isEmpty()) {
            validateExercises(user, toCheck);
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
            var description = fieldDescription(c, field.getName());
            if (description != null) {
                property.put("description", description);
            }
            properties.put(field.getName(), property);
            if (field.getType().isPrimitive() || Arrays.stream(field.getAccessor().getAnnotations()).anyMatch(a -> Set.of("NotNull", "NotBlank", "NotEmpty").contains(a.annotationType().getSimpleName()))) {
                required.add(field.getName());
            }
        }
        return Map.of("type", "object", "properties", properties, "required", required, "additionalProperties", false);
    }

    private static String fieldDescription(Class<?> owner, String field) {
        if (owner == TrainingPlanning.Draft.class) {
            return switch (field) {
                case "name" -> "训练计划主题名称（如「胸部力量」「上肢推」），严禁包含已完成、今天、待练、本周等临时状态或相对时间词";
                case "notes" -> "长期可复用的计划备注（可留空）：仅写本课定位、稳定个人条件/长期限制与通用执行原则；严禁写入特定时间、本周/短期状态、对话修改过程、第一人称提醒或重复抄录动作重量清单";
                default -> null;
            };
        }
        if (owner == PlanItemInput.class && "notes".equals(field)) {
            return "动作执行要点、发力/节奏提示或个体长期注意事项（可留空）；在计划模板中严禁写入临时状态、相对时间、新增/首次等对话修改过程或第一人称提醒";
        }
        if (owner == WeeklyPlanWrite.class || owner == WeeklyScheduleWrite.class) {
            return switch (field) {
                case "name" -> "周课表主题名称，严禁包含已完成、今天、本周等临时状态或相对时间词";
                case "notes" -> "长期可复用的周课表整体备注（可留空）：仅写分化思路、恢复节奏或稳定个人条件；严禁写入本周打卡进度、具体日期、相对时间、修改过程或第一人称提醒";
                default -> null;
            };
        }
        if (owner == WeeklyDayDraft.class || owner == ScheduleDayInput.class) {
            return switch (field) {
                case "label" -> "该日训练或休息主题标签（如「胸部」「完全休息」），严禁包含已完成、今天、待练、本周等临时状态或相对时间词";
                case "notes" -> "长期可复用的该日排期备注（可留空）；严禁写入本周已练、不重复、补记等当周临时状态、具体日期、相对时间或第一人称提醒";
                default -> null;
            };
        }
        return null;
    }

    public enum ProfileField {gender, heightCm, weightKg, trainingGoal, trainingExperience, trainingLocation, trainingLimitations}

    public enum Destination {HOME, PROFILE, ACCOUNT, AI_SETTINGS, EXERCISES, EXERCISE, PLANS, PLAN, TRAINING, WEEKLY_SCHEDULE, HISTORY, WORKOUT, MEMORIES, NUTRITION, PROGRESS}

    public enum WeeklyReportAction {APPLY, DISMISS}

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
                               @Valid Target target, @Size(max = 2000) String notes,
                               SetType setType,
                               @DecimalMin("5.0") @DecimalMax("10.0") @Digits(integer = 2, fraction = 1) BigDecimal rpe) {
    }

    public record Adjust(
        @NotNull UUID id,
        @Size(max = 2000) String workoutNotes,
        @Size(max = 50) List<TrainingAdjustments.@NotNull @Valid ExercisePatch> updates,
        @Size(max = 50) List<@NotNull @Valid PlanItemInput> addExercises,
        @Size(max = 50) List<@NotNull UUID> removeExerciseIds) {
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

    public record NutritionDailyArg(LocalDate date, @Size(max = 64) String timeZone) {
    }

    public record MonthArg(@NotBlank @Size(min = 7, max = 7) String month) {
    }

    public record MonthTimeZoneArg(@NotBlank @Size(min = 7, max = 7) String month, @Size(max = 64) String timeZone) {
    }

    public record DaysTimeZoneArg(@Min(1) @Max(365) Integer days, @Size(max = 64) String timeZone) {
    }

    public record ExerciseStatsArg(@NotNull UUID id, @Min(7) @Max(365) Integer days, @Size(max = 64) String timeZone) {
    }

    public record WeeklyReportQueryArg(Boolean latest, @Min(1) @Max(24) Integer limit, @Size(max = 64) String timeZone) {
    }

    public record NutritionProfileWrite(
        @NotNull NutritionModels.NutritionGoal goal,
        @Min(800) @Max(10000) int targetCaloriesKcal,
        @NotNull @DecimalMin("0") @DecimalMax("1000") BigDecimal targetProteinG,
        @NotNull @DecimalMin("0") @DecimalMax("2000") BigDecimal targetCarbsG,
        @NotNull @DecimalMin("0") @DecimalMax("1000") BigDecimal targetFatG,
        Boolean trainingDayBonusEnabled,
        @Min(0) long version,
        @Size(max = 64) String timeZone) {
    }

    public record NutritionMealWrite(
        UUID id,
        @NotNull LocalDate mealDate,
        @NotNull NutritionModels.MealType mealType,
        @NotBlank @Size(max = 100) String title,
        NutritionModels.OilLevel oilLevel,
        NutritionModels.NutritionConfidence confidence,
        @Size(max = 2000) String rawInputSnapshot,
        UUID workoutId,
        @NotEmpty @Size(max = 30) List<NutritionModels.@NotNull @Valid MealItemInput> items,
        @Size(max = 500) String notes,
        Instant eatenAt,
        Boolean saveAsTemplate,
        @Size(max = 100) String templateName,
        @Min(0) long version) {
    }

    public record NutritionTemplateWrite(
        UUID id,
        @NotBlank @Size(max = 100) String name,
        @NotNull NutritionModels.MealType defaultMealType,
        NutritionModels.OilLevel oilLevel,
        @NotEmpty @Size(max = 30) List<NutritionModels.@NotNull @Valid MealItemInput> items,
        @Min(0) long version) {
    }

    public record NutritionTemplateLogWrite(
        @NotNull UUID templateId,
        LocalDate mealDate,
        @NotNull NutritionModels.MealType mealType,
        Instant eatenAt,
        @Size(max = 64) String timeZone) {
    }

    public record WeeklyReportActionWrite(
        @NotNull UUID id,
        @NotNull WeeklyReportAction action,
        @Min(0) long version) {
    }

    public record WeightWrite(
        LocalDate date,
        @DecimalMin("20.0") @DecimalMax("500.0") BigDecimal weightKg,
        @DecimalMin("3.0") @DecimalMax("70.0") BigDecimal bodyFatPct,
        @DecimalMin("40.0") @DecimalMax("200.0") BigDecimal chestCm,
        @DecimalMin("35.0") @DecimalMax("200.0") BigDecimal waistCm,
        @DecimalMin("45.0") @DecimalMax("200.0") BigDecimal hipCm,
        @DecimalMin("12.0") @DecimalMax("80.0") BigDecimal armCm,
        @DecimalMin("25.0") @DecimalMax("120.0") BigDecimal thighCm,
        @Size(max = 200) String notes,
        @Min(0) long version,
        @Size(max = 64) String timeZone) {
    }

    public record VersionedDate(@NotNull LocalDate date, @Min(0) long version) {
    }

    private record Definition(String name, PermissionDomain domain, String description, boolean write, boolean alwaysEnabled, Class<?> input) {
    }
}
