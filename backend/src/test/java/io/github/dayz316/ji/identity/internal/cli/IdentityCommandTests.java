package io.github.dayz316.ji.identity.internal.cli;

import io.github.dayz316.ji.identity.internal.service.IdentityAdministration;
import org.junit.jupiter.api.Test;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.mock.env.MockEnvironment;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

class IdentityCommandTests {
    @Test
    void bothProfileAndExplicitSwitchAreRequired() {
        for (boolean profile : new boolean[]{false, true})
            for (boolean enabled : new boolean[]{false, true}) {
                var runner = new ApplicationContextRunner().withUserConfiguration(IdentityCommand.class)
                    .withBean(IdentityAdministration.class, () -> mock(IdentityAdministration.class))
                    .withPropertyValues("app.identity.command-enabled=" + enabled);
                if (profile) runner = runner.withInitializer(c -> c.getEnvironment().setActiveProfiles("identity-cli"));
                boolean expected = profile && enabled;
                runner.run(c -> assertEquals(expected ? 1 : 0, c.getBeansOfType(IdentityCommand.class).size()));
            }
    }

    @Test
    void commandValidatesArgumentsAndUsesEnvironmentPassword() {
        var administration = mock(IdentityAdministration.class);
        var environment = new MockEnvironment().withProperty("ADMIN_INITIAL_PASSWORD", "test-only-123");
        var command = new IdentityCommand(administration, environment);
        assertThrows(IllegalArgumentException.class, () -> command.run(new DefaultApplicationArguments()));
        assertThrows(IllegalArgumentException.class, () -> command.run(new DefaultApplicationArguments("--action=delete")));
        assertThrows(IllegalArgumentException.class, () -> command.run(new DefaultApplicationArguments("--action=promote", "--user-id=bad")));
        command.run(new DefaultApplicationArguments("--action=initialize"));
        verify(administration).initialize("test-only-123");
        UUID id = UUID.randomUUID();
        command.run(new DefaultApplicationArguments("--action=promote", "--user-id=" + id));
        verify(administration).promote(id);
    }
}
