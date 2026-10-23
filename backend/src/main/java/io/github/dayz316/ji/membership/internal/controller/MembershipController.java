package io.github.dayz316.ji.membership.internal.controller;

import io.github.dayz316.ji.membership.api.MembershipQueries;
import io.github.dayz316.ji.membership.api.MembershipView;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/membership")
public class MembershipController {
    private final MembershipQueries memberships;

    public MembershipController(MembershipQueries memberships) {
        this.memberships = memberships;
    }

    @GetMapping("/me")
    public MembershipView me(@AuthenticationPrincipal UUID user) {
        return memberships.current(user);
    }
}
