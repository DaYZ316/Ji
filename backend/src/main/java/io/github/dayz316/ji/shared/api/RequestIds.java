package io.github.dayz316.ji.shared.api;

import org.slf4j.MDC;

/**
 * Public request-correlation helpers for async work outside the shared module.
 */
public final class RequestIds {
    public static final String MDC_KEY = "requestId";

    private RequestIds() {
    }

    public static String current() {
        return MDC.get(MDC_KEY);
    }

    public static Scope open(String id) {
        String previous = MDC.get(MDC_KEY);
        if (id == null) {
            MDC.remove(MDC_KEY);
        } else {
            MDC.put(MDC_KEY, id);
        }
        return new Scope(previous);
    }

    public static Runnable wrap(Runnable task) {
        String id = current();
        return () -> {
            try (var ignored = open(id)) {
                task.run();
            }
        };
    }

    public record Scope(String previous) implements AutoCloseable {
        @Override
        public void close() {
            if (previous == null) {
                MDC.remove(MDC_KEY);
            } else {
                MDC.put(MDC_KEY, previous);
            }
        }
    }
}
