package io.github.dayz316.ji.ai.internal.config;

import io.github.dayz316.ji.ai.internal.entity.AiPlanOperation;
import io.github.dayz316.ji.ai.internal.mapper.AiPlanOperationMapper;
import io.github.dayz316.ji.ai.internal.service.TaskRunner;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.RejectedExecutionException;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.*;

class AiTaskExecutionTests {
    @Test
    void rejectedSubmitReturnsTheClaimedRowToQueued() {
        var mapper = mock(AiPlanOperationMapper.class);
        var runner = mock(TaskRunner.class);
        var executor = mock(ExecutorService.class);
        var operation = new AiPlanOperation();
        operation.id = UUID.randomUUID();
        operation.userId = UUID.randomUUID();
        operation.sessionId = UUID.randomUUID();
        operation.message = "hello";
        when(mapper.selectList(any())).thenReturn(List.of(operation));
        when(mapper.update(isNull(), any())).thenReturn(1, 0);
        doThrow(new RejectedExecutionException("full")).when(executor).submit(any(Runnable.class));
        var properties = new AiProperties(null, null, null,
            new AiProperties.Tasks(true, 2, java.time.Duration.ofSeconds(1), java.time.Duration.ofMinutes(10)),
            null, null, null, null, null);
        try (var execution = new AiTaskExecution(mapper, runner, properties, executor,
            new io.micrometer.core.instrument.simple.SimpleMeterRegistry())) {
            execution.dispatch();
        }
        verify(runner).recover();
        verify(runner, never()).run(any(), any(), any(), any());
        verify(mapper, times(2)).update(isNull(), any());
    }

    @Test
    void closedDispatcherDoesNotClaimNewRows() {
        var mapper = mock(AiPlanOperationMapper.class);
        var runner = mock(TaskRunner.class);
        var executor = mock(ExecutorService.class);
        var properties = new AiProperties(null, null, null,
            new AiProperties.Tasks(true, 1, java.time.Duration.ofSeconds(1), java.time.Duration.ofMinutes(10)),
            null, null, null, null, null);
        try (var execution = new AiTaskExecution(mapper, runner, properties, executor,
            new io.micrometer.core.instrument.simple.SimpleMeterRegistry())) {
            execution.close();
            execution.dispatch();
        }
        verifyNoInteractions(runner, mapper, executor);
    }
}
