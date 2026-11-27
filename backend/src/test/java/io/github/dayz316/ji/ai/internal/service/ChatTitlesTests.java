package io.github.dayz316.ji.ai.internal.service;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class ChatTitlesTests {
    @Test
    void acceptsOneShortLocalizedLineAndRemovesCommonWrapperFormatting() {
        assertEquals("深蹲训练安排", ChatTitles.title("深蹲训练安排"));
        assertEquals("深蹲训练安排", ChatTitles.title("“深蹲训练安排”。"));
        assertEquals("深蹲训练安排", ChatTitles.title("标题：**深蹲训练安排**"));
        assertEquals("5x5 力量计划", ChatTitles.title("「5x5 力量计划」"));
        assertEquals("Squat training plan", ChatTitles.title("Squat training plan"));
        assertEquals("Ab Workout Plan", ChatTitles.title("Title: **Ab Workout Plan**."));
        assertEquals("Core Session", ChatTitles.title("'Core Session'"));
        assertEquals("1-Day Ab Plan", ChatTitles.title("Session Title: \"1-Day Ab Plan\""));
    }

    @Test
    void rejectsBlankMultilineOversizedOrPunctuationOnlyOutput() {
        assertNull(ChatTitles.title(" "));
        assertNull(ChatTitles.title("第一行\n第二行"));
        assertNull(ChatTitles.title("这是一个明显超过二十个汉字的会话标题示例内容"));
        assertNull(ChatTitles.title("A remarkably long English conversation title that clearly exceeds sixty characters"));
        assertNull(ChatTitles.title("..."));
    }
}
