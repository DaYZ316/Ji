package io.github.dayz316.ji.ai.internal.config;

import io.github.dayz316.ji.ai.internal.service.AiModels.Source;
import io.github.dayz316.ji.membership.api.MembershipTier;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.EnumerablePropertySource;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

import java.util.Locale;
import java.util.UUID;

/**
 * Adapter for the intentionally dynamic per-user quota keys. Business services use typed methods
 * instead of reading the Environment. Invalid configured keys fail startup so a typo cannot
 * silently grant an unintended quota.
 */
@Component
public class AiLimits {
    private static final String USER_PREFIX = "AI_LIMIT_USER_";

    private final Environment environment;
    private final AiProperties.Limits defaults;

    public AiLimits(Environment environment, AiProperties properties) {
        this.environment = environment;
        this.defaults = properties.limits();
        validateOverrides(environment);
    }

    private static String overrideKey(UUID user, Source source) {
        return USER_PREFIX + user.toString().replace('-', '_').toUpperCase(Locale.ROOT) + "_" + source;
    }

    private static Long parse(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        try {
            long parsed = Long.parseLong(value.strip());
            if (parsed < 0) {
                throw new NumberFormatException();
            }
            return parsed;
        } catch (NumberFormatException ex) {
            throw new IllegalStateException("Quota values must be zero or positive integers");
        }
    }

    private static void validateOverrides(Environment environment) {
        if (!(environment instanceof ConfigurableEnvironment configurable)) {
            return;
        }
        for (var source : configurable.getPropertySources()) {
            if (!(source instanceof EnumerablePropertySource<?> enumerable)) {
                continue;
            }
            for (String name : enumerable.getPropertyNames()) {
                if (!name.toUpperCase(Locale.ROOT).startsWith(USER_PREFIX)) {
                    continue;
                }
                validateOverrideName(name);
                try {
                    parse(environment.getProperty(name));
                } catch (IllegalStateException ex) {
                    throw new IllegalStateException("Invalid quota override " + name, ex);
                }
            }
        }
    }

    private static void validateOverrideName(String name) {
        String upper = name.toUpperCase(Locale.ROOT);
        String suffix = "";
        if (upper.endsWith("_BYOK")) {
            suffix = "_BYOK";
        } else if (upper.endsWith("_BUILTIN")) {
            suffix = "_BUILTIN";
        }
        if (suffix.isEmpty()) {
            throw new IllegalStateException("Quota override must end in _BYOK or _BUILTIN: " + name);
        }
        String user = upper.substring(USER_PREFIX.length(), upper.length() - suffix.length()).replace('_', '-');
        try {
            UUID.fromString(user);
        } catch (IllegalArgumentException ex) {
            throw new IllegalStateException("Quota override must contain a UUID: " + name);
        }
    }

    public Long limit(UUID user, MembershipTier tier, Source source) {
        Long personal = configuredUserOverride(user, source);
        return personal != null ? personal : tier(tier).forSource(source);
    }

    public Long builtinGlobal() {
        return defaults.builtinGlobal();
    }

    public Long configuredUserOverride(UUID user, Source source) {
        return parse(environment.getProperty(overrideKey(user, source)));
    }

    private AiProperties.Tier tier(MembershipTier tier) {
        return switch (tier) {
            case FREE -> defaults.free();
            case MEMBER -> defaults.member();
            case PREMIUM -> defaults.premium();
            case DIRECT -> defaults.direct();
        };
    }
}
