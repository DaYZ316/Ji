package io.github.dayz316.ji.ai.internal.service;

import org.junit.jupiter.api.Test;
import java.time.Instant;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;

class ChatLiveTextTests {
    private record View(UUID user,UUID task,UUID operation,UUID entry,Instant createdAt,String text,String state,long revision)
        implements ChatLiveText.View {}
    @Test void viewsAreUserScopedRemovedAndBestEffort() {
        try(var signals=new ChatSignals(false,"","")) {
            var live=new ChatLiveText(signals);
            var owner=UUID.randomUUID();
            var view=new View(owner,UUID.randomUUID(),UUID.randomUUID(),UUID.randomUUID(),Instant.now(),"你","STREAMING",1);
            live.register(view);
            assertEquals(List.of(view),live.active(owner));
            assertTrue(live.active(UUID.randomUUID()).isEmpty());
            assertDoesNotThrow(()->live.touch(view));
            live.remove(view); assertTrue(live.active(owner).isEmpty());
            assertDoesNotThrow(()->live.remove(view));
            signals.close(); assertDoesNotThrow(()->live.touch(view));
        }
    }
}
