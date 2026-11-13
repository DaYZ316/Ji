package io.github.dayz316.ji.identity.internal.service;

import io.github.dayz316.ji.identity.internal.config.AuthProperties;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.support.TestConfig;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.time.Instant;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class GoogleOAuthClientTests {
    private AuthProperties.OAuthProvider configured() {
        return TestConfig.oauth("client", "secret",
            "http://127.0.0.1:5173/api/v1/auth/oauth/google/callback");
    }

    private Jwt jwt(String nonce, boolean verified) {
        return Jwt.withTokenValue("id-token").header("alg", "RS256").issuer("https://accounts.google.com")
            .subject("stable-id").audience(java.util.List.of("client"))
            .issuedAt(Instant.now()).expiresAt(Instant.now().plusSeconds(300))
            .claim("nonce", nonce).claim("name", "Example").claim("email", "user@example.com")
            .claim("email_verified", verified).claim("picture", "https://lh3.googleusercontent.com/avatar").build();
    }

    @Test
    void authorizationUsesPkceNonceAndLocalCallback() {
        var client = new GoogleOAuthClient(configured(), RestClient.create(), token -> jwt(GoogleOAuthClient.nonce("verifier"), true));
        var url = client.authorizationUrl("state", "verifier", true);
        assertTrue(url.contains("code_challenge_method=S256"));
        assertTrue(url.contains("nonce=" + GoogleOAuthClient.nonce("verifier")));
        assertTrue(url.contains("prompt=select_account"));
        assertTrue(url.contains("127.0.0.1:5173"));
    }

    @Test
    void exchangeUsesStableSubjectAndOnlyVerifiedEmail() {
        var builder = RestClient.builder();
        var server = MockRestServiceServer.bindTo(builder).build();
        var client = new GoogleOAuthClient(configured(), builder.build(), token -> jwt(GoogleOAuthClient.nonce("verifier"), false));
        server.expect(requestTo("https://oauth2.googleapis.com/token"))
            .andExpect(content().string(org.hamcrest.Matchers.containsString("code_verifier=verifier")))
            .andRespond(withSuccess("{\"id_token\":\"id-token\"}", MediaType.APPLICATION_JSON));
        var identity = client.exchange("code", "verifier", true);
        assertEquals("https://accounts.google.com|stable-id", identity.subject());
        assertNull(identity.email());
        assertEquals("https://lh3.googleusercontent.com/avatar", identity.avatarUrl());
        server.verify();
    }

    @Test
    void wrongNonceFailsClosed() {
        var builder = RestClient.builder();
        var server = MockRestServiceServer.bindTo(builder).build();
        var client = new GoogleOAuthClient(configured(), builder.build(), token -> jwt("wrong", true));
        server.expect(requestTo("https://oauth2.googleapis.com/token"))
            .andRespond(withSuccess("{\"id_token\":\"id-token\"}", MediaType.APPLICATION_JSON));
        assertEquals("OAUTH_PROVIDER_FAILED", assertThrows(ApiProblem.class, () -> client.exchange("code", "verifier")).code);
    }

    @Test
    void invalidSignatureIsRejected() throws Exception {
        var generator = java.security.KeyPairGenerator.getInstance("RSA");
        generator.initialize(2048);
        var keys = generator.generateKeyPair();
        var other = generator.generateKeyPair();
        var claims = new com.nimbusds.jwt.JWTClaimsSet.Builder().issuer("https://accounts.google.com")
            .subject("stable-id").audience("client").expirationTime(java.util.Date.from(Instant.now().plusSeconds(300)))
            .issueTime(new java.util.Date()).claim("nonce", GoogleOAuthClient.nonce("verifier")).build();
        var signed = new com.nimbusds.jwt.SignedJWT(new com.nimbusds.jose.JWSHeader(com.nimbusds.jose.JWSAlgorithm.RS256), claims);
        signed.sign(new com.nimbusds.jose.crypto.RSASSASigner((java.security.interfaces.RSAPrivateKey) other.getPrivate()));
        var builder = RestClient.builder();
        var server = MockRestServiceServer.bindTo(builder).build();
        var decoder = org.springframework.security.oauth2.jwt.NimbusJwtDecoder.withPublicKey((java.security.interfaces.RSAPublicKey) keys.getPublic()).build();
        var client = new GoogleOAuthClient(configured(), builder.build(), decoder);
        server.expect(requestTo("https://oauth2.googleapis.com/token"))
            .andRespond(withSuccess("{\"id_token\":\"" + signed.serialize() + "\"}", MediaType.APPLICATION_JSON));
        assertThrows(ApiProblem.class, () -> client.exchange("code", "verifier"));
    }

    @Test
    void wrongIssuerAudienceOrExpiryIsRejected() {
        for (int invalid = 0; invalid < 3; invalid++) {
            var builder = RestClient.builder();
            var server = MockRestServiceServer.bindTo(builder).build();
            var claimBuilder = Jwt.withTokenValue("id-token").header("alg", "RS256")
                .issuer(invalid == 0 ? "https://evil.example" : "https://accounts.google.com")
                .subject("stable-id").audience(java.util.List.of(invalid == 1 ? "other" : "client"))
                .issuedAt(Instant.now().minusSeconds(60))
                .expiresAt(Instant.now().plusSeconds(invalid == 2 ? -1 : 300))
                .claim("nonce", GoogleOAuthClient.nonce("verifier"));
            var client = new GoogleOAuthClient(configured(), builder.build(), token -> claimBuilder.build());
            server.expect(requestTo("https://oauth2.googleapis.com/token"))
                .andRespond(withSuccess("{\"id_token\":\"id-token\"}", MediaType.APPLICATION_JSON));
            assertThrows(ApiProblem.class, () -> client.exchange("code", "verifier"));
        }
    }
}
