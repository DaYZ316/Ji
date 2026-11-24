package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.training.api.TrainingPlanning;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.*;

import static io.github.dayz316.ji.ai.internal.service.ToolFeedback.Issue;
import static io.github.dayz316.ji.ai.internal.service.ToolFeedback.issue;
import static io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import static io.github.dayz316.ji.training.api.TrainingModels.PlanItemInput;

public final class PrescriptionRules {
    static final Map<String, String> DEFAULTS = Map.of("time", "暂按30分钟", "experience", "暂按入门经验，采用保守安排", "equipment", "暂按无需额外器械");

    static List<Condition> conditions(PlanningModels.Assessment input, AgentModels.Context ctx, Map<String, PlanningModels.Fact> profile, List<Issue> issues) {
        var grounded = PlanningRules.grounded(input, ctx.userMessages(), profile);
        var result = new ArrayList<Condition>();
        input.facts().forEach((key, fact) -> {
            if (!PlanningRules.KEYS.contains(key)) {
                issues.add(issue("conditions.facts." + key, "SCHEMA", "不支持的条件键", "goal/experience/time/equipment/limitations/load", "部位并入 goal；移除额外键"));
            } else if (!grounded.facts().containsKey(key)) {
                issues.add(issue("conditions.facts." + key + ".evidence", "UNGROUNDED_EVIDENCE", "引用并非连续用户原文或对应资料字段", "真实连续原文；未提供的非关键事实可省略", "从已有消息修正引用；不要拼接或伪造默认值来源"));
            }
        });
        for (var key : PlanningRules.REQUIRED) {
            var fact = grounded.facts().get(key);
            if (fact != null) {
                result.add(new Condition(key, fact.value(), fact.equals(profile.get(key)) ? "PROFILE" : "USER", fact.evidence()));
            } else if (DEFAULTS.containsKey(key)) {
                result.add(new Condition(key, DEFAULTS.get(key), "DEFAULT", null));
            } else if (!input.facts().containsKey(key)) {
                issues.add(issue("conditions.facts." + key, "MISSING_USER_FACT", "goal".equals(key) ? "无法判断本次目标" : "限制情况未知", PlanningRules.LABELS.get(key), "先复用本轮回答和 profile_get；确实未知再调用 ask_user"));
            }
        }
        if (!input.questions().isEmpty()) {
            issues.add(issue("conditions.questions", "UNRESOLVED_QUESTIONS", "仍有未解决的问题", "预览前 questions 为空", "已回答的条件移入 facts 并清空问题；未回答则 ask_user"));
        }
        if (grounded.facts().containsKey("equipment") && !PlanningRules.ready(new PlanningModels.Assessment(
            mergedForReadiness(grounded.facts()), List.of(), input.muscles(), grounded.equipment(), input.exerciseNames()))) {
            issues.add(issue("conditions.equipment", "EQUIPMENT_CONSTRAINT", "器械条件与过滤条件未对齐", "明确受限器械对应枚举", "按已知器械设置 equipment，不放宽限制"));
        }
        return result;
    }

    private static Map<String, PlanningModels.Fact> mergedForReadiness(Map<String, PlanningModels.Fact> facts) {
        var all = new HashMap<>(facts);
        for (var key : PlanningRules.REQUIRED) {
            all.putIfAbsent(key, new PlanningModels.Fact("暂定", "暂定"));
        }
        return all;
    }

    static List<LoadPolicy> loads(AgentModels.Context ctx, List<PlanItemInput> items, List<LoadPolicy> supplied,
                                  PlanningModels.Fact legacy, List<TrainingPlanning.HistoryEntry> history, List<Issue> issues) {
        return loads(ctx, items, supplied, legacy, history, "", issues);
    }

    static List<LoadPolicy> loads(AgentModels.Context ctx, List<PlanItemInput> items, List<LoadPolicy> supplied,
                                  PlanningModels.Fact legacy, List<TrainingPlanning.HistoryEntry> history,
                                  String pathPrefix, List<Issue> issues) {
        String prefix = pathPrefix == null ? "" : pathPrefix;
        var policies = new HashMap<Integer, LoadPolicy>();
        if (supplied != null) {
            for (var policy : supplied) {
                if (policy.exerciseIndex() >= items.size() || policies.putIfAbsent(policy.exerciseIndex(), policy) != null) {
                    issues.add(issue(prefix + "loadPolicies", "EXERCISE_INDEX", "动作索引不存在或重复", "每个动作最多一个，从0开始", "按 draft.exercises 的顺序重建索引"));
                }
            }
        }
        var resolved = new ArrayList<LoadPolicy>();
        for (int i = 0; i < items.size(); i++) {
            var item = items.get(i);
            if (!weighted(item.recordType())) {
                continue;
            }
            var policy = policies.get(i);
            String path = prefix + "loadPolicies[" + i + "]";
            var weights = item.sets().stream().map(s -> s.values() == null ? null : s.values().weight()).toList();
            if (policy == null) {
                if (weights.stream().allMatch(Objects::isNull)) {
                    policy = calibration(i);
                } else if (legacy != null && "PROVIDED".equals(legacy.value())) {
                    policy = new LoadPolicy(i, LoadMode.USER_PROVIDED, legacy.evidence(), null, null, null, null);
                } else {
                    issues.add(issue(path, "LOAD_SOURCE", "第" + (i + 1) + "个动作缺少重量来源", "USER_PROVIDED、HISTORY_REFERENCE 或 SELF_SELECT", "有用户重量则引用原文；没有同动作历史则清空公斤值并改用 SELF_SELECT"));
                    continue;
                }
            }
            if (policy.mode() == LoadMode.SELF_SELECT) {
                if (weights.stream().anyMatch(Objects::nonNull)) {
                    issues.add(issue(prefix + "draft.exercises[" + i + "].sets", "SELF_SELECT_WEIGHT", "试重模式不能保存猜测公斤值", "所有 weight 为 null", "保留次数等目标，将重量设为 null"));
                }
                if (blank(policy.steps()) || blank(policy.intensity()) || blank(policy.adjustment())) {
                    issues.add(issue(path, "CALIBRATION_MISSING", "试重说明不完整", "steps、intensity、adjustment 均有内容", "提供热身试重步骤、强度目标和加减负荷方法"));
                } else if (policy.steps().length() + policy.intensity().length() + policy.adjustment().length() > 850) {
                    issues.add(issue(path, "CALIBRATION_TOO_LONG", "试重说明过长", "三项合计不超过850字", "精简为可执行的热身、余力目标和调整方法"));
                }
            } else if (policy.mode() == LoadMode.USER_PROVIDED) {
                String evidence = policy.evidence();
                if (blank(evidence) || ctx.userMessages().stream().noneMatch(m -> m.contains(evidence)) || weights.stream().anyMatch(w -> w == null || !containsNumber(evidence, w))) {
                    issues.add(issue(path + ".evidence", "LOAD_EVIDENCE", "目标重量没有逐字用户依据", "每组非空重量均出现在引用中", "修正用户已给重量或改为 SELF_SELECT；不要让用户处理参数格式"));
                }
            } else {
                UUID historyId = policy.historyId();
                var reference = history.stream().filter(h -> h.id().equals(historyId)).flatMap(h -> h.exercises().stream())
                    .filter(e -> e.exerciseId().equals(item.exerciseId()) && e.recordType() == item.recordType() && e.completedSets() > 0 && e.latestActual() != null && e.latestActual().weight() != null).toList();
                if (reference.isEmpty() || weights.stream().anyMatch(w -> w == null || reference.stream().noneMatch(e -> e.latestActual().weight().compareTo(w) == 0))) {
                    issues.add(issue(path + ".historyId", "HISTORY_MISMATCH", "找不到相同动作和记录类型的真实历史重量", "已查询历史的最近实际重量", "调用 workout_reference；核对动作ID、类型和历史ID；无适用历史则 SELF_SELECT"));
                }
            }
            resolved.add(policy);
        }
        return List.copyOf(resolved);
    }

    static LoadPolicy calibration(int index) {
        return new LoadPolicy(index, LoadMode.SELF_SELECT, null, null,
            "先以轻负荷或较高辅助量热身，少量重复试做；动作稳定后再逐步试到目标次数。",
            "以动作可控、约保留2至3次余力作为保守起点，勿强行完成；余力估计可能不准。",
            "若无法稳定完成目标次数，减小负荷；明显轻松则下一组小幅增加。辅助动作增加辅助量会更轻松。出现疼痛停止该动作。");
    }

    static TrainingPlanning.Draft annotate(TrainingPlanning.Draft draft, List<LoadPolicy> policies) {
        var items = new ArrayList<>(draft.exercises());
        for (var p : policies) {
            var item = items.get(p.exerciseIndex());
            items.set(p.exerciseIndex(), new PlanItemInput(item.exerciseId(), item.recordType(), item.restSeconds(), notes(item, p), item.sets()));
        }
        return new TrainingPlanning.Draft(draft.name(), draft.notes(), List.copyOf(items));
    }

    private static String notes(PlanItemInput item, LoadPolicy policy) {
        String guidance = policy.mode() == LoadMode.SELF_SELECT ? "训练时试重。" + policy.steps() + " " + policy.intensity() + " " + policy.adjustment() : policy.mode() == LoadMode.HISTORY_REFERENCE ? "重量为同动作历史参考，非本次实际完成值。" : "重量由用户提供，非本次实际完成值。";
        String notes = Objects.toString(item.notes(), "");
        if (!notes.contains(guidance)) {
            notes = (notes.isBlank() ? "" : notes + "\n") + guidance;
        }
        if (notes.length() > 1000) {
            notes = notes.substring(0, Math.max(0, 999 - guidance.length())) + "\n" + guidance;
        }
        return notes;
    }

    static boolean containsNumber(String text, BigDecimal number) {
        return text != null && java.util.regex.Pattern.compile("(?<![0-9.])" + java.util.regex.Pattern.quote(number.stripTrailingZeros().toPlainString()) + "(?:\\.0+)?(?![0-9.])").matcher(text).find();
    }

    static boolean weighted(RecordType type) {
        return Set.of(RecordType.WEIGHT_REPS, RecordType.WEIGHT_DURATION, RecordType.ASSISTED_REPS).contains(type);
    }

    private static boolean blank(String value) {
        return value == null || value.isBlank();
    }

    enum LoadMode {USER_PROVIDED, HISTORY_REFERENCE, SELF_SELECT}

    public record LoadPolicy(@Min(0) @Max(49) int exerciseIndex, @NotNull LoadMode mode,
                      @Size(max = 1000) String evidence, UUID historyId,
                      @Size(max = 500) String steps, @Size(max = 300) String intensity,
                      @Size(max = 500) String adjustment) {
    }

    record Condition(String key, String value, String source, String evidence) {
    }

    record Advice(List<Condition> conditions, List<LoadPolicy> loadPolicies, String version,
                  List<ResearchModels.Claim> claims) {
        Advice(List<Condition> conditions, List<LoadPolicy> loadPolicies, String version) {
            this(conditions, loadPolicies, version, List.of());
        }
    }
}
