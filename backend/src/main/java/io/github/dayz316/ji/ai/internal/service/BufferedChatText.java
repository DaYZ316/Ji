package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.shared.api.RequestIds;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.TimeUnit;

import static io.github.dayz316.ji.ai.internal.service.AiService.problem;

/**
 * One serial saver per reply; model callbacks only append to a bounded in-memory snapshot.
 */
@Service
public class BufferedChatText implements AutoCloseable {
    private final ChatUpdates chat;
    private final ChatLiveText live;
    private final ExecutorService writers;
    private final ConcurrentMap<UUID, Reply> active = new ConcurrentHashMap<>();

    public BufferedChatText(ChatUpdates chat, ChatLiveText live, @Qualifier("aiReplySaveExecutor") ExecutorService writers) {
        this.chat = chat;
        this.live = live;
        this.writers = writers;
    }

    public Reply open(UUID user, UUID task, UUID operation, UUID entry, Instant createdAt) {
        var reply = new Reply(user, task, operation, entry, createdAt);
        if (active.putIfAbsent(operation, reply) != null) {
            throw new IllegalStateException("回复保存尚未结束");
        }
        live.open(user, task, operation, entry, createdAt);
        try {
            writers.submit(RequestIds.wrap(reply::save));
        } catch (RuntimeException ex) {
            active.remove(operation, reply);
            live.close(operation);
            throw ex;
        }
        return reply;
    }

    public void reopen(UUID operation) {
        live.reopen(operation);
    }

    public void finish(UUID operation) {
        live.finish(operation);
    }

    // Called before the stop transaction acquires the user's database lock.
    public void flush(UUID user, UUID task) {
        for (var reply : active.values()) {
            if (reply.user.equals(user) && reply.task.equals(task)) {
                reply.flush();
            }
        }
    }

    @Override
    public void close() {
        for (var reply : active.values()) {
            try {
                reply.close();
            } catch (RuntimeException ignored) { /* The owning turn reports its save failure. */ }
        }
    }

    public final class Reply implements AgentReasoning.Sink, AutoCloseable {
        private final UUID user, task, operation, entry;
        private final Instant createdAt;
        private final StringBuilder text = new StringBuilder();
        private final StringBuilder thinking = new StringBuilder();
        private String reasoningKind = "THINKING", reasoningState = "STREAMING";
        private long revision, saved, force;
        private boolean closing, complete, done;
        private RuntimeException failure;

        private Reply(UUID user, UUID task, UUID operation, UUID entry, Instant createdAt) {
            this.user = user;
            this.task = task;
            this.operation = operation;
            this.entry = entry;
            this.createdAt = createdAt;
        }

        private AiUpstream.Reasoning reasoningValue() {
            return thinking.isEmpty() ? null : new AiUpstream.Reasoning(thinking.toString(), reasoningKind, reasoningState);
        }

        @Override
        public void reasoning(String delta, String kind) {
            synchronized (this) {
                check();
                if (closing || delta.isEmpty()) {
                    return;
                }
                if (text.length() + thinking.length() + delta.length() > 1_048_576) {
                    throw problem(502, "AI_RESPONSE_INVALID");
                }
                thinking.append(delta);
                reasoningKind = kind;
                reasoningState = "STREAMING";
                revision++;
                notifyAll();
            }
            live.reasoning(operation, reasoningValue());
        }

        @Override
        public void reasoningComplete() {
            synchronized (this) {
                if (closing || thinking.isEmpty() || !"STREAMING".equals(reasoningState)) {
                    return;
                }
                reasoningState = "COMPLETE";
                revision++;
                notifyAll();
            }
            live.reasoning(operation, reasoningValue());
        }

        @Override
        public void accept(String delta) {
            synchronized (this) {
                check();
                if (closing) {
                    return;
                }
                if (text.length() + thinking.length() + delta.length() > 1_048_576) {
                    throw problem(502, "AI_RESPONSE_INVALID");
                }
                text.append(delta);
                revision++;
                notifyAll();
            }
            live.append(operation, delta);
        }

        public void complete(String finalText) {
            synchronized (this) {
                check();
                if (closing || done) {
                    throw problem(409, "AI_PLANNING_CONFLICT");
                }
                if ((finalText == null ? 0 : finalText.length()) + thinking.length() > 1_048_576) {
                    throw problem(502, "AI_RESPONSE_INVALID");
                }
                text.setLength(0);
                text.append(finalText == null ? "" : finalText);
                reasoningState = "COMPLETE";
                revision++;
                complete = true;
                closing = true;
                force = revision;
                notifyAll();
            }
            await(true);
            // The live slot only reports completion after the final text is persisted.
            live.reasoning(operation, reasoningValue());
            live.complete(operation, finalText == null ? "" : finalText);
        }

        public void complete(AiUpstream.AgentCompletion reply) {
            synchronized (this) {
                if (reply.reasoning() != null) {
                    thinking.setLength(0);
                    thinking.append(reply.reasoning().text());
                    reasoningKind = reply.reasoning().kind();
                }
            }
            complete(reply.content());
        }

        public void flush() {
            synchronized (this) {
                force = revision;
                notifyAll();
            }
            await(false);
        }

        @Override
        public void close() {
            synchronized (this) {
                closing = true;
                force = revision;
                notifyAll();
            }
            try {
                await(true);
            } finally {
                live.close(operation);
            }
        }

        private synchronized void await(boolean terminal) {
            long target = revision;
            try {
                while (!done && (terminal || saved < target)) {
                    check();
                    wait();
                }
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
                throw problem(502, "AI_UPSTREAM_FAILED");
            }
            check();
        }

        private void check() {
            if (failure != null) {
                throw failure;
            }
        }

        private void save() {
            long last = 0;
            try {
                while (true) {
                    String snapshot, state;
                    long target;
                    AiUpstream.Reasoning reasoning;
                    synchronized (this) {
                        while (saved == revision && !closing) {
                            wait();
                        }
                        if (saved == revision) {
                            return;
                        }
                        long remaining = 100_000_000L - (System.nanoTime() - last);
                        if (last != 0 && remaining > 0 && !closing && force <= saved) {
                            TimeUnit.NANOSECONDS.timedWait(this, remaining);
                            continue;
                        }
                        snapshot = text.toString();
                        target = revision;
                        state = complete ? "COMPLETE" : "STREAMING";
                        reasoning = reasoningValue();
                    }
                    persist(snapshot, state, target, reasoning);
                    synchronized (this) {
                        saved = target;
                        last = System.nanoTime();
                        notifyAll();
                    }
                }
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
                synchronized (this) {
                    failure = problem(502, "AI_UPSTREAM_FAILED");
                }
            } catch (RuntimeException ex) {
                synchronized (this) {
                    failure = ex;
                }
            } finally {
                active.remove(operation, this);
                synchronized (this) {
                    done = true;
                    notifyAll();
                }
            }
        }

        // The final snapshot must not disappear because of one transient database failure.
        private void persist(String snapshot, String state, long target, AiUpstream.Reasoning reasoning) {
            try {
                write(snapshot, state, target, reasoning);
                return;
            } catch (RuntimeException ex) {
                if (ex instanceof ApiProblem conflict && conflict.status < 500) {
                    throw ex;
                }
            }
            try {
                TimeUnit.MILLISECONDS.sleep(50);
            } catch (InterruptedException interrupted) {
                Thread.currentThread().interrupt();
                throw problem(502, "AI_UPSTREAM_FAILED");
            }
            write(snapshot, state, target, reasoning);
        }

        private void write(String snapshot, String state, long target, AiUpstream.Reasoning reasoning) {
            chat.text(user, task, operation, entry, createdAt, snapshot, state, target, reasoning);
        }
    }
}
