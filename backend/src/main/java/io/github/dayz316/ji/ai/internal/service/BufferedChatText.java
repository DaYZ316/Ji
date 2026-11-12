package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.shared.api.ApiProblem;
import org.springframework.stereotype.Service;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.function.Consumer;
import static io.github.dayz316.ji.ai.internal.service.AiService.problem;

/** One serial saver per reply; model callbacks only append to a bounded in-memory snapshot. */
@Service
public class BufferedChatText implements AutoCloseable {
    private final ChatUpdates chat;
    private final ChatLiveText live;
    private final Clock clock;
    private final ExecutorService writers=Executors.newVirtualThreadPerTaskExecutor();
    private final ConcurrentMap<UUID,Reply> active=new ConcurrentHashMap<>();
    public BufferedChatText(ChatUpdates chat,ChatLiveText live,Clock clock) { this.chat=chat; this.live=live; this.clock=clock; }

    public Reply open(UUID user,UUID task,UUID operation,UUID entry) {
        var reply=new Reply(user,task,operation,entry,clock.instant());
        if(active.putIfAbsent(operation,reply)!=null) throw new IllegalStateException("回复保存尚未结束");
        live.register(reply);
        try { writers.submit(reply::save); }
        catch(RuntimeException ex) { active.remove(operation,reply); live.remove(reply); throw ex; }
        return reply;
    }
    // Called before the stop transaction acquires the user's database lock.
    public void flush(UUID user,UUID task) {
        for(var reply:active.values()) if(reply.user.equals(user)&&reply.task.equals(task)) reply.flush();
    }
    @Override public void close() {
        try { for(var reply:active.values()) try { reply.close(); } catch(RuntimeException ignored) { /* The owning turn reports its save failure. */ } }
        finally { writers.shutdownNow(); }
    }

    public final class Reply implements AgentReasoning.Sink,AutoCloseable,ChatLiveText.View {
        private final UUID user,task,operation,entry;
        private final Instant createdAt;
        private final StringBuilder text=new StringBuilder();
        private final StringBuilder thinking=new StringBuilder();
        private String reasoningKind="THINKING",reasoningState="STREAMING";
        private long revision,saved,force;
        private boolean closing,complete,done;
        private RuntimeException failure;
        private Reply(UUID user,UUID task,UUID operation,UUID entry,Instant createdAt) {
            this.user=user; this.task=task; this.operation=operation; this.entry=entry; this.createdAt=createdAt;
        }
        @Override public UUID user() { return user; }
        @Override public UUID task() { return task; }
        @Override public UUID operation() { return operation; }
        @Override public UUID entry() { return entry; }
        @Override public Instant createdAt() { return createdAt; }
        @Override public synchronized String text() { return text.toString(); }
        @Override public synchronized long revision() { return revision; }
        @Override public synchronized String state() { return complete&&saved>=revision?"COMPLETE":"STREAMING"; }
        private AiUpstream.Reasoning reasoningValue() {
            return thinking.isEmpty()?null:new AiUpstream.Reasoning(thinking.toString(),reasoningKind,reasoningState);
        }
        @Override public synchronized ChatLiveText.Snapshot snapshot() { return new ChatLiveText.Snapshot(text.toString(),state(),revision,reasoningValue()); }
        @Override public void reasoning(String delta,String kind) {
            synchronized(this) {
                check(); if(closing||delta.isEmpty()) return;
                if(text.length()+thinking.length()+delta.length()>1_048_576) throw problem(502,"AI_RESPONSE_INVALID");
                thinking.append(delta); reasoningKind=kind; reasoningState="STREAMING"; revision++; notifyAll();
            }
            live.touch(this);
        }
        @Override public void reasoningComplete() {
            synchronized(this) {
                if(closing||thinking.isEmpty()||!"STREAMING".equals(reasoningState)) return;
                reasoningState="COMPLETE"; revision++; notifyAll();
            }
            live.touch(this);
        }
        @Override public void accept(String delta) {
            synchronized(this) {
                check();
                if(closing) return;
                if(text.length()+thinking.length()+delta.length()>1_048_576) throw problem(502,"AI_RESPONSE_INVALID");
                text.append(delta); revision++; notifyAll();
            }
            live.touch(this);
        }
        public void complete(String finalText) {
            synchronized(this) {
                check();
                if(closing||done) throw problem(409,"AI_PLANNING_CONFLICT");
                if((finalText==null?0:finalText.length())+thinking.length()>1_048_576) throw problem(502,"AI_RESPONSE_INVALID");
                text.setLength(0); text.append(finalText==null?"":finalText);
                reasoningState="COMPLETE"; revision++; complete=true; closing=true; force=revision; notifyAll();
            }
            await(true);
        }
        public void complete(AiUpstream.AgentCompletion reply) {
            synchronized(this) {
                if(reply.reasoning()!=null) {
                    thinking.setLength(0); thinking.append(reply.reasoning().text()); reasoningKind=reply.reasoning().kind();
                }
            }
            complete(reply.content());
        }
        public void flush() {
            synchronized(this) { force=revision; notifyAll(); }
            await(false);
        }
        @Override public void close() {
            synchronized(this) { closing=true; force=revision; notifyAll(); }
            await(true);
        }
        private synchronized void await(boolean terminal) {
            long target=revision;
            try { while(!done&&(terminal||saved<target)) { check(); wait(); } }
            catch(InterruptedException ex) { Thread.currentThread().interrupt(); throw problem(502,"AI_UPSTREAM_FAILED"); }
            check();
        }
        private void check() { if(failure!=null) throw failure; }
        private void save() {
            long last=0;
            try {
                while(true) {
                    String snapshot,state; long target; AiUpstream.Reasoning reasoning;
                    synchronized(this) {
                        while(saved==revision&&!closing) wait();
                        if(saved==revision&&closing) return;
                        long remaining=100_000_000L-(System.nanoTime()-last);
                        if(last!=0&&remaining>0&&!closing&&force<=saved) {
                            TimeUnit.NANOSECONDS.timedWait(this,remaining); continue;
                        }
                        snapshot=text.toString(); target=revision; state=complete?"COMPLETE":"STREAMING"; reasoning=reasoningValue();
                    }
                    persist(snapshot,state,target,reasoning);
                    synchronized(this) { saved=target; last=System.nanoTime(); notifyAll(); }
                }
            } catch(InterruptedException ex) {
                Thread.currentThread().interrupt();
                synchronized(this) { failure=problem(502,"AI_UPSTREAM_FAILED"); }
            } catch(RuntimeException ex) { synchronized(this) { failure=ex; } }
            finally {
                active.remove(operation,this);
                live.remove(this);
                synchronized(this) { done=true; notifyAll(); }
            }
        }
        // The final snapshot must not disappear because of one transient database failure.
        private void persist(String snapshot,String state,long target,AiUpstream.Reasoning reasoning) {
            for(int attempt=0;;attempt++) {
                try { chat.text(user,task,operation,entry,createdAt,snapshot,state,target,reasoning); return; }
                catch(RuntimeException ex) {
                    if(attempt>0||ex instanceof ApiProblem conflict&&conflict.status<500) throw ex;
                    try { Thread.sleep(50); }
                    catch(InterruptedException interrupted) { Thread.currentThread().interrupt(); throw problem(502,"AI_UPSTREAM_FAILED"); }
                }
            }
        }
    }
}
