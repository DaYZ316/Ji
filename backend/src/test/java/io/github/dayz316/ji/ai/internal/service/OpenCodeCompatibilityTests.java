package io.github.dayz316.ji.ai.internal.service;

import org.junit.jupiter.api.Test;

import java.util.UUID;

import static io.github.dayz316.ji.ai.internal.service.AiModels.Protocol.*;
import static io.github.dayz316.ji.ai.internal.service.AiModels.Source.BUILTIN;
import static io.github.dayz316.ji.ai.internal.service.AiModels.Source.BYOK;
import static org.junit.jupiter.api.Assertions.*;

class OpenCodeCompatibilityTests {
    @Test
    void claudeCodeBaseAndGoPageResolveToTheVersionedMessagesEndpoint() {
        assertEquals("https://opencode.ai/zen/go/v1/messages",
            AiUpstream.endpoint("https://opencode.ai/zen/go", ANTHROPIC_MESSAGES));
        assertEquals("https://opencode.ai/zen/go/v1/messages",
            AiUpstream.endpoint("https://opencode.ai/go", ANTHROPIC_MESSAGES));
        assertEquals("https://opencode.ai/zen/go/v1/messages",
            AiUpstream.endpoint("https://opencode.ai/zen/go/v1/", ANTHROPIC_MESSAGES));
        assertEquals("https://opencode.ai/zen/go/v1/chat/completions",
            AiUpstream.endpoint("https://opencode.ai/go", CHAT_COMPLETIONS));
        assertEquals("https://opencode.ai/zen/go/v1/responses",
            AiUpstream.endpoint("https://opencode.ai/go", RESPONSES));
        // The official protocol prefixes stay untouched.
        assertEquals("https://opencode.ai/inference/go/anthropic/v1/messages",
            AiUpstream.endpoint("https://opencode.ai/inference/go/anthropic/v1", ANTHROPIC_MESSAGES));
        assertEquals("https://api.openai.com/v1/chat/completions",
            AiUpstream.endpoint("https://api.openai.com/v1", CHAT_COMPLETIONS));
        assertEquals("https://opencode.ai.evil.com/chat/completions",
            AiUpstream.endpoint("https://opencode.ai.evil.com", CHAT_COMPLETIONS));
    }

    @Test
    void modelCatalogKeepsTheDocumentedPrefixForEachOpenCodeSurface() {
        assertEquals("https://opencode.ai/inference/go/v1/models",
            AiPresets.catalogUrl("https://opencode.ai/inference/go/openai/v1"));
        assertEquals("https://opencode.ai/inference/go/v1/models",
            AiPresets.catalogUrl("https://opencode.ai/inference/go/anthropic/v1"));
        assertEquals("https://opencode.ai/inference/v1/models",
            AiPresets.catalogUrl("https://opencode.ai/inference/openai/v1"));
        assertEquals("https://opencode.ai/inference/v1/models",
            AiPresets.catalogUrl("https://opencode.ai/inference/anthropic/v1"));
        assertEquals("https://opencode.ai/zen/go/v1/models",
            AiPresets.catalogUrl("https://opencode.ai/zen/go"));
        assertEquals("https://opencode.ai/zen/go/v1/models",
            AiPresets.catalogUrl("https://opencode.ai/go"));
        assertEquals("https://api.openai.com/v1/models",
            AiPresets.catalogUrl("https://api.openai.com/v1"));
        assertEquals("https://opencode.ai.evil.com/models",
            AiPresets.catalogUrl("https://opencode.ai.evil.com"));
    }

    @Test
    void claudeCodeContextSuffixIsRemovedOnlyForOpenCodeModels() {
        assertEquals("deepseek-v4.1-flash",
            AiPresets.model("https://opencode.ai/zen/go/v1", "deepseek-v4.1-flash[1M]"));
        assertEquals("deepseek-v4.1-flash",
            AiPresets.model("https://opencode.ai/inference/go/openai/v1", " deepseek-v4.1-flash[1m] "));
        assertEquals("deepseek-v4.1-flash",
            AiPresets.model("https://opencode.ai/zen/go/v1", "deepseek-v4.1-flash"));
        assertEquals("prefix[1M]-suffix",
            AiPresets.model("https://opencode.ai/zen/go/v1", "prefix[1M]-suffix"));
        assertEquals("deepseek-v4.1-flash[1M]",
            AiPresets.model("https://api.deepseek.com", "deepseek-v4.1-flash[1M]"));
    }

    @Test
    void sessionIdIsStablePerConversationAndDoesNotExposeTheUser() {
        UUID user = UUID.randomUUID(), conversation = UUID.randomUUID();
        var target = new AiModels.Target(BYOK, UUID.randomUUID());
        String first = AiService.session(user, target, conversation);
        assertEquals(first, AiService.session(user, target, conversation));
        assertNotEquals(first, AiService.session(user, target, UUID.randomUUID()));
        assertNotEquals(first, AiService.session(UUID.randomUUID(), target, conversation));
        assertNotEquals(first, AiService.session(user, new AiModels.Target(BUILTIN, null), null));
        assertFalse(first.contains(user.toString()));
        assertTrue(first.matches("[0-9a-f-]{36}"));
    }
}
