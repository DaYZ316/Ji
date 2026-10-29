package io.github.dayz316.ji.identity.internal.service;

import io.github.dayz316.ji.shared.api.ApiProblem;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.env.Environment;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URI;
import java.time.Instant;
import java.util.Map;

@Service
public class GoogleOAuthClient implements OAuthProvider {
    private static final String LOCAL_CALLBACK = "http://127.0.0.1:5173/api/v1/auth/oauth/google/callback";
    private static final String ISSUER = "https://accounts.google.com";
    private final String clientId, clientSecret, callbackUrl;
    private final RestClient http;
    private final JwtDecoder decoder;

    @Autowired
    public GoogleOAuthClient(Environment env) {
        this(env, RestClient.builder().requestFactory(requestFactory()).build(),
            NimbusJwtDecoder.withJwkSetUri("https://www.googleapis.com/oauth2/v3/certs")
                .restOperations(new RestTemplate(requestFactory())).build());
    }

    GoogleOAuthClient(Environment env, RestClient http, JwtDecoder decoder) {
        this.clientId = env.getProperty("app.auth.google.client-id", "").strip();
        this.clientSecret = env.getProperty("app.auth.google.client-secret", "").strip();
        this.callbackUrl = env.getProperty("app.auth.google.callback-url", "").strip();
        this.http = http;
        this.decoder = decoder;
        if (!callbackUrl.isEmpty()) {
            var uri = URI.create(callbackUrl);
            boolean local = "http".equals(uri.getScheme()) && ("127.0.0.1".equals(uri.getHost()) || "localhost".equals(uri.getHost()));
            if ((!"https".equals(uri.getScheme()) && !local) || uri.getHost() == null || uri.getUserInfo() != null
                || uri.getQuery() != null || uri.getFragment() != null || !"/api/v1/auth/oauth/google/callback".equals(uri.getPath())
                || (env.matchesProfiles("prod") && local)) throw new IllegalStateException("Invalid GOOGLE_OAUTH_CALLBACK_URL");
        }
    }

    private static SimpleClientHttpRequestFactory requestFactory() {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(5000);
        factory.setReadTimeout(10000);
        return factory;
    }
    @Override public String id() { return "google"; }
    @Override public String displayName() { return "Google"; }
    @Override public boolean configured() { return !clientId.isEmpty() && !clientSecret.isEmpty() && !callbackUrl.isEmpty(); }
    @Override public boolean supportsLocalCallback() { return true; }
    @Override public String authorizationUrl(String state, String verifier) { return authorizationUrl(state, verifier, false); }
    @Override public String authorizationUrl(String state, String verifier, boolean local) {
        requireConfigured();
        return UriComponentsBuilder.fromUriString("https://accounts.google.com/o/oauth2/v2/auth")
            .queryParam("client_id", clientId).queryParam("redirect_uri", local ? LOCAL_CALLBACK : callbackUrl)
            .queryParam("response_type", "code").queryParam("scope", "openid email profile")
            .queryParam("state", state).queryParam("nonce", nonce(verifier)).queryParam("prompt", "select_account")
            .queryParam("code_challenge", GithubOAuthClient.challenge(verifier)).queryParam("code_challenge_method", "S256")
            .build().encode().toUriString();
    }
    @Override public ExternalIdentity exchange(String code, String verifier) { return exchange(code, verifier, false); }
    @Override public ExternalIdentity exchange(String code, String verifier, boolean local) {
        requireConfigured();
        if (code == null || code.isBlank() || code.length() > 512) throw failed();
        var form = new LinkedMultiValueMap<String, String>();
        form.add("client_id", clientId); form.add("client_secret", clientSecret); form.add("code", code);
        form.add("grant_type", "authorization_code"); form.add("code_verifier", verifier);
        form.add("redirect_uri", local ? LOCAL_CALLBACK : callbackUrl);
        try {
            var result = http.post().uri("https://oauth2.googleapis.com/token").contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .accept(MediaType.APPLICATION_JSON).body(form).retrieve().body(Map.class);
            if (result == null || !(result.get("id_token") instanceof String token) || token.isBlank()) throw failed();
            Jwt jwt = decoder.decode(token);
            String issuer = jwt.getClaimAsString("iss"), subject = jwt.getSubject();
            Instant expires = jwt.getExpiresAt();
            if (!(ISSUER.equals(issuer) || "accounts.google.com".equals(issuer)) || !jwt.getAudience().contains(clientId)
                || expires == null || !Instant.now().isBefore(expires) || !nonce(verifier).equals(jwt.getClaimAsString("nonce"))
                || subject == null || subject.isBlank() || subject.length() > 255) throw failed();
            String name = bounded(jwt.getClaimAsString("name"), 128);
            String email = Boolean.TRUE.equals(jwt.getClaimAsBoolean("email_verified")) ? bounded(jwt.getClaimAsString("email"), 254) : null;
            String display = name != null ? name : email != null && email.length() <= 128 ? email : "Google";
            return new ExternalIdentity(ISSUER + "|" + subject, display, name, safeAvatar(jwt.getClaimAsString("picture")), null, email);
        } catch (RuntimeException ex) { throw failed(); }
    }
    static String nonce(String verifier) { return GithubOAuthClient.challenge("ji.google.nonce." + verifier); }
    private void requireConfigured() { if (!configured()) throw new ApiProblem(503, "OAUTH_PROVIDER_UNAVAILABLE", "problem.oauthProviderUnavailable"); }
    private static ApiProblem failed() { return new ApiProblem(502, "OAUTH_PROVIDER_FAILED", "problem.oauthProviderFailed"); }
    private static String bounded(String value, int max) { return value == null || value.isBlank() || value.length() > max ? null : value; }
    private static String safeAvatar(String value) {
        if (value == null || value.length() > 2048) return null;
        try {
            var uri = URI.create(value); String host = uri.getHost();
            return "https".equals(uri.getScheme()) && host != null && (host.equalsIgnoreCase("googleusercontent.com") || host.toLowerCase(java.util.Locale.ROOT).endsWith(".googleusercontent.com"))
                && uri.getUserInfo() == null && uri.getPort() == -1 ? value : null;
        } catch (IllegalArgumentException ex) { return null; }
    }
}
