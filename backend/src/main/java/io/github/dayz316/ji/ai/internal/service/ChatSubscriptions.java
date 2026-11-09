package io.github.dayz316.ji.ai.internal.service;

import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

/** Wake hints only: durable, user-scoped journal reads remain the source of truth. */
final class ChatSubscriptions implements AutoCloseable {
    private final ConcurrentHashMap<UUID, Set<Subscription>> users = new ConcurrentHashMap<>();

    Subscription register(UUID user) {
        var subscription = new Subscription(user);
        users.compute(user, (key, subscriptions) -> {
            if (subscriptions == null) subscriptions = ConcurrentHashMap.newKeySet();
            subscriptions.add(subscription);
            return subscriptions;
        });
        return subscription;
    }

    void signal(UUID user) {
        var subscriptions = users.get(user);
        if (subscriptions != null) subscriptions.forEach(Subscription::wake);
    }

    int size() { return users.values().stream().mapToInt(Set::size).sum(); }

    @Override public void close() {
        users.values().forEach(subscriptions -> subscriptions.forEach(Subscription::close));
    }

    final class Subscription implements AutoCloseable {
        private final UUID user;
        private final ArrayBlockingQueue<Boolean> signal = new ArrayBlockingQueue<>(1);
        private volatile boolean closed;

        private Subscription(UUID user) { this.user = user; }
        boolean closed() { return closed; }
        private void wake() { signal.offer(Boolean.TRUE); }

        void awaitNext(long queriedAt) throws InterruptedException {
            if (closed) return;
            signal.poll(200, TimeUnit.MILLISECONDS);
            long remaining = TimeUnit.MILLISECONDS.toNanos(50) - (System.nanoTime() - queriedAt);
            if (!closed && remaining > 0) TimeUnit.NANOSECONDS.sleep(remaining);
        }

        @Override public void close() {
            closed = true;
            users.computeIfPresent(user, (key, subscriptions) -> {
                subscriptions.remove(this);
                return subscriptions.isEmpty() ? null : subscriptions;
            });
            wake();
        }
    }
}
