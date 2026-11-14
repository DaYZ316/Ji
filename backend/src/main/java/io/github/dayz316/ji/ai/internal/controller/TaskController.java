package io.github.dayz316.ji.ai.internal.controller;

import io.github.dayz316.ji.ai.internal.service.*;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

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
    private final ChatLiveStream chat;

    public TaskController(TaskService tasks, AiMemoryService memories, AgentRuntime agent, ChatLiveStream chat) {
        this.tasks = tasks;
        this.memories = memories;
        this.agent = agent;
        this.chat = chat;
    }

    @GetMapping("/agent-preferences")
    public AgentModels.Defaults defaults(@AuthenticationPrincipal UUID user) {
        return agent.defaults(user);
    }

    @PutMapping("/agent-preferences")
    public AgentModels.Defaults defaults(@AuthenticationPrincipal UUID user, @Valid @RequestBody AgentModels.DefaultsInput input) {
        return agent.defaults(user, input);
    }

    @PutMapping("/tasks/{id}/permission")
    public Task permission(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @Valid @RequestBody AgentModels.PermissionInput input) {
        agent.permission(user, id, input);
        return tasks.get(user, id);
    }

    @GetMapping("/tasks/{id}/tools")
    public List<AgentModels.ToolView> tools(@AuthenticationPrincipal UUID user, @PathVariable UUID id) {
        return agent.list(user, id);
    }

    @PutMapping("/tasks/{id}/tools/{call}/draft")
    public Task toolDraft(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @PathVariable UUID call, @Valid @RequestBody AgentModels.ToolDraft input) {
        agent.draft(user, id, call, input);
        return tasks.get(user, id);
    }

    @PostMapping("/tasks/{id}/tools/{call}/decision")
    public Task decision(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @PathVariable UUID call, @Valid @RequestBody AgentModels.Decision input) {
        agent.decision(user, id, call, input);
        return tasks.get(user, id);
    }

    @PostMapping("/tasks/{id}/tools/{call}/client-result")
    public Task clientResult(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @PathVariable UUID call, @Valid @RequestBody AgentModels.ClientResult input) {
        agent.clientResult(user, id, call, input);
        return tasks.get(user, id);
    }

    @PostMapping("/tasks/{id}/continue")
    public Task resume(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @Valid @RequestBody Mutation input) {
        agent.resume(user, id, input);
        return tasks.get(user, id);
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

    @GetMapping(value = "/tasks/{id}/live", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter live(@AuthenticationPrincipal UUID user, @PathVariable UUID id, HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-cache, no-transform");
        response.setHeader("X-Accel-Buffering", "no");
        return chat.open(user, id);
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
