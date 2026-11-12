package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.shared.api.ApiProblem;
import org.junit.jupiter.api.Test;
import java.time.Clock;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;

class BufferedChatTextTests {
    private final ChatLiveText live=new ChatLiveText(new ChatSignals(false,"",""));
    @Test void reasoningOnlySnapshotsAreLiveVersionedAndSavedWhenTheStreamStops() {
        var chat=mock(ChatUpdates.class); var user=UUID.randomUUID();
        try(var buffers=new BufferedChatText(chat,live,Clock.systemUTC())) {
            var reply=buffers.open(user,UUID.randomUUID(),UUID.randomUUID(),UUID.randomUUID());
            reply.reasoning("先查看训练资料","SUMMARY");
            var snapshot=live.active(user).getFirst().snapshot();
            assertEquals("",snapshot.text()); assertEquals("先查看训练资料",snapshot.reasoning().text());
            assertEquals("STREAMING",snapshot.reasoning().state()); assertEquals(1,snapshot.revision());
            reply.reasoningComplete(); assertEquals("COMPLETE",reply.snapshot().reasoning().state());
            reply.reasoning("再核对历史","SUMMARY"); reply.close();
            verify(chat,atLeastOnce()).text(any(),any(),any(),any(),any(),eq(""),eq("STREAMING"),anyLong(),
                argThat(value->value!=null&&value.text().equals("先查看训练资料再核对历史")&&value.state().equals("STREAMING")));
        }
    }
    @Test void slowSavesNeverBlockReadingAndCompletionWaitsForTheFinalSnapshot() throws Exception {
        var chat=mock(ChatUpdates.class); var entered=new CountDownLatch(1); var release=new CountDownLatch(1);
        var saved=new CopyOnWriteArrayList<String>(); var states=new CopyOnWriteArrayList<String>();
        doAnswer(call->{
            entered.countDown(); assertTrue(release.await(5,TimeUnit.SECONDS));
            saved.add(call.getArgument(5)); states.add(call.getArgument(6)); return null;
        }).when(chat).text(any(),any(),any(),any(),any(),anyString(),anyString(),anyLong(),nullable(AiUpstream.Reasoning.class));
        try(var buffers=new BufferedChatText(chat,live,Clock.systemUTC()); var executor=Executors.newVirtualThreadPerTaskExecutor()) {
            var reply=buffers.open(UUID.randomUUID(),UUID.randomUUID(),UUID.randomUUID(),UUID.randomUUID());
            reply.accept("先"); assertTrue(entered.await(5,TimeUnit.SECONDS));
            executor.submit(()->{ for(int i=0;i<100;i++) reply.accept("后"); }).get(500,TimeUnit.MILLISECONDS);
            var finished=executor.submit(()->reply.complete("先"+"后".repeat(100)));
            assertThrows(TimeoutException.class,()->finished.get(100,TimeUnit.MILLISECONDS));
            release.countDown(); finished.get(5,TimeUnit.SECONDS);
            assertEquals("先"+"后".repeat(100),saved.getLast()); assertEquals("COMPLETE",states.getLast());
            for(int i=1;i<saved.size();i++) assertTrue(saved.get(i).startsWith(saved.get(i-1)));
            reply.close();
        } finally { release.countDown(); }
    }
    @Test void acceptedTextIsLiveBeforeTheDurableSnapshotAndSharesOneCreatedAt() throws Exception {
        var chat=mock(ChatUpdates.class); var created=new AtomicReference<java.time.Instant>(); var saved=new CountDownLatch(1);
        doAnswer(call->{ created.set(call.getArgument(4)); saved.countDown(); return null; })
            .when(chat).text(any(),any(),any(),any(),any(),anyString(),anyString(),anyLong(),nullable(AiUpstream.Reasoning.class));
        var user=UUID.randomUUID();
        try(var buffers=new BufferedChatText(chat,live,Clock.systemUTC())) {
            var reply=buffers.open(user,UUID.randomUUID(),UUID.randomUUID(),UUID.randomUUID());
            reply.accept("逐字");
            var view=live.active(user).getFirst();
            assertEquals("逐字",view.text()); assertEquals("STREAMING",view.state());
            assertEquals(1,view.revision()); assertEquals(reply.createdAt(),view.createdAt());
            assertTrue(saved.await(5,TimeUnit.SECONDS)); assertEquals(reply.createdAt(),created.get());
            reply.complete("逐字完成");
            assertTrue(live.active(user).isEmpty());
        }
    }
    @Test void oneTransientSaveFailureIsRetriedBeforeTheTurnFails() {
        var chat=mock(ChatUpdates.class); var attempts=new AtomicInteger();
        doAnswer(call->{
            if(attempts.incrementAndGet()==1) throw new IllegalStateException("transient");
            return null;
        }).when(chat).text(any(),any(),any(),any(),any(),anyString(),anyString(),anyLong(),nullable(AiUpstream.Reasoning.class));
        try(var buffers=new BufferedChatText(chat,live,Clock.systemUTC())) {
            var reply=buffers.open(UUID.randomUUID(),UUID.randomUUID(),UUID.randomUUID(),UUID.randomUUID());
            reply.complete("最终正文");
            assertEquals(2,attempts.get());
        }
    }
    @Test void failureFlushesPartialTextAndSaveErrorsReachTheOwningTurn() {
        var chat=mock(ChatUpdates.class);
        try(var buffers=new BufferedChatText(chat,live,Clock.systemUTC())) {
            var reply=buffers.open(UUID.randomUUID(),UUID.randomUUID(),UUID.randomUUID(),UUID.randomUUID());
            reply.accept("已收到的部分"); reply.close();
            verify(chat,atLeastOnce()).text(any(),any(),any(),any(),any(),eq("已收到的部分"),eq("STREAMING"),anyLong(),nullable(AiUpstream.Reasoning.class));
            assertThrows(ApiProblem.class,()->reply.complete("关闭后迟到的完成回复"));
            verify(chat,never()).text(any(),any(),any(),any(),any(),anyString(),eq("COMPLETE"),anyLong(),nullable(AiUpstream.Reasoning.class));
        }
        var failure=new ApiProblem(502,"AI_UPSTREAM_FAILED","problem.ai.AI_UPSTREAM_FAILED");
        doThrow(failure).when(chat).text(any(),any(),any(),any(),any(),anyString(),anyString(),anyLong(),nullable(AiUpstream.Reasoning.class));
        try(var buffers=new BufferedChatText(chat,live,Clock.systemUTC())) {
            var reply=buffers.open(UUID.randomUUID(),UUID.randomUUID(),UUID.randomUUID(),UUID.randomUUID());
            reply.accept("保存失败");
            assertSame(failure,assertThrows(ApiProblem.class,()->reply.complete("保存失败")));
        }
    }
    @Test void stopFlushesTheLatestSnapshotAndTheBufferIsBounded() {
        var chat=mock(ChatUpdates.class); var user=UUID.randomUUID(); var task=UUID.randomUUID();
        try(var buffers=new BufferedChatText(chat,live,Clock.systemUTC())) {
            var reply=buffers.open(user,task,UUID.randomUUID(),UUID.randomUUID());
            reply.accept("停止前最后收到的文字"); buffers.flush(user,task);
            verify(chat,atLeastOnce()).text(eq(user),eq(task),any(),any(),any(),eq("停止前最后收到的文字"),eq("STREAMING"),anyLong(),nullable(AiUpstream.Reasoning.class));
            assertThrows(ApiProblem.class,()->reply.accept("字".repeat(1_048_577)));
            reply.close();
        }
    }
    @Test void successiveToolRoundsCanOpenANewReplyAfterTheFinalSave() {
        var chat=mock(ChatUpdates.class); var operation=UUID.randomUUID();
        try(var buffers=new BufferedChatText(chat,live,Clock.systemUTC())) {
            for(int i=0;i<50;i++) try(var reply=buffers.open(UUID.randomUUID(),UUID.randomUUID(),operation,UUID.randomUUID())) {
                reply.complete("第"+i+"轮");
            }
            verify(chat,times(50)).text(any(),any(),eq(operation),any(),any(),anyString(),eq("COMPLETE"),anyLong(),nullable(AiUpstream.Reasoning.class));
        }
    }
}
