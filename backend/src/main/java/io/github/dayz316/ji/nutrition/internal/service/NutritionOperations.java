package io.github.dayz316.ji.nutrition.internal.service;

import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.nutrition.internal.entity.NutritionOperation;
import io.github.dayz316.ji.nutrition.internal.mapper.NutritionOperationMapper;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.time.Instant;
import java.util.HexFormat;
import java.util.UUID;

import static io.github.dayz316.ji.nutrition.internal.service.NutritionRules.conflict;

/**
 * Idempotency, version and user-lock safeguards shared by nutrition use cases.
 */
@Component
@Transactional(propagation = Propagation.MANDATORY)
public class NutritionOperations {
    private final NutritionOperationMapper operations;
    private final UserDirectory users;
    private final Clock clock;
    private final JsonMapper json;

    public NutritionOperations(NutritionOperationMapper operations, UserDirectory users, Clock clock, JsonMapper json) {
        this.operations = operations;
        this.users = users;
        this.clock = clock;
        this.json = json;
    }

    public void lockUser(UUID user) {
        users.lockExisting(user);
    }

    public NutritionOperation replay(UUID user, UUID id, String kind, Object input) {
        var op = operations.selectById(id);
        if (op != null && (!op.userId.equals(user) || !op.kind.equals(kind) || !op.requestHash.equals(hash(input)))) {
            throw conflict("NUTRITION_OPERATION_CONFLICT", "problem.nutritionOperationConflict");
        }
        return op;
    }

    public void remember(UUID user, UUID id, String kind, Object input, UUID resource, Instant at) {
        var op = new NutritionOperation();
        op.id = id;
        op.userId = user;
        op.kind = kind;
        op.resourceId = resource;
        op.requestHash = hash(input);
        op.occurredAt = at;
        op.receivedAt = clock.instant();
        operations.insert(op);
    }

    public void eventTime(Instant at, Instant previous) {
        if (at == null || at.isAfter(clock.instant().plusSeconds(5)) || (previous != null && at.isBefore(previous))) {
            throw conflict("NUTRITION_TIME_INVALID", "problem.nutritionTimeInvalid");
        }
    }

    public void version(long current, long expected) {
        if (current != expected) {
            throw conflict("NUTRITION_VERSION_CONFLICT", "problem.nutritionVersionConflict");
        }
    }

    private String hash(Object input) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                .digest(json.writeValueAsString(input).getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }
}
