package io.github.dayz316.ji.ai.internal.service;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Locale;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ConversationLanguageTests {

    @Test
    void explicitDeclarationOverridesMessageScriptAndRespectsNegationAndOrder() {
        assertEquals(Locale.ENGLISH, ConversationLanguage.resolveLocale(
            List.of("请用英文帮我找胸部动作"), List.of(), "zh-CN"));
        assertEquals(Locale.SIMPLIFIED_CHINESE, ConversationLanguage.resolveLocale(
            List.of("Please reply in Chinese, find chest exercises"), List.of(), "en-US"));
        assertEquals(Locale.SIMPLIFIED_CHINESE, ConversationLanguage.resolveLocale(
            List.of("不要用英文回答，请用中文回复"), List.of(), "en-US"));
        assertEquals(Locale.ENGLISH, ConversationLanguage.resolveLocale(
            List.of("我平时用中文，但这次请用英文回答"), List.of(), "zh-CN"));
        assertEquals(Locale.SIMPLIFIED_CHINESE, ConversationLanguage.resolveLocale(
            List.of("Don't reply in English, reply in Chinese"), List.of(), "en-US"));
    }

    @Test
    void translationAndLookupQuestionsDoNotTriggerLanguageSwitch() {
        assertEquals(Locale.SIMPLIFIED_CHINESE, ConversationLanguage.resolveLocale(
            List.of("深蹲用英文怎么说"), List.of(), "en-US"));
        assertEquals(Locale.ENGLISH, ConversationLanguage.resolveLocale(
            List.of("How do you say 卧推 in English?"), List.of(), "zh-CN"));
        assertEquals(Locale.ENGLISH, ConversationLanguage.resolveLocale(
            List.of("What is 杠铃卧推 in Chinese?"), List.of(), "zh-CN"));
    }

    @Test
    void mixedScriptMessagesFollowPrimaryLanguageAndIgnoreIsolatedTerms() {
        assertEquals(Locale.SIMPLIFIED_CHINESE, ConversationLanguage.resolveLocale(
            List.of("帮我把 bench press 换成 dumbbell incline press"), List.of(), "en-US"));
        assertEquals(Locale.SIMPLIFIED_CHINESE, ConversationLanguage.resolveLocale(
            List.of("incline dumbbell bench press 怎么做"), List.of(), "en-US"));
        assertEquals(Locale.ENGLISH, ConversationLanguage.resolveLocale(
            List.of("Can you add 杠铃卧推 to my chest workout plan?"), List.of(), "zh-CN"));
    }

    @Test
    void shortOrAmbiguousMessagesInheritContextThenMemoriesThenAccountLocale() {
        // Context takes precedence over memories and account locale
        assertEquals(Locale.ENGLISH, ConversationLanguage.resolveLocale(
            List.of("Recommend a chest routine", "ok"),
            List.of("用户习惯用中文交流"),
            "zh-CN"));
        assertEquals(Locale.SIMPLIFIED_CHINESE, ConversationLanguage.resolveLocale(
            List.of("帮我安排练胸计划", "RPE 8"),
            List.of("User prefers English responses"),
            "en-US"));

        // First-turn ambiguous message falls back to explicit memory preference, then habitual memory language
        assertEquals(Locale.SIMPLIFIED_CHINESE, ConversationLanguage.resolveLocale(
            List.of("RPE 8?"),
            List.of("平时请用中文沟通", "User prefers concise feedback"),
            "en-US"));
        assertEquals(Locale.SIMPLIFIED_CHINESE, ConversationLanguage.resolveLocale(
            List.of("12345"),
            List.of("膝盖不舒服，避免深蹲", "周一练胸，周三练背"),
            "en-US"));
        assertEquals(Locale.ENGLISH, ConversationLanguage.resolveLocale(
            List.of("ok"),
            List.of("Prefers morning workouts", "Avoid heavy overhead press"),
            "zh-CN"));

        // Explicit current request still overrides habitual memories and account locale
        assertEquals(Locale.ENGLISH, ConversationLanguage.resolveLocale(
            List.of("Build me a 3-day push pull legs split"),
            List.of("膝盖不舒服，避免深蹲", "周一练胸，周三练背"),
            "zh-CN"));

        // Empty memories and ambiguous request fall back to account locale
        assertEquals(Locale.ENGLISH, ConversationLanguage.resolveLocale(
            List.of("ok"),
            List.of(),
            "en-US"));
        assertEquals(Locale.SIMPLIFIED_CHINESE, ConversationLanguage.resolveLocale(
            List.of("PR"),
            List.of(),
            "zh-CN"));
    }

    @Test
    void inferHabitualLanguageDetectsScriptsAndBreaksTiesByLatestMemory() {
        assertNull(ConversationLanguage.inferHabitualLanguage(List.of()));
        assertEquals("zh-CN", ConversationLanguage.inferHabitualLanguage(
            List.of("每周练四次", "喜欢哑铃", "Prefer morning sessions")));
        assertEquals("en", ConversationLanguage.inferHabitualLanguage(
            List.of("Prefer morning sessions", "每周练四次")));
        assertEquals("ja", ConversationLanguage.inferHabitualLanguage(
            List.of("筋トレのメニューが好きです", "毎朝走る")));
        assertEquals("ko", ConversationLanguage.inferHabitualLanguage(
            List.of("아침 운동을 선호합니다")));
    }

    @Test
    void outputInstructionIncludesPriorityRulesSanitizedMemorySnippetsAndFallbackLocale() {
        String longMemory = "请平时用中文\n回答，并保持" + "简".repeat(200);
        String instruction = ConversationLanguage.outputInstruction(
            List.of(longMemory, "膝盖不舒服，避免大重量深蹲", "Prefer concise sets"),
            "en-US");

        assertTrue(instruction.contains("Explicit language declaration wins"));
        assertTrue(instruction.contains("若用户明确声明目标语种"));
        assertTrue(instruction.contains("Memory language preferences"));
        assertTrue(instruction.contains("请平时用中文 回答，并保持"));
        assertFalse(instruction.contains("请平时用中文\n回答"));
        assertTrue(instruction.contains("Inferred habitual language from memories"));
        assertTrue(instruction.contains("zh-CN"));
        assertTrue(instruction.contains("Account interface locale (lowest-priority fallback only"));
        assertTrue(instruction.contains("en-US"));
    }
}
