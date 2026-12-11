package io.github.dayz316.ji.membership.internal.controller;

import io.github.dayz316.ji.membership.api.MembershipQueries;
import io.github.dayz316.ji.membership.api.MembershipView;
import io.github.dayz316.ji.membership.internal.service.MembershipRedemptionService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/membership")
public class MembershipController {
    private final MembershipQueries memberships;
    private final MembershipRedemptionService redemptions;

    public MembershipController(MembershipQueries memberships, MembershipRedemptionService redemptions) {
        this.memberships = memberships;
        this.redemptions = redemptions;
    }

    @GetMapping("/me")
    public MembershipView me(@AuthenticationPrincipal UUID user) {
        return memberships.current(user);
    }

    @PostMapping("/redeem")
    public MembershipView redeem(@AuthenticationPrincipal UUID user, @Valid @RequestBody RedeemRequest body) {
        return redemptions.redeem(user, body.code(), Boolean.TRUE.equals(body.confirmSwitch()));
    }

    public record RedeemRequest(
        @NotBlank(message = "{validation.required}") @Size(max = 64, message = "{validation.textLength}") String code,
        Boolean confirmSwitch
    ) {
    }
}
