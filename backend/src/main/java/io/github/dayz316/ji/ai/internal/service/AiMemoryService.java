package io.github.dayz316.ji.ai.internal.service;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import io.github.dayz316.ji.ai.internal.entity.AiMemory;
import io.github.dayz316.ji.ai.internal.mapper.AiMemoryMapper;
import io.github.dayz316.ji.identity.api.TrainingProfileQueries;
import io.github.dayz316.ji.identity.api.TrainingProfileUpdates;
import io.github.dayz316.ji.identity.api.UserDirectory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static io.github.dayz316.ji.ai.internal.service.AiService.problem;
import static io.github.dayz316.ji.ai.internal.service.PlanningModels.MemoryProposal;
import static io.github.dayz316.ji.ai.internal.service.PlanningModels.Mutation;
import static io.github.dayz316.ji.ai.internal.service.TaskModels.*;

@Service
public class AiMemoryService {
    private final AiMemoryMapper memories;
    private final TrainingProfileQueries profiles;
    private final TrainingProfileUpdates updates;
    private final UserDirectory users;
    private final TaskHistory history;
    private final Clock clock;

    public AiMemoryService(AiMemoryMapper memories, TrainingProfileQueries profiles, TrainingProfileUpdates updates, UserDirectory users, TaskHistory history, Clock clock) {
        this.memories = memories;
        this.profiles = profiles;
        this.updates = updates;
        this.users = users;
        this.history = history;
        this.clock = clock;
    }

    public List<Memory> list(UUID user) {
        return memories.selectList(new QueryWrapper<AiMemory>().eq("user_id", user).orderByDesc("updated_at", "id"))
            .stream().map(m -> new Memory(m.id, m.content, m.version, m.sourceTaskId, m.updatedAt)).toList();
    }

    public List<MemoryOffer> offers(UUID user, List<MemoryProposal> proposals, List<String> messages) {
        var body = profiles.trainingProfile(user);
        var ids = new HashSet<String>();
        return proposals.stream().filter(p -> ids.add(p.id()) && messages.stream().anyMatch(m -> m.contains(p.evidence())))
            .filter(p -> Set.of("preference", "trainingGoal", "trainingExperience", "trainingLocation", "trainingLimitations").contains(p.field()))
            .filter(p -> p.value().length() <= ("preference".equals(p.field()) ? 1000 : "trainingLimitations".equals(p.field()) ? 500 : 200))
            .filter(p -> !"trainingExperience".equals(p.field()) || Set.of("BEGINNER", "SOME", "REGULAR").contains(p.value()))
            .map(p -> new MemoryOffer(p.id(), p.field(), p.value(), p.evidence(), switch (p.field()) {
                case "trainingGoal" -> body.trainingGoal();
                case "trainingExperience" -> body.trainingExperience();
                case "trainingLocation" -> body.trainingLocation();
                case "trainingLimitations" -> body.trainingLimitations();
                default -> null;
            })).toList();
    }

    public void accept(UUID user, UUID task, MemoryOffer offer) {
        if (!"preference".equals(offer.field())) {
            updates.confirmTrainingPreference(user, offer.field(), offer.previousValue(), offer.value());
            return;
        }
        var existing = memories.selectList(new QueryWrapper<AiMemory>().eq("user_id", user));
        if (existing.stream().anyMatch(m -> m.content.equals(offer.value()))) {
            return;
        }
        if (existing.size() >= 100) {
            throw problem(400, "AI_MEMORY_LIMIT");
        }
        var row = new AiMemory();
        row.id = UUID.randomUUID();
        row.userId = user;
        row.sourceTaskId = task;
        row.content = offer.value();
        row.version = 0L;
        row.createdAt = clock.instant();
        row.updatedAt = row.createdAt;
        memories.insert(row);
    }

    @Transactional
    public List<Memory> update(UUID user, UUID id, MemoryUpdate input) {
        users.lockExisting(user);
        if (history.replay(user, input.operationId(), null, "MEMORY_UPDATE", List.of(id, input)) != null) {
            return list(user);
        }
        var row = owned(user, id, input.version());
        row.content = input.content().strip();
        row.version++;
        row.updatedAt = clock.instant();
        memories.updateById(row);
        history.done(user, input.operationId(), null, "MEMORY_UPDATE", List.of(id, input), null);
        return list(user);
    }

    @Transactional
    public void delete(UUID user, UUID id, Mutation input) {
        users.lockExisting(user);
        if (history.replay(user, input.operationId(), null, "MEMORY_DELETE", List.of(id, input)) != null) {
            return;
        }
        memories.deleteById(owned(user, id, input.version()).id);
        history.done(user, input.operationId(), null, "MEMORY_DELETE", List.of(id, input), null);
    }

    public void deleteFromTask(UUID user, UUID task) {
        memories.delete(new QueryWrapper<AiMemory>().eq("user_id", user).eq("source_task_id", task));
    }

    private AiMemory owned(UUID user, UUID id, long version) {
        var row = memories.selectOne(new QueryWrapper<AiMemory>().eq("id", id).eq("user_id", user));
        if (row == null) {
            throw problem(404, "AI_PLANNING_NOT_FOUND");
        }
        if (row.version != version) {
            throw problem(409, "AI_PLANNING_CONFLICT");
        }
        return row;
    }
}
