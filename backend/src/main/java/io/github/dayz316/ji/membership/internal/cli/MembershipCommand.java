package io.github.dayz316.ji.membership.internal.cli;

import io.github.dayz316.ji.membership.api.MembershipTier;
import io.github.dayz316.ji.membership.internal.service.MembershipService;
import org.jspecify.annotations.NonNull;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Instant;
import java.util.UUID;

@Component
@Profile("membership-cli")
@ConditionalOnProperty(name = "app.membership.command-enabled", havingValue = "true")
public class MembershipCommand implements ApplicationRunner {
    private final MembershipService memberships;
    private final Clock clock;

    public MembershipCommand(MembershipService memberships, Clock clock) {
        this.memberships = memberships;
        this.clock = clock;
    }

    private String option(ApplicationArguments args, String key) {
        var values = args.getOptionValues(key);
        if (values == null || values.size() != 1 || values.getFirst().isBlank()) {
            throw new IllegalArgumentException("Exactly one --" + key + " is required");
        }
        return values.getFirst();
    }

    @Override
    public void run(@NonNull ApplicationArguments args) {
        UUID userId = UUID.fromString(option(args, "user-id"));
        String reason = option(args, "reason");
        switch (option(args, "action")) {
            case "grant" -> memberships.grant(userId, MembershipTier.valueOf(option(args, "tier")),
                args.containsOption("starts-at") ? Instant.parse(option(args, "starts-at")) : clock.instant(),
                args.containsOption("expires-at") ? Instant.parse(option(args, "expires-at")) : null, reason);
            case "revoke" -> memberships.revoke(userId, reason);
            default -> throw new IllegalArgumentException("action must be grant or revoke");
        }
        System.out.println("会员操作完成，用户：" + userId);
    }
}
