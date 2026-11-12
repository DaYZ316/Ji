package io.github.dayz316.ji.identity.internal.security;

import io.github.dayz316.ji.identity.internal.config.AuthProperties;
import io.github.dayz316.ji.support.TestConfig;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

import java.time.Clock;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class TokenConfigurationTests {
    private AuthProperties auth(String key, boolean secure) {
        return new AuthProperties(key, secure, null, TestConfig.oauth("", "", ""), TestConfig.oauth("", "", ""), null);
    }

    @Test
    void productionRequiresStrongKeyAndSecureCookies() {
        var prod = new MockEnvironment();
        prod.setActiveProfiles("prod");
        assertThrows(IllegalStateException.class, () -> new TokenService(auth("", true), prod, Clock.systemUTC()));
        assertThrows(IllegalStateException.class, () -> new TokenService(auth("c2hvcnQ=", true), prod, Clock.systemUTC()));
        assertThrows(IllegalStateException.class,
            () -> new TokenService(auth("dGVzdC1vbmx5LXJhbmRvbS1rZXktMzItYnl0ZXMtbG9uZyE=", false), prod, Clock.systemUTC()));
    }

    @Test
    void developmentCanGenerateTemporaryKey() {
        var dev = new MockEnvironment();
        dev.setActiveProfiles("dev");
        assertDoesNotThrow(() -> new TokenService(auth("", false), dev, Clock.systemUTC()));
    }
}
