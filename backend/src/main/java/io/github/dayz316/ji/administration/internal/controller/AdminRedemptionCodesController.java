package io.github.dayz316.ji.administration.internal.controller;

import io.github.dayz316.ji.membership.api.MembershipRedemptionAdministration;
import io.github.dayz316.ji.membership.api.MembershipRedemptionAdministration.CodePage;
import io.github.dayz316.ji.membership.api.MembershipRedemptionAdministration.CreateBatchInput;
import io.github.dayz316.ji.membership.api.MembershipRedemptionAdministration.CreateBatchResult;
import io.github.dayz316.ji.membership.api.MembershipTier;
import io.github.dayz316.ji.membership.api.RedemptionCodeStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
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
 * Administrator endpoints for generating, listing, and revoking membership redemption codes.
 */
@RestController
@RequestMapping("/api/v1/admin/membership/codes")
public class AdminRedemptionCodesController {
    private final MembershipRedemptionAdministration redemptions;

    public AdminRedemptionCodesController(MembershipRedemptionAdministration redemptions) {
        this.redemptions = redemptions;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CreateBatchResult create(@AuthenticationPrincipal UUID actor,
                                    @Valid @RequestBody CreateRequest body) {
        return redemptions.createBatch(actor, new CreateBatchInput(
            body.tier(), body.durationDays(), body.count(), body.expiresAt(), body.batchNote()));
    }

    @GetMapping
    public CodePage list(@RequestParam(required = false) RedemptionCodeStatus status,
                         @RequestParam(required = false) MembershipTier tier,
                         @RequestParam(defaultValue = "0") int page,
                         @RequestParam(defaultValue = "20") int size) {
        return redemptions.list(status, tier, page, size);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void revoke(@PathVariable UUID id) {
        redemptions.revoke(id);
    }

    public record CreateRequest(
        @NotNull(message = "{validation.required}") MembershipTier tier,
        @Min(1) @Max(3650) Integer durationDays,
        @Min(1) @Max(50) int count,
        Instant expiresAt,
        @Size(max = 200, message = "{validation.textLength}") String batchNote
    ) {
    }
}
