package io.github.dayz316.ji.ai.internal.controller;

import io.github.dayz316.ji.ai.internal.service.ChatUpdates;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/ai")
public class ChatController {
    private final ChatUpdates chat;

    public ChatController(ChatUpdates chat) {
        this.chat = chat;
    }

    @GetMapping(value = "/events", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter events(@AuthenticationPrincipal UUID user, @RequestParam(required = false) @Min(0) Long after) {
        return chat.subscribe(user, after);
    }

    @GetMapping("/notifications")
    public ChatUpdates.Notices notices(@AuthenticationPrincipal UUID user, @RequestParam(defaultValue = "0") @Min(0) @Max(100000) int page) {
        return chat.notices(user, page);
    }

    @GetMapping("/notifications/unread")
    public Map<String, Long> unread(@AuthenticationPrincipal UUID user) {
        return Map.of("unread", chat.unread(user));
    }

    @PutMapping("/notifications/{id}/read")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    public void read(@AuthenticationPrincipal UUID user, @PathVariable UUID id) {
        chat.read(user, id);
    }
}
