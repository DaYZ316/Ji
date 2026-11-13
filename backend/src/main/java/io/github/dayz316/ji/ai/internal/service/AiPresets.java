package io.github.dayz316.ji.ai.internal.service;

import java.util.*;

import static io.github.dayz316.ji.ai.internal.service.AiModels.Protocol.*;

/**
 * Built-in provider presets. They only suggest addresses and protocols; every value can be edited.
 * Model hints are limited to providers whose official documentation documents the protocol per model.
 */
public final class AiPresets {
    private static final String OPENCODE_GO_OPENAI = "https://opencode.ai/inference/go/openai/v1";
    private static final List<ModelHint> OPENCODE_GO = new ArrayList<>();
    static {
        for (var id : List.of("grok-4.7", "gpt-6-luna", "gpt-5.6-luna", "muse-spark-1.3-contributor", "muse-spark-1.2-contributor")) {
            OPENCODE_GO.add(new ModelHint(id, RESPONSES, OPENCODE_GO_OPENAI));
        }
        for (var id : List.of("glm-5.3-flash", "glm-5.3", "glm-5.2", "kimi-k3.1-pro", "kimi-k3", "kimi-k2.7-code", "longcat-2.0",
            "deepseek-v4.1-flash", "deepseek-v4-pro", "mimo-v2.6-flash", "mimo-v2.6-pro", "mimo-v2.5", "mimo-v2.5-pro",
            "minimax-m3.1-flash", "hy4", "hy4-preview", "hy3", "step-5-preview", "beam-free", "iceman-contributor-free",
            "longcat-2.5-free")) {
            OPENCODE_GO.add(new ModelHint(id, CHAT_COMPLETIONS, OPENCODE_GO_OPENAI));
        }
        for (var id : List.of("claude-haiku-5-5", "minimax-m3", "qwen3.8-max", "qwen3.8-flash", "qwen3.7-plus")) {
            OPENCODE_GO.add(new ModelHint(id, ANTHROPIC_MESSAGES, "https://opencode.ai/inference/go/anthropic/v1"));
        }
    }

    private static final List<Preset> ALL = List.of(
        new Preset("openai", "openai", "OpenAI", "https://api.openai.com/v1", CHAT_COMPLETIONS, null, List.of()),
        new Preset("anthropic", "anthropic", "Anthropic", "https://api.anthropic.com/v1", ANTHROPIC_MESSAGES, null, List.of()),
        new Preset("deepseek", "deepseek", "DeepSeek", "https://api.deepseek.com", CHAT_COMPLETIONS, null, List.of()),
        new Preset("bailian", "bailian", "阿里百炼（北京）", "https://dashscope.aliyuncs.com/compatible-mode/v1", CHAT_COMPLETIONS, null, List.of()),
        new Preset("bailian-intl", "bailian", "阿里百炼（新加坡）", "https://dashscope-intl.aliyuncs.com/compatible-mode/v1", CHAT_COMPLETIONS, null, List.of()),
        new Preset("siliconflow", "siliconflow", "硅基流动", "https://api.siliconflow.cn/v1", CHAT_COMPLETIONS, null, List.of()),
        new Preset("zhipu", "zhipu", "智谱", "https://open.bigmodel.cn/api/paas/v4", CHAT_COMPLETIONS, null, List.of()),
        new Preset("kimi", "kimi", "Kimi", "https://api.moonshot.cn/v1", CHAT_COMPLETIONS, null, List.of()),
        new Preset("kimi-intl", "kimi", "Kimi（国际）", "https://api.moonshot.ai/v1", CHAT_COMPLETIONS, null, List.of()),
        new Preset("minimax", "minimax", "MiniMax", "https://api.minimaxi.com/v1", CHAT_COMPLETIONS, null, List.of()),
        new Preset("minimax-intl", "minimax", "MiniMax（国际）", "https://api.minimax.io/v1", CHAT_COMPLETIONS, null, List.of()),
        new Preset("openrouter", "openrouter", "OpenRouter", "https://openrouter.ai/api/v1", CHAT_COMPLETIONS, null, List.of()),
        new Preset("opencode-zen", "opencode", "OpenCode Zen（按量）", "https://opencode.ai/inference/openai/v1",
            CHAT_COMPLETIONS, "https://opencode.ai/inference/v1/models", List.of()),
        new Preset("opencode-go", "opencode", "OpenCode Go（套餐）", OPENCODE_GO_OPENAI,
            CHAT_COMPLETIONS, "https://opencode.ai/inference/go/v1/models", List.copyOf(OPENCODE_GO)),
        new Preset("custom", "custom", "自定义", "", CHAT_COMPLETIONS, null, List.of())
    );

    private AiPresets() {
    }

    public static List<Preset> all() {
        return ALL;
    }

    static boolean isOpenCode(String baseUrl) {
        try {
            var uri = java.net.URI.create(baseUrl);
            return "https".equalsIgnoreCase(uri.getScheme()) && "opencode.ai".equalsIgnoreCase(uri.getHost())
                && (uri.getPort() == -1 || uri.getPort() == 443) && uri.getUserInfo() == null
                && uri.getQuery() == null && uri.getFragment() == null;
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    /**
     * Accept the known Go page and the base used by Claude Code, which appends /v1 itself.
     */
    static String apiBaseUrl(String baseUrl) {
        String base = baseUrl.strip().replaceAll("/+$", "");
        if (isOpenCode(base)) {
            var uri = java.net.URI.create(base);
            if (Set.of("/go", "/zen/go").contains(uri.getPath())) {
                return uri.resolve("/zen/go/v1").toString();
            }
        }
        return base;
    }

    static String catalogUrl(String baseUrl) {
        String base = apiBaseUrl(baseUrl);
        if (isOpenCode(base)) {
            var uri = java.net.URI.create(base);
            if (Set.of("/inference/go/openai/v1", "/inference/go/anthropic/v1").contains(uri.getPath())) {
                return uri.resolve("/inference/go/v1/models").toString();
            }
            if (Set.of("/inference/openai/v1", "/inference/anthropic/v1").contains(uri.getPath())) {
                return uri.resolve("/inference/v1/models").toString();
            }
        }
        return base + "/models";
    }

    /**
     * [1M] is a Claude Code context annotation; the catalog's API model ID has no suffix.
     */
    static String model(String baseUrl, String model) {
        String value = model.strip();
        return isOpenCode(baseUrl) ? value.replaceFirst("(?i)\\[1m\\]$", "") : value;
    }

    /**
     * A model hint applies only while the requested prefix is still the preset's own prefix.
     */
    public static Optional<ModelHint> hint(String baseUrl, String model) {
        if (model == null) {
            return Optional.empty();
        }
        for (var preset : ALL) {
            if (preset.baseUrl().isEmpty() || !sameUrl(preset.baseUrl(), baseUrl)) {
                continue;
            }
            for (var hint : preset.models()) {
                if (hint.id().equals(model)) {
                    return Optional.of(hint);
                }
            }
        }
        return Optional.empty();
    }

    public static String provider(String value) {
        if (value == null || value.isBlank()) {
            return "custom";
        }
        String provider = value.strip().toLowerCase(Locale.ROOT);
        return provider.matches("[a-z0-9][a-z0-9._-]{0,39}") ? provider : "custom";
    }

    private static boolean sameUrl(String left, String right) {
        if (right == null) {
            return false;
        }
        return left.replaceAll("/+$", "").equals(right.replaceAll("/+$", ""));
    }

    public record ModelHint(String id, AiModels.Protocol protocol, String baseUrl) {
    }

    public record Preset(String id, String provider, String name, String baseUrl, AiModels.Protocol protocol,
                         String catalogUrl, List<ModelHint> models) {
    }
}
