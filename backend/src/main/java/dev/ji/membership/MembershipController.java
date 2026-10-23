package dev.ji.membership;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/membership")
public class MembershipController {
    private final MembershipService memberships;
    public MembershipController(MembershipService memberships) { this.memberships = memberships; }
    @GetMapping("/me") public MembershipService.MembershipView me(@AuthenticationPrincipal UUID user) { return memberships.current(user); }
}
