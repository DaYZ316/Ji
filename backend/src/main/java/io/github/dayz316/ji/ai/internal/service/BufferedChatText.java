package io.github.dayz316.ji.ai.internal.service;

import org.springframework.stereotype.Service;
import java.util.*;
import java.util.concurrent.*;
import java.util.function.Consumer;
import static io.github.dayz316.ji.ai.internal.service.AiService.problem;

/** One serial saver per reply; model callbacks only append to a bounded in-memory snapshot. */
@Service
public class BufferedChatText implements AutoCloseable {
    private final ChatUpdates chat;
    private final ExecutorService writers=Executors.newVirtualThreadPerTaskExecutor();
    private final ConcurrentMap<UUID,Reply> active=new ConcurrentHashMap<>();
    public BufferedChatText(ChatUpdates chat) { this.chat=chat; }

    public Reply open(UUID user,UUID task,UUID operation,UUID entry) {
        var reply=new Reply(user,task,operation,entry);
        if(active.putIfAbsent(operation,reply)!=null) throw new IllegalStateException("回复保存尚未结束");
        try { writers.submit(reply::save); }
        catch(RuntimeException ex) { active.remove(operation,reply); throw ex; }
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

    public final class Reply implements Consumer<String>,AutoCloseable {
        private final UUID user,task,operation,entry;
        private final StringBuilder text=new StringBuilder();
        private long revision,saved,force;
        private boolean closing,complete,done;
        private RuntimeException failure;
        private Reply(UUID user,UUID task,UUID operation,UUID entry) {
            this.user=user; this.task=task; this.operation=operation; this.entry=entry;
        }
        @Override public synchronized void accept(String delta) {
            check();
            if(closing) return;
            if(text.length()+delta.length()>1_048_576) throw problem(502,"AI_RESPONSE_INVALID");
            text.append(delta); revision++; notifyAll();
        }
        public void complete(String finalText) {
            synchronized(this) {
                check();
                if(closing||done) throw problem(409,"AI_PLANNING_CONFLICT");
                text.setLength(0); text.append(finalText==null?"":finalText);
                revision++; complete=true; closing=true; force=revision; notifyAll();
            }
            await(true);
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
                    String snapshot,state; long target;
                    synchronized(this) {
                        while(saved==revision&&!closing) wait();
                        if(saved==revision&&closing) return;
                        long remaining=100_000_000L-(System.nanoTime()-last);
                        if(last!=0&&remaining>0&&!closing&&force<=saved) {
                            TimeUnit.NANOSECONDS.timedWait(this,remaining); continue;
                        }
                        snapshot=text.toString(); target=revision; state=complete?"COMPLETE":"STREAMING";
                    }
                    chat.text(user,task,operation,entry,snapshot,state);
                    synchronized(this) { saved=target; last=System.nanoTime(); notifyAll(); }
                }
            } catch(InterruptedException ex) {
                Thread.currentThread().interrupt();
                synchronized(this) { failure=problem(502,"AI_UPSTREAM_FAILED"); }
            } catch(RuntimeException ex) { synchronized(this) { failure=ex; } }
            finally {
                active.remove(operation,this);
                synchronized(this) { done=true; notifyAll(); }
            }
        }
    }
}
