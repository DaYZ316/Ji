package io.github.dayz316.ji.identity.internal.cli;

import io.github.dayz316.ji.identity.internal.service.IdentityAdministration;
import org.jspecify.annotations.NonNull;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

import java.util.UUID;

@Component
@Profile("identity-cli")
@ConditionalOnProperty(name = "app.identity.command-enabled", havingValue = "true")
public class IdentityCommand implements ApplicationRunner {
    private final IdentityAdministration administration;
    private final Environment environment;

    public IdentityCommand(IdentityAdministration administration, Environment environment) {
        this.administration = administration;
        this.environment = environment;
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
        UUID id;
        switch (option(args, "action")) {
            case "initialize" -> id = administration.initialize(environment.getProperty("ADMIN_INITIAL_PASSWORD"));
            case "promote" -> {
                id = UUID.fromString(option(args, "user-id"));
                administration.promote(id);
            }
            default -> throw new IllegalArgumentException("action must be initialize or promote");
        }
        System.out.println("管理员设置完成，用户：" + id);
    }
}
