package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.shared.api.ApiProblem;
import org.junit.jupiter.api.Test;
import java.util.*;
import java.util.concurrent.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;

class BufferedChatTextTests {
    @Test void slowSavesNeverBlockReadingAndCompletionWaitsForTheFinalSnapshot() throws Exception {
        var chat=mock(ChatUpdates.class); var entered=new CountDownLatch(1); var release=new CountDownLatch(1);
        var saved=new CopyOnWriteArrayList<String>(); var states=new CopyOnWriteArrayList<String>();
        doAnswer(call->{
            entered.countDown(); assertTrue(release.await(5,TimeUnit.SECONDS));
            saved.add(call.getArgument(4)); states.add(call.getArgument(5)); return null;
        }).when(chat).text(any(),any(),any(),any(),anyString(),anyString());
        try(var buffers=new BufferedChatText(chat); var executor=Executors.newVirtualThreadPerTaskExecutor()) {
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
    @Test void failureFlushesPartialTextAndSaveErrorsReachTheOwningTurn() {
        var chat=mock(ChatUpdates.class);
        try(var buffers=new BufferedChatText(chat)) {
            var reply=buffers.open(UUID.randomUUID(),UUID.randomUUID(),UUID.randomUUID(),UUID.randomUUID());
            reply.accept("已收到的部分"); reply.close();
            verify(chat,atLeastOnce()).text(any(),any(),any(),any(),eq("已收到的部分"),eq("STREAMING"));
            assertThrows(ApiProblem.class,()->reply.complete("关闭后迟到的完成回复"));
            verify(chat,never()).text(any(),any(),any(),any(),anyString(),eq("COMPLETE"));
        }
        var failure=new ApiProblem(502,"AI_UPSTREAM_FAILED","problem.ai.AI_UPSTREAM_FAILED");
        doThrow(failure).when(chat).text(any(),any(),any(),any(),anyString(),anyString());
        try(var buffers=new BufferedChatText(chat)) {
            var reply=buffers.open(UUID.randomUUID(),UUID.randomUUID(),UUID.randomUUID(),UUID.randomUUID());
            reply.accept("保存失败");
            assertSame(failure,assertThrows(ApiProblem.class,()->reply.complete("保存失败")));
        }
    }
    @Test void stopFlushesTheLatestSnapshotAndTheBufferIsBounded() {
        var chat=mock(ChatUpdates.class); var user=UUID.randomUUID(); var task=UUID.randomUUID();
        try(var buffers=new BufferedChatText(chat)) {
            var reply=buffers.open(user,task,UUID.randomUUID(),UUID.randomUUID());
            reply.accept("停止前最后收到的文字"); buffers.flush(user,task);
            verify(chat,atLeastOnce()).text(eq(user),eq(task),any(),any(),eq("停止前最后收到的文字"),eq("STREAMING"));
            assertThrows(ApiProblem.class,()->reply.accept("字".repeat(1_048_577)));
            reply.close();
        }
    }
    @Test void successiveToolRoundsCanOpenANewReplyAfterTheFinalSave() {
        var chat=mock(ChatUpdates.class); var operation=UUID.randomUUID();
        try(var buffers=new BufferedChatText(chat)) {
            for(int i=0;i<50;i++) try(var reply=buffers.open(UUID.randomUUID(),UUID.randomUUID(),operation,UUID.randomUUID())) {
                reply.complete("第"+i+"轮");
            }
            verify(chat,times(50)).text(any(),any(),eq(operation),any(),anyString(),eq("COMPLETE"));
        }
    }
}
