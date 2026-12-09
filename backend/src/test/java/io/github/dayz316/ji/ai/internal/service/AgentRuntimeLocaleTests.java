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
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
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

    private void runWithToolCall(String userMessage, String accountLocale, AtomicReference<Locale> observedToolLocale) {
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
        when(tools.decode("exercise_search", toolCall.arguments)).thenReturn(decodedArgs);
        when(tools.write("exercise_search")).thenReturn(false);
        when(tools.read(any(), eq("exercise_search"), eq(decodedArgs))).thenAnswer(inv -> {
            observedToolLocale.set(LocaleContextHolder.getLocale());
            return Map.of("totalElements", 1, "items", List.of(Map.of("name", "杠铃卧推")));
        });

        when(ai.agentGenerate(eq(user), any(), any(), any(), anyLong(), any(), eq(task)))
            .thenReturn(new AiUpstream.AgentCompletion("已完成搜索", List.of(), 10L, 5L));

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
