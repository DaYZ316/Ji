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
        assertThrows(IllegalStateException.class, () -> auth("", true).validate(true));
        assertThrows(IllegalStateException.class,
            () -> auth("dGVzdC1vbmx5LXJhbmRvbS1rZXktMzItYnl0ZXMtbG9uZyE=", false).validate(true));
        assertThrows(IllegalStateException.class,
            () -> new TokenService(auth("c2hvcnQ=", true), Clock.systemUTC()));
    }

    @Test
    void developmentCanGenerateTemporaryKey() {
        assertDoesNotThrow(() -> new TokenService(auth("", false), Clock.systemUTC()));
    }
}
