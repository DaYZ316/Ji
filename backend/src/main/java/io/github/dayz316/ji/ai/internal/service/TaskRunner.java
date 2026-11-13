package io.github.dayz316.ji.ai.internal.service;

import org.springframework.stereotype.Service;

import java.util.UUID;

import static io.github.dayz316.ji.ai.internal.service.AiService.problem;

@Service
public class TaskRunner {
    private final TaskService tasks;
    private final PlanningService planning;

    public TaskRunner(TaskService tasks, PlanningService planning) {
        this.tasks = tasks;
        this.planning = planning;
    }

    public void run(UUID user, UUID task, UUID operation, String message) {
        try {
            var current = tasks.get(user, task);
            if (!operation.equals(current.operationId()) || !current.processing()) {
                return;
            }
            tasks.process(user, task, new PlanningModels.TurnInput(operation, current.version(), message));
        } catch (RuntimeException ex) {
            planning.failTurn(user, task, operation, ex instanceof io.github.dayz316.ji.shared.api.ApiProblem p ? p : problem(502, "AI_UPSTREAM_FAILED"));
        }
    }

    public void recover() {
        planning.cleanup();
    }
}
