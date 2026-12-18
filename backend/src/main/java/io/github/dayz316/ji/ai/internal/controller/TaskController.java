package io.github.dayz316.ji.ai.internal.controller;

import io.github.dayz316.ji.ai.internal.service.*;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.time.Duration;
import java.util.List;
import java.util.UUID;

import static io.github.dayz316.ji.ai.internal.service.PlanningModels.Mutation;
import static io.github.dayz316.ji.ai.internal.service.PlanningModels.TurnInput;
import static io.github.dayz316.ji.ai.internal.service.TaskModels.*;

@RestController
@RequestMapping("/api/v1/ai")
public class TaskController {
    private final TaskService tasks;
    private final AiMemoryService memories;
    private final AgentRuntime agent;
    private final ChatStreamService streams;

    public TaskController(TaskService tasks, AiMemoryService memories, AgentRuntime agent, ChatStreamService streams) {
        this.tasks = tasks;
        this.memories = memories;
        this.agent = agent;
        this.streams = streams;
    }

    @GetMapping("/agent-preferences")
    public AgentModels.Defaults defaults(@AuthenticationPrincipal UUID user) {
        return agent.defaults(user);
    }

    @PutMapping("/agent-preferences")
    public AgentModels.Defaults defaults(@AuthenticationPrincipal UUID user, @Valid @RequestBody AgentModels.DefaultsInput input) {
        return agent.defaults(user, input);
    }

    @GetMapping("/tasks/{id}/tools")
    public List<AgentModels.ToolView> tools(@AuthenticationPrincipal UUID user, @PathVariable UUID id) {
        return agent.list(user, id);
    }

    @PostMapping("/tasks/{id}/stop")
    public Task stop(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @Valid @RequestBody Mutation input) {
        agent.stop(user, id, input);
        return tasks.get(user, id);
    }

    @GetMapping("/tasks")
    public Slice<Card> list(@AuthenticationPrincipal UUID user, @RequestParam(defaultValue = "ALL") String filter, @RequestParam(defaultValue = "0") @Min(0) @Max(100000) int page) {
        return tasks.list(user, filter, page);
    }

    @PostMapping("/tasks")
    @ResponseStatus(HttpStatus.CREATED)
    public Task create(@AuthenticationPrincipal UUID user, @Valid @RequestBody Create input) {
        return tasks.create(user, input);
    }

    @GetMapping("/tasks/{id}")
    public Task get(@AuthenticationPrincipal UUID user, @PathVariable UUID id) {
        return tasks.get(user, id);
    }

    @GetMapping("/tasks/{id}/entries")
    public Slice<Entry> entries(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @RequestParam(defaultValue = "0") @Min(0) @Max(100000) int page) {
        return tasks.entries(user, id, page);
    }

    @GetMapping("/tasks/{id}/images/{imageId}")
    public ResponseEntity<byte[]> image(@AuthenticationPrincipal UUID user, @PathVariable UUID id,
                                        @PathVariable UUID imageId) {
        var img = agent.loadImage(user, id, imageId);
        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType(img.mediaType()))
            .cacheControl(CacheControl.maxAge(Duration.ofHours(1)).cachePrivate())
            .body(img.bytes());
    }

    @GetMapping("/tasks/{id}/snapshot")
    public java.util.Map<String, Object> snapshot(@AuthenticationPrincipal UUID user, @PathVariable UUID id) {
        return streams.snapshotPayload(user, id);
    }

    @GetMapping(value = "/tasks/{id}/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream(@AuthenticationPrincipal UUID user, @PathVariable UUID id, HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-cache, no-transform");
        response.setHeader("X-Accel-Buffering", "no");
        return streams.open(user, id);
    }

    @GetMapping("/tasks/{id}/artifacts")
    public Slice<Artifact> artifacts(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @RequestParam(defaultValue = "0") @Min(0) @Max(100000) int page) {
        return tasks.artifacts(user, id, page);
    }

    @PostMapping("/tasks/{id}/turns")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public Task turn(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @Valid @RequestBody TurnInput input) {
        return tasks.submit(user, id, input);
    }

    @PostMapping("/tasks/{id}/entries/{entryId}/resubmit")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public Task resubmit(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @PathVariable UUID entryId,
                         @Valid @RequestBody Resubmit input) {
        return tasks.resubmit(user, id, entryId, input);
    }

    @PutMapping("/tasks/{id}/draft")
    public Task draft(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @Valid @RequestBody DraftUpdate input) {
        return tasks.draft(user, id, input);
    }

    @PutMapping("/tasks/{id}/entries/{entryId}/feedback")
    public FeedbackUpdate feedback(@AuthenticationPrincipal UUID user, @PathVariable UUID id,
                                   @PathVariable UUID entryId, @Valid @RequestBody FeedbackUpdate input) {
        return tasks.feedback(user, id, entryId, input);
    }

    @PostMapping("/tasks/{id}/apply")
    public Task apply(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @Valid @RequestBody Apply input) {
        return tasks.apply(user, id, input);
    }

    @PostMapping("/tasks/{id}/cancel")
    public Task cancel(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @Valid @RequestBody Mutation input) {
        return tasks.cancel(user, id, input);
    }

    @DeleteMapping("/tasks/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @Valid @RequestBody TaskModels.Delete input) {
        tasks.delete(user, id, input);
    }

    @PostMapping("/tasks/{id}/memory-decisions")
    public Task decide(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @Valid @RequestBody MemoryDecision input) {
        return tasks.memoryDecision(user, id, input);
    }

    @GetMapping("/memories")
    public List<Memory> memories(@AuthenticationPrincipal UUID user) {
        return memories.list(user);
    }

    @PutMapping("/memories/{id}")
    public List<Memory> memory(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @Valid @RequestBody MemoryUpdate input) {
        return memories.update(user, id, input);
    }

    @DeleteMapping("/memories/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteMemory(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @Valid @RequestBody Mutation input) {
        memories.delete(user, id, input);
    }
}
