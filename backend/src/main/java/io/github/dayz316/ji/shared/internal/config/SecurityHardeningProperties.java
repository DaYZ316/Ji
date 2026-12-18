package io.github.dayz316.ji.shared.internal.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.ConstructorBinding;
import org.springframework.validation.annotation.Validated;

import java.time.Duration;

/**
 * Shared HTTP rate-limiting and request-body size boundaries.
 */
@ConfigurationProperties("app.security")
@Validated
public record SecurityHardeningProperties(
    RateLimit rateLimit,
    BodyLimit bodyLimit
) {
    public SecurityHardeningProperties {
        rateLimit = rateLimit == null ? RateLimit.defaults() : rateLimit;
        bodyLimit = bodyLimit == null ? BodyLimit.defaults() : bodyLimit;
    }

    public void validate() {
        rateLimit.validate();
        bodyLimit.validate();
    }

    public record RateLimit(
        boolean enabled,
        int trustProxyHops,
        int maxKeys,
        Rule register,
        Rule login,
        Rule oauthStart,
        Rule refresh,
        Rule aiWrite,
        Rule avatarWrite,
        Rule accountExport,
        Rule accountDelete,
        Rule membershipRedeem
    ) {
        public RateLimit {
            register = register == null ? new Rule(5, Duration.ofMinutes(10)) : register;
            login = login == null ? new Rule(20, Duration.ofMinutes(5)) : login;
            oauthStart = oauthStart == null ? new Rule(20, Duration.ofMinutes(5)) : oauthStart;
            refresh = refresh == null ? new Rule(30, Duration.ofMinutes(1)) : refresh;
            aiWrite = aiWrite == null ? new Rule(30, Duration.ofMinutes(1)) : aiWrite;
            avatarWrite = avatarWrite == null ? new Rule(10, Duration.ofMinutes(5)) : avatarWrite;
            accountExport = accountExport == null ? new Rule(5, Duration.ofMinutes(5)) : accountExport;
            accountDelete = accountDelete == null ? new Rule(5, Duration.ofMinutes(15)) : accountDelete;
            membershipRedeem = membershipRedeem == null ? new Rule(10, Duration.ofMinutes(15)) : membershipRedeem;
        }

        public static RateLimit defaults() {
            return new RateLimit(
                true,
                0,
                50_000,
                new Rule(5, Duration.ofMinutes(10)),
                new Rule(20, Duration.ofMinutes(5)),
                new Rule(20, Duration.ofMinutes(5)),
                new Rule(30, Duration.ofMinutes(1)),
                new Rule(30, Duration.ofMinutes(1)),
                new Rule(10, Duration.ofMinutes(5)),
                new Rule(5, Duration.ofMinutes(5)),
                new Rule(5, Duration.ofMinutes(15)),
                new Rule(10, Duration.ofMinutes(15))
            );
        }

        void validate() {
            if (trustProxyHops < 0 || trustProxyHops > 10) {
                throw new IllegalStateException("SECURITY_TRUST_PROXY_HOPS must be between 0 and 10");
            }
            if (maxKeys < 100 || maxKeys > 500_000) {
                throw new IllegalStateException("RATE_LIMIT_MAX_KEYS must be between 100 and 500000");
            }
            register.validate("RATE_LIMIT_REGISTER");
            login.validate("RATE_LIMIT_LOGIN");
            oauthStart.validate("RATE_LIMIT_OAUTH");
            refresh.validate("RATE_LIMIT_REFRESH");
            aiWrite.validate("RATE_LIMIT_AI_WRITE");
            avatarWrite.validate("RATE_LIMIT_AVATAR_WRITE");
            accountExport.validate("RATE_LIMIT_ACCOUNT_EXPORT");
            accountDelete.validate("RATE_LIMIT_ACCOUNT_DELETE");
            membershipRedeem.validate("RATE_LIMIT_MEMBERSHIP_REDEEM");
        }
    }

    public record Rule(int maxRequests, Duration window) {
        public Rule {
            window = window == null ? Duration.ofMinutes(1) : window;
        }

        void validate(String prefix) {
            if (maxRequests < 1) {
                throw new IllegalStateException(prefix + "_MAX must be at least 1");
            }
            if (window.compareTo(Duration.ofSeconds(1)) < 0 || window.compareTo(Duration.ofHours(24)) > 0) {
                throw new IllegalStateException(prefix + "_WINDOW must be between 1s and 24h");
            }
        }
    }

    public record BodyLimit(
        boolean enabled,
        long defaultMaxBytes,
        long mealParseMaxBytes,
        long avatarMaxBytes,
        long chatTurnMaxBytes
    ) {
        private static final long MIN_BYTES = 1024L;
        private static final long MAX_BYTES = 16_777_216L;

        @ConstructorBinding
        public BodyLimit(
            boolean enabled,
            long defaultMaxBytes,
            long mealParseMaxBytes,
            long avatarMaxBytes,
            long chatTurnMaxBytes
        ) {
            this.enabled = enabled;
            this.defaultMaxBytes = defaultMaxBytes;
            this.mealParseMaxBytes = mealParseMaxBytes;
            this.avatarMaxBytes = avatarMaxBytes;
            this.chatTurnMaxBytes = chatTurnMaxBytes;
        }

        public BodyLimit(boolean enabled, long defaultMaxBytes, long mealParseMaxBytes, long avatarMaxBytes) {
            this(enabled, defaultMaxBytes, mealParseMaxBytes, avatarMaxBytes,
                Math.min(MAX_BYTES, Math.max(mealParseMaxBytes, 10_485_760L)));
        }

        public static BodyLimit defaults() {
            return new BodyLimit(true, 262_144L, 4_194_304L, 2_097_152L, 10_485_760L);
        }

        void validate() {
            if (defaultMaxBytes < MIN_BYTES || defaultMaxBytes > MAX_BYTES) {
                throw new IllegalStateException("BODY_LIMIT_DEFAULT_BYTES must be between 1024 and 16777216");
            }
            if (mealParseMaxBytes < defaultMaxBytes || mealParseMaxBytes > MAX_BYTES) {
                throw new IllegalStateException(
                    "BODY_LIMIT_MEAL_PARSE_BYTES must be between BODY_LIMIT_DEFAULT_BYTES and 16777216");
            }
            if (avatarMaxBytes < defaultMaxBytes || avatarMaxBytes > MAX_BYTES) {
                throw new IllegalStateException(
                    "BODY_LIMIT_AVATAR_BYTES must be between BODY_LIMIT_DEFAULT_BYTES and 16777216");
            }
            if (chatTurnMaxBytes < defaultMaxBytes || chatTurnMaxBytes > MAX_BYTES) {
                throw new IllegalStateException(
                    "BODY_LIMIT_CHAT_TURN_BYTES must be between BODY_LIMIT_DEFAULT_BYTES and 16777216");
            }
        }
    }
}
