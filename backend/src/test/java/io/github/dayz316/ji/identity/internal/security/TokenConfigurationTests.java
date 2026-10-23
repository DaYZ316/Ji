package io.github.dayz316.ji.identity.internal.security;

import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

import java.time.Clock;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class TokenConfigurationTests {
    @Test
    void productionRequiresStrongKeyAndSecureCookies() {
        var prod = new MockEnvironment();
        prod.setActiveProfiles("prod");
        assertThrows(IllegalStateException.class, () -> new TokenService("", prod, Clock.systemUTC()));
        assertThrows(IllegalStateException.class, () -> new TokenService("c2hvcnQ=", prod, Clock.systemUTC()));
        prod.setProperty("app.auth.cookie-secure", "false");
        assertThrows(IllegalStateException.class, () -> new TokenService("dGVzdC1vbmx5LXJhbmRvbS1rZXktMzItYnl0ZXMtbG9uZyE=", prod, Clock.systemUTC()));
    }

    @Test
    void developmentCanGenerateTemporaryKey() {
        var dev = new MockEnvironment();
        dev.setActiveProfiles("dev");
        assertDoesNotThrow(() -> new TokenService("", dev, Clock.systemUTC()));
    }
}
