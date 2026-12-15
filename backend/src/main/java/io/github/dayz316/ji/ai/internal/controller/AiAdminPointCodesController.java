package io.github.dayz316.ji.ai.internal.controller;

import io.github.dayz316.ji.ai.internal.service.AiModels.CreatePointCodeBatchInput;
import io.github.dayz316.ji.ai.internal.service.AiModels.CreatePointCodeBatchResult;
import io.github.dayz316.ji.ai.internal.service.AiModels.PointCodePage;
import io.github.dayz316.ji.ai.internal.service.AiModels.PointCodeStatus;
import io.github.dayz316.ji.ai.internal.service.AiPointRedemptionService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.UUID;

/**
 * Administrator endpoints for generating, listing, and revoking AI credit top-up codes.
 */
@RestController
@RequestMapping("/api/v1/admin/ai/point-codes")
public class AiAdminPointCodesController {
    private final AiPointRedemptionService pointCodes;

    public AiAdminPointCodesController(AiPointRedemptionService pointCodes) {
        this.pointCodes = pointCodes;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CreatePointCodeBatchResult create(@AuthenticationPrincipal UUID actor,
                                             @Valid @RequestBody CreateRequest body) {
        return pointCodes.createBatch(actor, new CreatePointCodeBatchInput(
            body.points(), body.count(), body.expiresAt(), body.batchNote()));
    }

    @GetMapping
    public PointCodePage list(@RequestParam(required = false) PointCodeStatus status,
                              @RequestParam(defaultValue = "0") int page,
                              @RequestParam(defaultValue = "20") int size) {
        return pointCodes.list(status, page, size);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void revoke(@PathVariable UUID id) {
        pointCodes.revoke(id);
    }

    public record CreateRequest(
        @Min(100) @Max(1_000_000) long points,
        @Min(1) @Max(50) int count,
        Instant expiresAt,
        @Size(max = 200, message = "{validation.textLength}") String batchNote
    ) {
    }
}
