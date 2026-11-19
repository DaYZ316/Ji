package io.github.dayz316.ji.administration.internal.controller;

import io.github.dayz316.ji.administration.internal.service.AdminUserSearch;
import io.github.dayz316.ji.identity.api.UserStatus;
import io.github.dayz316.ji.membership.api.MembershipTier;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin/users")
public class AdminUsersController {
    private final AdminUserSearch users;

    public AdminUsersController(AdminUserSearch users) {
        this.users = users;
    }

    @GetMapping
    public AdminUserSearch.Result list(@RequestParam(defaultValue = "") String query,
                                       @RequestParam(defaultValue = "0") int page,
                                       @RequestParam(defaultValue = "10") int size,
                                       @RequestParam(required = false) UserStatus status) {
        return users.list(query, page, size, status);
    }

    @GetMapping("/{id}")
    public AdminUserSearch.Detail detail(@PathVariable UUID id) {
        return users.detail(id);
    }

    @PutMapping("/{id}/status")
    public AdminUserSearch.Detail status(@AuthenticationPrincipal UUID actor, @PathVariable UUID id,
                                         @Valid @RequestBody StatusRequest body) {
        return users.changeStatus(actor, id, body.status(), body.reason());
    }

    @PutMapping("/{id}/membership")
    public AdminUserSearch.Detail membership(@AuthenticationPrincipal UUID actor, @PathVariable UUID id,
                                             @Valid @RequestBody MembershipRequest body) {
        return users.changeMembership(actor, id, body.tier());
    }

    public record StatusRequest(@NotNull(message = "{validation.required}") UserStatus status,
                                @NotBlank(message = "{validation.statusReason}") @Size(max = 200, message = "{validation.statusReason}") String reason) {
        public StatusRequest {
            reason = reason == null ? null : reason.strip();
        }
    }

    public record MembershipRequest(@NotNull(message = "{validation.required}") MembershipTier tier) {
    }
}
