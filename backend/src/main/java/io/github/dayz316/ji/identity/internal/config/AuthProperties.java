package io.github.dayz316.ji.identity.internal.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import java.net.URI;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;

/**
 * Authentication and OAuth settings owned by the identity module.
 * Secrets are intentionally excluded from the generated toString().
 */
@ConfigurationProperties("app.auth")
@Validated
public record AuthProperties(
    String signingKey,
    boolean cookieSecure,
    Cleanup cleanup,
    OAuthProvider github,
    OAuthProvider google,
    OAuthHttp oauthHttp
) {
    public AuthProperties {
        signingKey = signingKey == null ? "" : signingKey.strip();
        cleanup = cleanup == null ? Cleanup.defaults() : cleanup;
        github = github == null ? OAuthProvider.defaults() : github;
        google = google == null ? OAuthProvider.defaults() : google;
        oauthHttp = oauthHttp == null ? OAuthHttp.defaults() : oauthHttp;
    }

    /**
     * Validated after binding so a failure names the missing environment variables, never the values.
     */
    public void validate(boolean production) {
        if (cleanup.interval() == null || cleanup.interval().compareTo(Duration.ofMinutes(1)) < 0) {
            throw new IllegalStateException("AUTH_CLEANUP_INTERVAL must be at least 1m");
        }
        if (production && !cookieSecure) {
            throw new IllegalStateException("Production authentication cookies must be secure");
        }
        if (production && signingKey.isBlank()) {
            throw new IllegalStateException("AUTH_SIGNING_KEY is required in prod");
        }
        if (!signingKey.isBlank()) {
            byte[] bytes;
            try {
                bytes = Base64.getDecoder().decode(signingKey);
            } catch (IllegalArgumentException ex) {
                throw new IllegalStateException("AUTH_SIGNING_KEY must be Base64 of at least 32 random bytes");
            }
            if (bytes.length < 32) {
                throw new IllegalStateException("AUTH_SIGNING_KEY must contain at least 32 random bytes (Base64)");
            }
        }
        github.validate("GITHUB_OAUTH", production, "/api/v1/auth/github/callback");
        google.validate("GOOGLE_OAUTH", production, "/api/v1/auth/oauth/google/callback");
        oauthHttp.validate();
    }

    @Override
    public String toString() {
        return "AuthProperties[signingKey=<redacted>, cookieSecure=" + cookieSecure + ", cleanup=" + cleanup
            + ", github=" + github + ", google=" + google + "]";
    }

    public record Cleanup(boolean enabled, Duration interval) {
        public Cleanup {
            interval = interval == null ? Duration.ofHours(1) : interval;
        }

        static Cleanup defaults() {
            return new Cleanup(true, Duration.ofHours(1));
        }
    }

    public record OAuthProvider(String clientId, String clientSecret, String callbackUrl) {
        public OAuthProvider {
            clientId = clientId == null ? "" : clientId.strip();
            clientSecret = clientSecret == null ? "" : clientSecret.strip();
            callbackUrl = callbackUrl == null ? "" : callbackUrl.strip();
        }

        static OAuthProvider defaults() {
            return new OAuthProvider("", "", "");
        }

        public boolean configured() {
            return !clientId.isEmpty() && !clientSecret.isEmpty() && !callbackUrl.isEmpty();
        }

        void validate(String prefix, boolean production, String expectedPath) {
            List<String> present = new ArrayList<>();
            List<String> missing = new ArrayList<>();
            if (!clientId.isEmpty()) {
                present.add(prefix + "_CLIENT_ID");
            } else {
                missing.add(prefix + "_CLIENT_ID");
            }
            if (!clientSecret.isEmpty()) {
                present.add(prefix + "_CLIENT_SECRET");
            } else {
                missing.add(prefix + "_CLIENT_SECRET");
            }
            if (!callbackUrl.isEmpty()) {
                present.add(prefix + "_CALLBACK_URL");
            } else {
                missing.add(prefix + "_CALLBACK_URL");
            }
            if (present.isEmpty()) {
                return;
            }
            if (!missing.isEmpty()) {
                throw new IllegalStateException("Incomplete OAuth configuration; missing: " + String.join(", ", missing));
            }
            final URI uri;
            try {
                uri = URI.create(callbackUrl);
            } catch (IllegalArgumentException ex) {
                throw new IllegalStateException(prefix + "_CALLBACK_URL is not a valid URL");
            }
            boolean loopback = "http".equals(uri.getScheme())
                && ("127.0.0.1".equals(uri.getHost()) || "localhost".equals(uri.getHost()));
            boolean https = "https".equals(uri.getScheme());
            if ((!https && !(!production && loopback)) || uri.getHost() == null || uri.getUserInfo() != null
                || uri.getQuery() != null || uri.getFragment() != null || !expectedPath.equals(uri.getPath())) {
                throw new IllegalStateException(prefix + "_CALLBACK_URL must be the fixed " + expectedPath + " callback"
                    + (production ? " over HTTPS" : " (HTTP loopback allowed in dev)"));
            }
        }

        @Override
        public String toString() {
            return "OAuthProvider[clientId=" + (clientId.isEmpty() ? "" : "<configured>")
                + ", clientSecret=<redacted>, callbackUrl=" + callbackUrl + "]";
        }
    }

    public record OAuthHttp(Duration connectTimeout, Duration readTimeout) {
        public OAuthHttp {
            connectTimeout = connectTimeout == null ? Duration.ofSeconds(5) : connectTimeout;
            readTimeout = readTimeout == null ? Duration.ofSeconds(10) : readTimeout;
        }

        static OAuthHttp defaults() {
            return new OAuthHttp(Duration.ofSeconds(5), Duration.ofSeconds(10));
        }

        void validate() {
            if (connectTimeout.isNegative() || connectTimeout.isZero()
                || readTimeout.compareTo(connectTimeout) < 0) {
                throw new IllegalStateException("OAuth HTTP timeouts must be positive and readTimeout >= connectTimeout");
            }
        }
    }
}
