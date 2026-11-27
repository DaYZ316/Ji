package io.github.dayz316.ji.ai.internal.service;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Best-effort in-process text for one running operation; the saved entry remains authoritative.
 */
@Service
public class ChatLiveText {
    static final int LIMIT = 1_048_576;
    static final long IDLE_NANOS = 600_000_000_000L;
    private final ConcurrentHashMap<UUID, Slot> slots = new ConcurrentHashMap<>();

    private static String limit(String text) {
        if (text == null) {
            return "";
        }
        return text.length() <= LIMIT ? text : text.substring(0, LIMIT);
    }

    public void open(UUID user, UUID task, UUID operation, UUID entry, Instant createdAt) {
        var slot = slots.computeIfAbsent(operation, Slot::new);
        synchronized (slot.lock) {
            slot.user = user;
            slot.task = task;
            slot.entry = entry;
            slot.createdAt = createdAt;
            slot.text.setLength(0);
            slot.reasoning = null;
            slot.state = "STREAMING";
            slot.finished = false;
            slot.touched = System.nanoTime();
            slot.revision++;
            slot.lock.notifyAll();
        }
    }

    public void reopen(UUID operation) {
        if (operation == null) {
            return;
        }
        var slot = slots.get(operation);
        if (slot == null) {
            return;
        }
        synchronized (slot.lock) {
            slot.finished = false;
            slot.touched = System.nanoTime();
            slot.revision++;
            slot.lock.notifyAll();
        }
    }

    public void finish(UUID operation) {
        if (operation == null) {
            return;
        }
        var slot = slots.computeIfAbsent(operation, Slot::new);
        synchronized (slot.lock) {
            if (slot.finished) {
                return;
            }
            slot.finished = true;
            slot.touched = System.nanoTime();
            slot.revision++;
            slot.lock.notifyAll();
        }
    }

    public void append(UUID operation, String delta) {
        if (delta == null || delta.isEmpty()) {
            return;
        }
        var slot = slots.get(operation);
        if (slot == null) {
            return;
        }
        synchronized (slot.lock) {
            if (slot.entry == null || !"STREAMING".equals(slot.state)) {
                return;
            }
            if (slot.text.length() + delta.length() > LIMIT) {
                slot.state = "INTERRUPTED";
            } else {
                slot.text.append(delta);
            }
            slot.touched = System.nanoTime();
            slot.revision++;
            slot.lock.notifyAll();
        }
    }

    public void reasoning(UUID operation, AiUpstream.Reasoning reasoning) {
        var slot = slots.get(operation);
        if (slot == null) {
            return;
        }
        synchronized (slot.lock) {
            if (!"STREAMING".equals(slot.state)) {
                return;
            }
            slot.reasoning = reasoning;
            slot.touched = System.nanoTime();
            slot.revision++;
            slot.lock.notifyAll();
        }
    }

    public void complete(UUID operation, String text) {
        var slot = slots.get(operation);
        if (slot == null) {
            return;
        }
        synchronized (slot.lock) {
            slot.text.setLength(0);
            slot.text.append(limit(text));
            slot.state = "COMPLETE";
            slot.touched = System.nanoTime();
            slot.revision++;
            slot.lock.notifyAll();
        }
    }

    public void close(UUID operation) {
        var slot = slots.get(operation);
        if (slot == null) {
            return;
        }
        synchronized (slot.lock) {
            if (slot.entry == null || !"STREAMING".equals(slot.state)) {
                return;
            }
            slot.state = "INTERRUPTED";
            if (slot.reasoning != null && "STREAMING".equals(slot.reasoning.state())) {
                slot.reasoning = new AiUpstream.Reasoning(slot.reasoning.text(), slot.reasoning.kind(), "INTERRUPTED");
            }
            slot.touched = System.nanoTime();
            slot.revision++;
            slot.lock.notifyAll();
        }
    }

    public Snapshot current(UUID operation) {
        var slot = slots.get(operation);
        if (slot == null) {
            return null;
        }
        synchronized (slot.lock) {
            return snapshot(slot);
        }
    }

    // Waiters count keeps a slot that is being read from being swept by cleanup.
    public Snapshot await(UUID operation, long revision, long millis) throws InterruptedException {
        var slot = slots.computeIfAbsent(operation, Slot::new);
        synchronized (slot.lock) {
            long end = System.nanoTime() + Math.max(1, millis) * 1_000_000L;
            slot.waiters++;
            try {
                while (slot.revision == revision) {
                    long remaining = (end - System.nanoTime()) / 1_000_000L;
                    if (remaining <= 0) {
                        break;
                    }
                    slot.lock.wait(remaining);
                }
            } finally {
                slot.waiters--;
            }
            return snapshot(slot);
        }
    }

    @Scheduled(initialDelay = 60_000, fixedDelay = 60_000)
    public void cleanup() {
        cleanup(System.nanoTime());
    }

    void cleanup(long now) {
        slots.forEach((operation, slot) -> {
            synchronized (slot.lock) {
                if (slot.waiters == 0 && now - slot.touched > IDLE_NANOS) {
                    slots.remove(operation, slot);
                }
            }
        });
    }

    int size() {
        return slots.size();
    }

    private Snapshot snapshot(Slot slot) {
        return slot.entry == null && !slot.finished
            ? null
            : new Snapshot(slot.user, slot.task, slot.operation, slot.entry, slot.createdAt, slot.text.toString(), slot.state, slot.revision, slot.reasoning, slot.finished);
    }

    public record Snapshot(UUID user, UUID task, UUID operation, UUID entry, Instant createdAt, String text,
                           String state, long revision, AiUpstream.Reasoning reasoning, boolean finished) {
    }

    private static final class Slot {
        private final UUID operation;
        private final Object lock = new Object();
        private final StringBuilder text = new StringBuilder();
        private UUID user, task, entry;
        private Instant createdAt;
        private AiUpstream.Reasoning reasoning;
        private String state = "IDLE";
        private boolean finished;
        private long revision, touched = System.nanoTime();
        private int waiters;

        private Slot(UUID operation) {
            this.operation = operation;
        }
    }
}
