package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.ai.internal.config.AiProperties;
import io.github.dayz316.ji.ai.internal.entity.AiPlanOperation;
import io.github.dayz316.ji.ai.internal.entity.AiPlanSession;
import io.github.dayz316.ji.ai.internal.entity.AiToolCall;
import io.github.dayz316.ji.ai.internal.mapper.AiAgentPreferenceMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiPlanOperationMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiToolCallMapper;
import io.github.dayz316.ji.identity.api.UserDirectory;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.MessageSource;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.SimpleTransactionStatus;
import tools.jackson.databind.json.JsonMapper;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class AgentRuntimeLocaleTests {
    private static final Instant NOW = Instant.parse("2026-12-08T08:00:00Z");

    private final JsonMapper json = JsonMapper.builder().build();

    @AfterEach
    void resetLocaleContext() {
        LocaleContextHolder.resetLocaleContext();
    }

    @Test
    void resolveLocaleFollowsConversationLanguageAndFallsBackToAccountLocale() {
        assertEquals(Locale.SIMPLIFIED_CHINESE, AgentRuntime.resolveLocale(List.of("帮我推荐胸部动作"), "en-US"));
        assertEquals(Locale.ENGLISH, AgentRuntime.resolveLocale(List.of("Recommend chest exercises"), "zh-CN"));
        assertEquals(Locale.ENGLISH, AgentRuntime.resolveLocale(List.of("12345"), "en-US"));
        assertEquals(Locale.ENGLISH, AgentRuntime.resolveLocale(List.of(), "en"));
        assertEquals(Locale.SIMPLIFIED_CHINESE, AgentRuntime.resolveLocale(List.of(), "zh-CN"));
        assertEquals(Locale.SIMPLIFIED_CHINESE, AgentRuntime.resolveLocale(List.of(), null));
    }

    @Test
    void processBindsSimplifiedChineseLocaleDuringChineseConversationToolReadAndRestoresPreviousLocale() {
        LocaleContextHolder.setLocale(Locale.US);
        var observedToolLocale = new AtomicReference<Locale>();
        runWithToolCall("帮我找几个胸部动作", "zh-CN", observedToolLocale);

        assertEquals(Locale.SIMPLIFIED_CHINESE, observedToolLocale.get());
        assertEquals(Locale.US, LocaleContextHolder.getLocale());
    }

    @Test
    void processBindsEnglishLocaleDuringEnglishConversationToolReadAndClearsEmptyContext() {
        LocaleContextHolder.resetLocaleContext();
        var observedToolLocale = new AtomicReference<Locale>();
        runWithToolCall("Find chest exercises", "zh-CN", observedToolLocale);

        assertEquals(Locale.ENGLISH, observedToolLocale.get());
        assertNull(LocaleContextHolder.getLocaleContext());
    }

    @Test
    void processRespectsExplicitLanguageDeclarationsDuringToolExecution() {
        var observedEnglish = new AtomicReference<Locale>();
        runWithToolCall("请用英文帮我找胸部动作", "zh-CN", observedEnglish);
        assertEquals(Locale.ENGLISH, observedEnglish.get());

        var observedChinese = new AtomicReference<Locale>();
        runWithToolCall("Please reply in Chinese, find chest exercises", "en-US", observedChinese);
        assertEquals(Locale.SIMPLIFIED_CHINESE, observedChinese.get());
    }

    @Test
    void processUsesAllowedMemoriesForAmbiguousMessageAndInjectsLanguageContext() {
        var observedToolLocale = new AtomicReference<Locale>();
        var observedMessages = new AtomicReference<List<Map<String, Object>>>();
        runWithToolCall(
            "RPE 8?",
            "en-US",
            List.of("平时请用中文沟通", "膝盖不舒服避免深蹲"),
            null,
            observedToolLocale,
            observedMessages
        );

        assertEquals(Locale.SIMPLIFIED_CHINESE, observedToolLocale.get());
        List<Map<String, Object>> sent = observedMessages.get();
        String lastSystem = String.valueOf(sent.getLast().get("content"));
        assertEquals("system", sent.getLast().get("role"));
        assertTrue(lastSystem.contains("平时请用中文沟通"));
        assertTrue(lastSystem.contains("Inferred habitual language from memories (use when current request is short/ambiguous): zh-CN"));
        assertTrue(lastSystem.contains("Account interface locale (lowest-priority fallback only"));
        assertTrue(lastSystem.contains("en-US"));
    }

    @Test
    void processIgnoresMemoriesWhenMemoryListIsDisabled() {
        var observedToolLocale = new AtomicReference<Locale>();
        var observedMessages = new AtomicReference<List<Map<String, Object>>>();
        runWithToolCall(
            "RPE 8?",
            "en-US",
            List.of("平时请用中文沟通"),
            "[\"memory_list\"]",
            observedToolLocale,
            observedMessages
        );

        assertEquals(Locale.ENGLISH, observedToolLocale.get());
        List<Map<String, Object>> sent = observedMessages.get();
        String lastSystem = String.valueOf(sent.getLast().get("content"));
        assertFalse(lastSystem.contains("平时请用中文沟通"));
        assertFalse(lastSystem.contains("Inferred habitual language from memories"));
    }

    @Test
    void processDeniesDisabledToolBeforeExecution() {
        UUID user = UUID.randomUUID();
        UUID task = UUID.randomUUID();
        UUID operation = UUID.randomUUID();
        UUID toolCallId = UUID.randomUUID();

        var planning = mock(PlanningService.class);
        var history = mock(TaskHistory.class);
        var ai = mock(AiService.class);
        var tools = mock(AgentTools.class);
        var operations = mock(AiPlanOperationMapper.class);
        var calls = mock(AiToolCallMapper.class);
        var preferences = mock(AiAgentPreferenceMapper.class);
        var users = mock(UserDirectory.class);
        var txManager = mock(PlatformTransactionManager.class);
        when(txManager.getTransaction(any())).thenReturn(new SimpleTransactionStatus());
        var chat = mock(ChatUpdates.class);
        var runHub = mock(ChatRunHub.class);
        var titles = mock(ChatTitles.class);
        var executor = mock(ExecutorService.class);
        var messages = mock(MessageSource.class);

        when(users.language(user)).thenReturn("zh-CN");
        var pref = new io.github.dayz316.ji.ai.internal.entity.AiAgentPreference();
        pref.userId = user;
        pref.disabledTools = "[\"nutrition_daily\"]";
        when(preferences.selectById(user)).thenReturn(pref);
        when(tools.isAllowed("nutrition_daily", java.util.Set.of())).thenReturn(true);
        when(tools.isAllowed("nutrition_daily", java.util.Set.of("nutrition_daily"))).thenReturn(false);

        var session = activeSession(user, task, operation);
        when(planning.owned(user, task)).thenReturn(session);
        var runState = new AgentModels.RunState(List.of(Map.of("role", "user", "content", "今天吃了什么")), 0, 0, 0L);
        var op = new AiPlanOperation();
        op.id = operation;
        op.userId = user;
        op.sessionId = task;
        op.status = 0;
        op.agentState = json.writeValueAsString(runState);
        when(operations.selectById(operation)).thenReturn(op);

        var toolCall = new AiToolCall();
        toolCall.id = toolCallId;
        toolCall.userId = user;
        toolCall.taskId = task;
        toolCall.operationId = operation;
        toolCall.callId = "call-denied";
        toolCall.sequence = 0;
        toolCall.name = "nutrition_daily";
        toolCall.arguments = "{}";
        toolCall.state = AgentModels.NEW;
        toolCall.revision = 0L;
        when(calls.selectList(any())).thenReturn(List.of(toolCall));
        when(calls.selectOne(any())).thenReturn(toolCall);
        when(ai.agentGenerate(eq(user), any(), any(), any(), anyLong(), any(), eq(task)))
            .thenReturn(new AiUpstream.AgentCompletion("餐饮读取权限未开启", List.of(), 5L, 5L));

        var runtime = new AgentRuntime(
            planning, history, ai, tools, operations, calls, preferences, users,
            Clock.fixed(NOW, ZoneOffset.UTC), json, txManager, chat, runHub, titles,
            executor, messages, new AiProperties(null, null, null, null, null, null, null, null, null));

        runtime.process(user, task, operation);

        assertEquals(AgentModels.DENIED, toolCall.state);
        verify(tools, times(0)).read(any(), eq("nutrition_daily"), any());
    }

    @Test
    void processUsesAccountLocaleForFailureMessageAndRestoresLocaleOnError() {
        LocaleContextHolder.setLocale(Locale.US);

        UUID user = UUID.randomUUID();
        UUID task = UUID.randomUUID();
        UUID operation = UUID.randomUUID();

        var planning = mock(PlanningService.class);
        var history = mock(TaskHistory.class);
        var ai = mock(AiService.class);
        var tools = mock(AgentTools.class);
        var operations = mock(AiPlanOperationMapper.class);
        var calls = mock(AiToolCallMapper.class);
        var preferences = mock(AiAgentPreferenceMapper.class);
        var users = mock(UserDirectory.class);
        var txManager = mock(PlatformTransactionManager.class);
        when(txManager.getTransaction(any())).thenReturn(new SimpleTransactionStatus());
        var chat = mock(ChatUpdates.class);
        var runHub = mock(ChatRunHub.class);
        var titles = mock(ChatTitles.class);
        var executor = mock(ExecutorService.class);
        var messages = mock(MessageSource.class);

        when(users.language(user)).thenReturn("zh-CN");
        var op = new AiPlanOperation();
        op.id = operation;
        op.userId = user;
        op.sessionId = task;
        op.status = 0;
        when(operations.selectById(operation)).thenReturn(op);
        var session = activeSession(user, task, operation);
        when(planning.owned(user, task)).thenReturn(session);

        var observedMessageLocale = new AtomicReference<Locale>();
        when(messages.getMessage(any(), any(), any(Locale.class))).thenAnswer(inv -> {
            observedMessageLocale.set(inv.getArgument(2));
            return "请求无效";
        });

        var runtime = new AgentRuntime(
            planning, history, ai, tools, operations, calls, preferences, users,
            Clock.fixed(NOW, ZoneOffset.UTC), json, txManager, chat, runHub, titles,
            executor, messages, new AiProperties(null, null, null, null, null, null, null, null, null));

        runtime.process(user, task, operation);

        assertEquals(Locale.SIMPLIFIED_CHINESE, observedMessageLocale.get());
        assertEquals(Locale.US, LocaleContextHolder.getLocale());
    }

    @Test
    void listBatchLocalizesOfficialExercisesAcrossToolCalls() {
        UUID user = UUID.randomUUID();
        UUID task = UUID.randomUUID();
        UUID ex1 = UUID.randomUUID();
        UUID ex2 = UUID.randomUUID();

        var planning = mock(PlanningService.class);
        var history = mock(TaskHistory.class);
        var ai = mock(AiService.class);
        var tools = mock(AgentTools.class);
        var operations = mock(AiPlanOperationMapper.class);
        var calls = mock(AiToolCallMapper.class);
        var preferences = mock(AiAgentPreferenceMapper.class);
        var users = mock(UserDirectory.class);
        var txManager = mock(PlatformTransactionManager.class);
        var chat = mock(ChatUpdates.class);
        var runHub = mock(ChatRunHub.class);
        var titles = mock(ChatTitles.class);
        var executor = mock(ExecutorService.class);
        var messages = mock(MessageSource.class);

        when(planning.owned(user, task)).thenReturn(activeSession(user, task, UUID.randomUUID()));

        var c1 = new AiToolCall();
        c1.id = UUID.randomUUID();
        c1.operationId = UUID.randomUUID();
        c1.name = "plan_get";
        c1.state = AgentModels.SUCCEEDED;
        c1.revision = 1L;
        c1.createdAt = NOW;
        c1.result = json.writeValueAsString(Map.of(
            "status", "SUCCEEDED",
            "data", Map.of(
                "plan", Map.of("name", "核心训练", "exercises", List.of(Map.of("exerciseId", ex1.toString(), "name", "Dead Bug"))),
                "pagination", Map.of("page", 0, "size", 10, "totalElements", 1, "totalPages", 1))));

        var c2 = new AiToolCall();
        c2.id = UUID.randomUUID();
        c2.operationId = UUID.randomUUID();
        c2.name = "exercise_get";
        c2.state = AgentModels.SUCCEEDED;
        c2.revision = 1L;
        c2.createdAt = NOW.plusSeconds(1);
        c2.result = json.writeValueAsString(Map.of(
            "status", "SUCCEEDED",
            "data", Map.of("id", ex2.toString(), "name", "Plank", "category", "STRENGTH")));

        when(calls.selectList(any())).thenReturn(List.of(c1, c2));
        when(tools.localizedOfficialExerciseNames(anyCollection())).thenReturn(Map.of(ex1, "死虫式", ex2, "平板支撑"));

        var runtime = new AgentRuntime(
            planning, history, ai, tools, operations, calls, preferences, users,
            Clock.fixed(NOW, ZoneOffset.UTC), json, txManager, chat, runHub, titles,
            executor, messages, new AiProperties(null, null, null, null, null, null, null, null, null));

        var views = runtime.list(user, task);
        assertEquals(2, views.size());
        verify(tools, times(1)).localizedOfficialExerciseNames(anyCollection());
        @SuppressWarnings("unchecked")
        var data1 = (Map<String, Object>) ((Map<String, Object>) views.get(0).result()).get("data");
        assertEquals(List.of("死虫式"), data1.get("exercises"));
        @SuppressWarnings("unchecked")
        var data2 = (Map<String, Object>) ((Map<String, Object>) views.get(1).result()).get("data");
        assertEquals("平板支撑", data2.get("name"));
    }

    private void runWithToolCall(String userMessage, String accountLocale, AtomicReference<Locale> observedToolLocale) {
        runWithToolCall(userMessage, accountLocale, List.of(), null, observedToolLocale, new AtomicReference<>());
    }

    private void runWithToolCall(String userMessage, String accountLocale, List<String> userMemories,
                                 String disabledToolsJson, AtomicReference<Locale> observedToolLocale,
                                 AtomicReference<List<Map<String, Object>>> observedMessages) {
        UUID user = UUID.randomUUID();
        UUID task = UUID.randomUUID();
        UUID operation = UUID.randomUUID();
        UUID toolCallId = UUID.randomUUID();

        var planning = mock(PlanningService.class);
        var history = mock(TaskHistory.class);
        var ai = mock(AiService.class);
        var tools = mock(AgentTools.class);
        var operations = mock(AiPlanOperationMapper.class);
        var calls = mock(AiToolCallMapper.class);
        var preferences = mock(AiAgentPreferenceMapper.class);
        var users = mock(UserDirectory.class);
        var txManager = mock(PlatformTransactionManager.class);
        when(txManager.getTransaction(any())).thenReturn(new SimpleTransactionStatus());
        var chat = mock(ChatUpdates.class);
        var runHub = mock(ChatRunHub.class);
        var titles = mock(ChatTitles.class);
        var executor = mock(ExecutorService.class);
        var messages = mock(MessageSource.class);

        when(users.language(user)).thenReturn(accountLocale);
        if (disabledToolsJson != null) {
            var pref = new io.github.dayz316.ji.ai.internal.entity.AiAgentPreference();
            pref.userId = user;
            pref.disabledTools = disabledToolsJson;
            when(preferences.selectById(user)).thenReturn(pref);
        }
        when(tools.isAllowed(eq("memory_list"), any())).thenAnswer(inv -> {
            java.util.Set<String> disabled = inv.getArgument(1);
            return disabled == null || !disabled.contains("memory_list");
        });
        when(tools.memoryContents(eq(user), any())).thenAnswer(inv -> {
            java.util.Set<String> disabled = inv.getArgument(1);
            if (disabled != null && disabled.contains("memory_list")) {
                return List.of();
            }
            return userMemories;
        });

        var session = activeSession(user, task, operation);
        when(planning.owned(user, task)).thenReturn(session);

        var runState = new AgentModels.RunState(
            List.of(Map.of("role", "user", "content", userMessage)),
            0, 0, 0L);
        var op = new AiPlanOperation();
        op.id = operation;
        op.userId = user;
        op.sessionId = task;
        op.status = 0;
        op.agentState = json.writeValueAsString(runState);
        when(operations.selectById(operation)).thenReturn(op);

        var toolCall = new AiToolCall();
        toolCall.id = toolCallId;
        toolCall.userId = user;
        toolCall.taskId = task;
        toolCall.operationId = operation;
        toolCall.callId = "call-1";
        toolCall.sequence = 0;
        toolCall.name = "exercise_search";
        toolCall.arguments = "{\"muscle\":\"CHEST\"}";
        toolCall.state = AgentModels.NEW;
        toolCall.revision = 0L;
        when(calls.selectList(any())).thenReturn(List.of(toolCall));
        when(calls.selectOne(any())).thenReturn(toolCall);

        var decodedArgs = new Object();
        when(tools.isAllowed(eq("exercise_search"), any())).thenReturn(true);
        when(tools.decode("exercise_search", toolCall.arguments)).thenReturn(decodedArgs);
        when(tools.write("exercise_search")).thenReturn(false);
        when(tools.read(any(), eq("exercise_search"), eq(decodedArgs))).thenAnswer(inv -> {
            observedToolLocale.set(LocaleContextHolder.getLocale());
            return Map.of("totalElements", 1, "items", List.of(Map.of("name", "杠铃卧推")));
        });

        when(ai.agentGenerate(eq(user), any(), any(), any(), anyLong(), any(), eq(task)))
            .thenAnswer(inv -> {
                observedMessages.set(inv.getArgument(2));
                return new AiUpstream.AgentCompletion("已完成搜索", List.of(), 10L, 5L);
            });

        var runtime = new AgentRuntime(
            planning, history, ai, tools, operations, calls, preferences, users,
            Clock.fixed(NOW, ZoneOffset.UTC), json, txManager, chat, runHub, titles,
            executor, messages, new AiProperties(null, null, null, null, null, null, null, null, null));

        runtime.process(user, task, operation);
    }

    private static AiPlanSession activeSession(UUID user, UUID task, UUID operation) {
        var session = new AiPlanSession();
        session.id = task;
        session.userId = user;
        session.status = 0;
        session.version = 1L;
        session.processingOperationId = operation;
        session.processingUntil = NOW.plusSeconds(60);
        return session;
    }
}
