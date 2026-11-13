package io.github.dayz316.ji.ai.internal.service;

import java.util.function.Consumer;

/**
 * Only provider-visible reasoning is sent to the client; native continuation stays server-side.
 */
final class AgentReasoning {
    private AgentReasoning() {
    }

    interface Sink extends Consumer<String> {
        void reasoning(String delta, String kind);

        void reasoningComplete();
    }

    static final class Trace {
        private final Consumer<String> sink;
        private final StringBuilder text = new StringBuilder();
        private String kind = "THINKING";

        Trace(Consumer<String> sink) {
            this.sink = sink;
        }

        void append(String delta, String type) {
            if (delta.isEmpty()) {
                return;
            }
            text.append(delta);
            kind = type;
            if (sink instanceof Sink target) {
                target.reasoning(delta, type);
            }
        }

        void finish() {
            if (sink instanceof Sink target) {
                target.reasoningComplete();
            }
        }

        AiUpstream.Reasoning value() {
            return text.isEmpty() ? null : new AiUpstream.Reasoning(text.toString(), kind, "COMPLETE");
        }
    }
}
