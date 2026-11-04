package io.github.dayz316.ji.ai.internal.controller;

import io.github.dayz316.ji.ai.internal.service.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;
import java.util.*;
import static io.github.dayz316.ji.ai.internal.service.TaskModels.*;
import static io.github.dayz316.ji.ai.internal.service.PlanningModels.*;

@RestController
@RequestMapping("/api/v1/ai")
public class TaskController {
    private final TaskService tasks;
    private final AiMemoryService memories;
    public TaskController(TaskService tasks,AiMemoryService memories) { this.tasks=tasks; this.memories=memories; }
    @GetMapping("/tasks") public Slice<Card> list(@AuthenticationPrincipal UUID user,@RequestParam(defaultValue="ALL") String filter,@RequestParam(defaultValue="0") @Min(0) @Max(100000) int page) { return tasks.list(user,filter,page); }
    @PostMapping("/tasks") @ResponseStatus(HttpStatus.CREATED)
    public Task create(@AuthenticationPrincipal UUID user,@Valid @RequestBody Create input) { return tasks.create(user,input); }
    @GetMapping("/tasks/{id}") public Task get(@AuthenticationPrincipal UUID user,@PathVariable UUID id) { return tasks.get(user,id); }
    @GetMapping("/tasks/{id}/entries") public Slice<Entry> entries(@AuthenticationPrincipal UUID user,@PathVariable UUID id,@RequestParam(defaultValue="0") @Min(0) @Max(100000) int page) { return tasks.entries(user,id,page); }
    @GetMapping("/tasks/{id}/artifacts") public Slice<Artifact> artifacts(@AuthenticationPrincipal UUID user,@PathVariable UUID id,@RequestParam(defaultValue="0") @Min(0) @Max(100000) int page) { return tasks.artifacts(user,id,page); }
    @PostMapping("/tasks/{id}/turns") @ResponseStatus(HttpStatus.ACCEPTED)
    public Task turn(@AuthenticationPrincipal UUID user,@PathVariable UUID id,@Valid @RequestBody TurnInput input) { return tasks.submit(user,id,input); }
    @PutMapping("/tasks/{id}/draft") public Task draft(@AuthenticationPrincipal UUID user,@PathVariable UUID id,@Valid @RequestBody DraftUpdate input) { return tasks.draft(user,id,input); }
    @PostMapping("/tasks/{id}/apply") public Task apply(@AuthenticationPrincipal UUID user,@PathVariable UUID id,@Valid @RequestBody Apply input) { return tasks.apply(user,id,input); }
    @PostMapping("/tasks/{id}/cancel") public Task cancel(@AuthenticationPrincipal UUID user,@PathVariable UUID id,@Valid @RequestBody Mutation input) { return tasks.cancel(user,id,input); }
    @DeleteMapping("/tasks/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal UUID user,@PathVariable UUID id,@Valid @RequestBody TaskModels.Delete input) { tasks.delete(user,id,input); }
    @PostMapping("/tasks/{id}/memory-decisions") public Task decide(@AuthenticationPrincipal UUID user,@PathVariable UUID id,@Valid @RequestBody MemoryDecision input) { return tasks.memoryDecision(user,id,input); }
    @GetMapping("/memories") public List<Memory> memories(@AuthenticationPrincipal UUID user) { return memories.list(user); }
    @PutMapping("/memories/{id}") public List<Memory> memory(@AuthenticationPrincipal UUID user,@PathVariable UUID id,@Valid @RequestBody MemoryUpdate input) { return memories.update(user,id,input); }
    @DeleteMapping("/memories/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteMemory(@AuthenticationPrincipal UUID user,@PathVariable UUID id,@Valid @RequestBody Mutation input) { memories.delete(user,id,input); }
}
