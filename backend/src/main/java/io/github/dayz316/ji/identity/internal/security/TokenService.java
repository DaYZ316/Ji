package io.github.dayz316.ji.identity.internal.security;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import io.github.dayz316.ji.identity.internal.config.AuthProperties;
import io.github.dayz316.ji.identity.internal.entity.LoginSession;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.util.Base64;
import java.util.HexFormat;
import javax.crypto.spec.SecretKeySpec;

@Service
public class TokenService {
    private final SecureRandom random = new SecureRandom();
    private final JwtEncoder encoder;
    private final JwtDecoder decoder;
    private final Clock clock;

    public TokenService(AuthProperties auth, Environment environment, Clock clock) {
        this.clock = clock;
        boolean production = environment.acceptsProfiles(Profiles.of("prod"));
        if (production && !auth.cookieSecure())
            throw new IllegalStateException("Production authentication cookies must be secure");
        String configured = auth.signingKey();
        byte[] bytes;
        if (configured.isBlank()) {
            if (production)
                throw new IllegalStateException("AUTH_SIGNING_KEY is required in prod");
            bytes = new byte[32];
            random.nextBytes(bytes);
        } else {
            try {
                bytes = Base64.getDecoder().decode(configured);
            } catch (IllegalArgumentException ex) {
                throw new IllegalStateException("AUTH_SIGNING_KEY must be Base64 of at least 32 random bytes");
            }
            if (bytes.length < 32)
                throw new IllegalStateException("AUTH_SIGNING_KEY must contain at least 32 random bytes (Base64)");
        }
        var key = new SecretKeySpec(bytes, "HmacSHA256");
        encoder = new NimbusJwtEncoder(new ImmutableSecret<>(key));
        var jwtDecoder = NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
        var timestamps = new JwtTimestampValidator(Duration.ZERO);
        timestamps.setClock(clock);
        jwtDecoder.setJwtValidator(new org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator<>(
            timestamps, new JwtIssuerValidator("ji")));
        decoder = jwtDecoder;
    }

    public String access(LoginSession session) {
        var now = clock.instant();
        var claims = JwtClaimsSet.builder().issuer("ji").subject(session.userId.toString())
            .claim("sid", session.id.toString()).issuedAt(now).expiresAt(now.plusSeconds(900)).build();
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
    }

    public Jwt decode(String token) {
        return decoder.decode(token);
    }

    public String refresh() {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    public String hash(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
