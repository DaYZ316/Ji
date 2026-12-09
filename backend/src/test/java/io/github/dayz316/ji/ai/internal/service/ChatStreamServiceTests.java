package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.ai.internal.config.AiSseLimits;
import io.github.dayz316.ji.ai.internal.mapper.AiTaskEntryMapper;
import io.github.dayz316.ji.support.TestConfig;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.Executors;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.asyncDispatch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class ChatStreamServiceTests {
    private final JsonMapper json = JsonMapper.builder().build();

    @AfterEach
    void resetLocaleContext() {
        LocaleContextHolder.resetLocaleContext();
    }

    private static TaskModels.Task task(UUID taskId, long version, String title, boolean titlePending,
                                        boolean processing, UUID opId, Instant now) {
        return new TaskModels.Task(taskId, version, TaskModels.TaskType.AGENT, title, "OPEN",
            processing ? "GENERATING" : "ANSWERED", null, null, null, null, null, null, null, null, null,
            List.of(), "", processing, false, processing ? opId : null, opId, null, now,
            AgentModels.Trust.TRUSTED, true, titlePending, null);
    }

    @Test
    void buildSnapshotMergesLiveStreamingEntryAndToolsWithDatabaseState() throws Exception {
        UUID user = UUID.randomUUID();
        UUID taskId = UUID.randomUUID();
        UUID opId = UUID.randomUUID();
        UUID entryId = UUID.randomUUID();
        UUID toolId = UUID.randomUUID();
        Instant now = Instant.now();

        var mapper = mock(AiTaskEntryMapper.class);
        try (var hub = new ChatRunHub(mapper, json);
             var limits = new AiSseLimits(TestConfig.properties(TestConfig.stream(false, "", "")));
             var workers = Executors.newVirtualThreadPerTaskExecutor()) {
            var taskService = mock(TaskService.class);
            var agent = mock(AgentRuntime.class);

            var current = task(taskId, 2L, "深蹲计划", false, true, opId, now);
            var userEntry = new TaskModels.Entry(UUID.randomUUID(), "USER", "帮我制定计划", now.minusSeconds(2), opId, TaskModels.Feedback.NONE);
            when(taskService.get(user, taskId)).thenReturn(current);
            when(taskService.entries(user, taskId, 0)).thenReturn(new TaskModels.Slice<>(List.of(userEntry), 0, 1, 1));
            when(agent.list(user, taskId)).thenReturn(List.of());

            hub.startRun(user, taskId, opId);
            hub.openEntry(user, taskId, opId, entryId, now);
            hub.appendReasoning(taskId, opId, entryId, "分析动作", "THINKING");
            hub.appendText(taskId, opId, entryId, "这是实时生成中的回复");
            hub.publishToolStart(taskId, opId, new AgentModels.ToolView(
                toolId, opId, "navigate", Map.of("page", "TRAINING"), Map.of(),
                Map.of("destination", "/training", "label", "查看训练页"), "SUCCEEDED", 1L, now, entryId));

            var service = new ChatStreamService(hub, taskService, agent, limits,
                TestConfig.properties(TestConfig.stream(false, "", "")), workers);

            var snap = service.buildSnapshot(user, taskId);
            assertTrue(snap.liveActive());
            assertTrue(snap.seq() > 0);
            @SuppressWarnings("unchecked")
            var entries = (List<TaskModels.Entry>) snap.payload().get("entries");
            assertEquals(2, entries.size());
            assertEquals(entryId, entries.getFirst().id());
            @SuppressWarnings("unchecked")
            var content = (Map<String, Object>) entries.getFirst().content();
            assertEquals("这是实时生成中的回复", content.get("rationale"));
            assertEquals("STREAMING", content.get("streamState"));
            assertNotNull(content.get("reasoning"));
            @SuppressWarnings("unchecked")
            var tools = (List<AgentModels.ToolView>) snap.payload().get("tools");
            assertEquals(1, tools.size());
            assertEquals(toolId, tools.getFirst().id());
        }
    }

    @Test
    void openDeliversInitialSnapshotThenLiveDeltasResyncAndTerminalEvents() throws Exception {
        UUID user = UUID.randomUUID();
        UUID taskId = UUID.randomUUID();
        UUID opId = UUID.randomUUID();
        UUID entryId = UUID.randomUUID();
        Instant now = Instant.now();

        var mapper = mock(AiTaskEntryMapper.class);
        try (var hub = new ChatRunHub(mapper, json);
             var limits = new AiSseLimits(TestConfig.properties(TestConfig.stream(false, "", "")));
             var workers = Executors.newVirtualThreadPerTaskExecutor()) {
            var taskService = mock(TaskService.class);
            var agent = mock(AgentRuntime.class);

            var snapshotCalls = new java.util.concurrent.atomic.AtomicInteger();
            var current = task(taskId, 1L, "新对话", true, true, opId, now);
            when(taskService.get(user, taskId)).thenReturn(current);
            when(taskService.entries(user, taskId, 0)).thenReturn(new TaskModels.Slice<>(List.of(), 0, 1, 0));
            when(agent.list(user, taskId)).thenAnswer(inv -> {
                snapshotCalls.incrementAndGet();
                return List.of();
            });

            var service = new ChatStreamService(hub, taskService, agent, limits,
                TestConfig.properties(TestConfig.stream(false, "", "")), workers);

            @RestController
            class StreamController {
                @GetMapping("/test-stream")
                SseEmitter stream() {
                    return service.open(user, taskId);
                }
            }

            var mockMvc = MockMvcBuilders.standaloneSetup(new StreamController()).build();
            MvcResult started = mockMvc.perform(get("/test-stream"))
                .andExpect(request().asyncStarted())
                .andReturn();

            await(() -> snapshotCalls.get() >= 1);

            hub.startRun(user, taskId, opId);
            hub.openEntry(user, taskId, opId, entryId, now);
            hub.appendText(taskId, opId, entryId, "增量输出");
            hub.publishTitle(taskId, "新生成的标题", false);
            hub.finishRun(taskId, opId, "turn_done", Map.of("operationId", opId.toString(), "version", 2));
            hub.requestResync(taskId);
            hub.requestResync(taskId);

            // Reaching the third snapshot guarantees the second snapshot frame was already sent.
            await(() -> snapshotCalls.get() >= 3);
            service.close();

            String body = mockMvc.perform(asyncDispatch(started))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString(java.nio.charset.StandardCharsets.UTF_8);

            assertTrue(body.contains("event:snapshot"));
            assertTrue(body.contains("event:text_delta"));
            assertTrue(body.contains("增量输出"));
            assertTrue(body.contains("event:title_updated"));
            assertTrue(body.contains("新生成的标题"));
            assertTrue(body.contains("event:turn_done"));
            assertTrue(body.indexOf("event:snapshot") < body.lastIndexOf("event:snapshot"));
        }
    }

    private static void await(java.util.function.BooleanSupplier condition) throws InterruptedException {
        long end = System.nanoTime() + 5_000_000_000L;
        while (!condition.getAsBoolean() && System.nanoTime() < end) {
            Thread.sleep(15);
        }
        assertTrue(condition.getAsBoolean());
    }

    @Test
    void snapshotPayloadReturnsSnapshotAndRepeatedOpenEvictsStaleStreamsForSameUser() throws Exception {
        UUID user = UUID.randomUUID();
        UUID taskId = UUID.randomUUID();
        UUID opId = UUID.randomUUID();
        Instant now = Instant.now();

        var mapper = mock(AiTaskEntryMapper.class);
        var streamConfig = new io.github.dayz316.ji.ai.internal.config.AiProperties.Stream(
            false, "", "", 16, 4, java.time.Duration.ofSeconds(10));
        var props = TestConfig.properties(streamConfig);
        try (var hub = new ChatRunHub(mapper, json);
             var limits = new AiSseLimits(props);
             var workers = Executors.newVirtualThreadPerTaskExecutor()) {
            var taskService = mock(TaskService.class);
            var agent = mock(AgentRuntime.class);
            var current = task(taskId, 3L, "恢复对话", false, false, opId, now);
            when(taskService.get(user, taskId)).thenReturn(current);
            when(taskService.entries(user, taskId, 0)).thenReturn(new TaskModels.Slice<>(List.of(), 0, 1, 0));
            when(agent.list(user, taskId)).thenReturn(List.of());

            var service = new ChatStreamService(hub, taskService, agent, limits, props, workers);
            var payload = service.snapshotPayload(user, taskId);
            assertEquals(current, payload.get("task"));

            var opened = new ArrayList<SseEmitter>();
            for (int i = 0; i < 6; i++) {
                opened.add(service.open(user, taskId));
            }
            assertEquals(6, opened.size());
            assertTrue(limits.active() <= 3);
            service.close();
            await(() -> limits.active() == 0);
        }
    }

    @Test
    void openPropagatesRequestLocaleToSseWorkerThread() throws Exception {
        UUID user = UUID.randomUUID();
        UUID taskId = UUID.randomUUID();
        UUID opId = UUID.randomUUID();
        Instant now = Instant.now();

        var mapper = mock(AiTaskEntryMapper.class);
        try (var hub = new ChatRunHub(mapper, json);
             var limits = new AiSseLimits(TestConfig.properties(TestConfig.stream(false, "", "")));
             var workers = Executors.newSingleThreadExecutor()) {
            var taskService = mock(TaskService.class);
            var agent = mock(AgentRuntime.class);
            var current = task(taskId, 1L, "对话", false, false, opId, now);
            when(taskService.get(user, taskId)).thenReturn(current);
            when(taskService.entries(user, taskId, 0)).thenReturn(new TaskModels.Slice<>(List.of(), 0, 1, 0));

            var observedLocale = new java.util.concurrent.atomic.AtomicReference<Locale>();
            when(agent.list(user, taskId)).thenAnswer(inv -> {
                observedLocale.set(LocaleContextHolder.getLocale());
                return List.of();
            });

            var service = new ChatStreamService(hub, taskService, agent, limits,
                TestConfig.properties(TestConfig.stream(false, "", "")), workers);

            LocaleContextHolder.setLocale(Locale.ENGLISH);
            service.open(user, taskId);
            await(() -> observedLocale.get() != null);
            assertEquals(Locale.ENGLISH, observedLocale.get());

            service.close();
            await(() -> limits.active() == 0);
            var workerLocaleAfterClose = workers.submit(LocaleContextHolder::getLocaleContext).get();
            assertNull(workerLocaleAfterClose);
        }
    }
}
