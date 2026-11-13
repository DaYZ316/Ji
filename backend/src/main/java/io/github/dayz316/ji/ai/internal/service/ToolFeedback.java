package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.shared.api.ApiProblem;

import java.util.*;

/**
 * Model-facing repair contract; never includes rejected values or resource ownership details.
 */
final class ToolFeedback extends ApiProblem {
    final List<Issue> issues;
    final NextAction nextAction;

    ToolFeedback(String code, List<Issue> issues, NextAction nextAction) {
        super(400, code, "problem.ai." + code);
        this.issues = List.copyOf(issues);
        this.nextAction = nextAction;
    }

    static Issue issue(String path, String type, String reason, String expected, String repair) {
        return new Issue(path, type, reason, expected, repair);
    }

    static void check(List<Issue> issues) {
        if (!issues.isEmpty()) {
            throw new ToolFeedback("AI_TOOL_VALIDATION_FAILED", issues,
                issues.stream().anyMatch(i -> "MISSING_USER_FACT".equals(i.type())) ? NextAction.ASK_USER : NextAction.FIX_ARGUMENTS);
        }
    }

    static Map<String, Object> result(RuntimeException ex) {
        String code = ex instanceof ApiProblem p ? p.code : "AI_TOOL_ARGUMENTS_INVALID";
        List<Issue> issues;
        NextAction action;
        if (ex instanceof ToolFeedback feedback) {
            issues = feedback.issues;
            action = feedback.nextAction;
        } else if (ex instanceof AgentTools.InvalidArguments invalid) {
            issues = invalid.errors.stream().map(e -> {
                int split = e.indexOf(':');
                return issue(split < 0 ? "arguments" : e.substring(0, split), "SCHEMA", split < 0 ? e : e.substring(split + 1).strip(), "符合当前工具 parameters", "按字段约束修正；移除额外字段，不询问用户参数格式");
            }).toList();
            action = NextAction.FIX_ARGUMENTS;
        } else if (code.contains("NOT_FOUND") || code.contains("FORBIDDEN")) {
            issues = List.of(issue("id", "UNAVAILABLE", "资源不可用", "当前用户可访问的资源", "重新查询本人资源，不猜测归属"));
            action = NextAction.REFRESH_RESOURCE;
        } else if (code.contains("CONFLICT")) {
            issues = List.of(issue("version", "VERSION_CONFLICT", "资源状态或版本已变化", "最新资源版本及前值", "重新读取完整资源后保留用户变更并生成新预览"));
            action = NextAction.REFRESH_RESOURCE;
        } else if (code.contains("LIMIT")) {
            issues = List.of(issue("arguments", "CAPACITY", "已达到容量或调用上限", "当前容量以内", "保留已完成内容并停止，不重复提交"));
            action = NextAction.STOP;
        } else {
            issues = List.of(issue("arguments", code, "操作未执行", "符合工具定义和当前业务状态", "AI_TOOL_NEEDS_INPUT".equals(code) ? "核对实际值或原文依据，仅真正缺少用户信息时询问" : "检查工具定义及最新读取结果后修正"));
            action = NextAction.FIX_ARGUMENTS;
        }
        var result = new LinkedHashMap<String, Object>();
        result.put("status", "ERROR");
        result.put("code", code);
        result.put("message", issues.getFirst().reason());
        result.put("issues", issues);
        result.put("nextAction", action);
        result.put("retryable", action != NextAction.STOP);
        if (ex instanceof AgentTools.InvalidArguments invalid) {
            result.put("errors", invalid.errors);
        }
        return result;
    }

    static Set<String> fingerprints(String tool, Map<String, Object> result, tools.jackson.databind.json.JsonMapper json) {
        var keys = new HashSet<String>();
        for (var issue : json.valueToTree(result).path("issues")) {
            keys.add(tool + ":" + issue.path("path").asString() + ":" + issue.path("type").asString());
        }
        return keys;
    }

    enum NextAction {FIX_ARGUMENTS, REFRESH_RESOURCE, ASK_USER, READ_SKILL, RESEARCH, STOP}

    record Issue(String path, String type, String reason, String expected, String repair) {
    }
}
