package io.github.dayz316.ji.ai.internal.service;

import org.springframework.stereotype.Service;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.*;

/** Best-effort in-process text fan-out; durable snapshots and the event journal remain authoritative. */
@Service
public class ChatLiveText {
    public record Snapshot(String text,String streamState,long revision,AiUpstream.Reasoning reasoning) {
        public Map<String,Object> data() {
            var value=new LinkedHashMap<String,Object>(); value.put("text",text); value.put("streamState",streamState);
            value.put("revision",revision); if(reasoning!=null) value.put("reasoning",reasoning); return value;
        }
    }
    public interface View {
        UUID user(); UUID task(); UUID operation(); UUID entry(); Instant createdAt();
        String text(); String state(); long revision();
        default Snapshot snapshot() { return new Snapshot(text(),state(),revision(),null); }
    }
    private final ConcurrentHashMap<UUID,Set<View>> views=new ConcurrentHashMap<>();
    private final ChatSignals signals;
    public ChatLiveText(ChatSignals signals) { this.signals=signals; }
    public void register(View view) { views.computeIfAbsent(view.user(),user->ConcurrentHashMap.newKeySet()).add(view); }
    // A live wake only shortens display latency; it must never fail the owning turn.
    public void touch(View view) {
        try { signals.live(view.user()); }
        catch(RuntimeException ignored) { /* The durable snapshot still reports its own failure. */ }
    }
    public List<View> active(UUID user) { var found=views.get(user); return found==null?List.of():List.copyOf(found); }
    public void remove(View view) {
        views.computeIfPresent(view.user(),(user,found)->{ found.remove(view); return found.isEmpty()?null:found; });
    }
}
