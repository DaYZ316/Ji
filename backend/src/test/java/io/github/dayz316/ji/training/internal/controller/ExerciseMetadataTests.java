package io.github.dayz316.ji.training.internal.controller;

import org.junit.jupiter.api.Test;
import org.springframework.context.support.ResourceBundleMessageSource;
import org.springframework.mock.web.MockHttpServletResponse;

import java.util.Locale;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotSame;
import static org.junit.jupiter.api.Assertions.assertSame;

class ExerciseMetadataTests {
    @Test
    void metadataUsesRequestedLanguageAndDeclaresResponseHeaders() {
        var messages = new ResourceBundleMessageSource();
        messages.setBasename("messages");
        messages.setDefaultEncoding("UTF-8");
        messages.setFallbackToSystemLocale(false);
        var controller = new ExercisesController(null, messages);
        var englishResponse = new MockHttpServletResponse();
        var english = controller.metadata(Locale.ENGLISH, englishResponse);
        assertEquals("Chest", english.muscles().get("CHEST"));
        assertEquals("Dumbbell", english.equipment().get("DUMBBELL"));
        assertEquals("Strength", english.categories().get("STRENGTH"));
        assertEquals("Duration", english.recordTypes().get("DURATION"));
        assertEquals("en", englishResponse.getHeader("Content-Language"));
        assertEquals("Accept-Language", englishResponse.getHeader("Vary"));

        var englishRepeatResponse = new MockHttpServletResponse();
        var englishRepeat = controller.metadata(Locale.US, englishRepeatResponse);
        assertSame(english, englishRepeat);
        assertEquals("en", englishRepeatResponse.getHeader("Content-Language"));
        assertEquals("Accept-Language", englishRepeatResponse.getHeader("Vary"));

        var chineseResponse = new MockHttpServletResponse();
        var chinese = controller.metadata(Locale.SIMPLIFIED_CHINESE, chineseResponse);
        assertNotSame(english, chinese);
        assertEquals("胸部", chinese.muscles().get("CHEST"));
        assertEquals("哑铃", chinese.equipment().get("DUMBBELL"));
        assertEquals("zh-CN", chineseResponse.getHeader("Content-Language"));
    }
}
