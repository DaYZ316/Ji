package io.github.dayz316.ji.identity.internal.service;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import io.github.dayz316.ji.shared.api.ApiProblem;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.env.Environment;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Base64;
import java.util.Map;

@Service
public class GithubOAuthClient implements OAuthProvider {
    private final String clientId;
    private final String clientSecret;
    private final String callbackUrl;
    private static final String LOCAL_CALLBACK = "http://127.0.0.1:5173/api/v1/auth/github/callback";
    private final RestClient http;

    @Autowired
    public GithubOAuthClient(Environment environment) {
        this(environment, defaultClient());
    }

    GithubOAuthClient(Environment environment, RestClient http) {
        clientId = environment.getProperty("app.auth.github.client-id", "").strip();
        clientSecret = environment.getProperty("app.auth.github.client-secret", "").strip();
        callbackUrl = environment.getProperty("app.auth.github.callback-url", "").strip();
        this.http = http;
        if (!callbackUrl.isEmpty()) {
            var uri = URI.create(callbackUrl);
            boolean local = "http".equals(uri.getScheme()) && ("127.0.0.1".equals(uri.getHost()) || "localhost".equals(uri.getHost()));
            if ((!"https".equals(uri.getScheme()) && !local) || uri.getHost() == null || uri.getUserInfo() != null
                || uri.getQuery() != null || uri.getFragment() != null || !"/api/v1/auth/github/callback".equals(uri.getPath())
                || (environment.matchesProfiles("prod") && local))
                throw new IllegalStateException("GITHUB_OAUTH_CALLBACK_URL must be the public HTTPS callback (HTTP loopback allowed in dev)");
        }
    }

    private static RestClient defaultClient() {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(5000);
        factory.setReadTimeout(10000);
        return RestClient.builder().requestFactory(factory).build();
    }

    public void requireConfigured() {
        if (clientId.isEmpty() || clientSecret.isEmpty() || callbackUrl.isEmpty())
            throw new ApiProblem(503, "GITHUB_NOT_CONFIGURED", "problem.githubNotConfigured");
    }

    @Override public boolean supportsLocalCallback() { return true; }
    @Override public String id() { return "github"; }
    @Override public String displayName() { return "GitHub"; }
    @Override public boolean configured() { return !clientId.isEmpty() && !clientSecret.isEmpty() && !callbackUrl.isEmpty(); }
    @Override public ExternalIdentity exchange(String code, String verifier) {
        return exchange(code, verifier, false);
    }
    @Override public ExternalIdentity exchange(String code, String verifier, boolean localCallback) {
        var user = authenticate(code, verifier, localCallback);
        return new ExternalIdentity(Long.toString(user.id()), user.login(), bounded(user.name(), 256), safeUrl(user.avatarUrl(), "avatars.githubusercontent.com"), safeUrl(user.htmlUrl(), "github.com"), user.email());
    }

    @Override
    public String authorizationUrl(String state, String verifier) {
        return authorizationUrl(state, verifier, false);
    }

    @Override
    public String authorizationUrl(String state, String verifier, boolean localCallback) {
        requireConfigured();
        return UriComponentsBuilder.fromUriString("https://github.com/login/oauth/authorize")
            .queryParam("client_id", clientId).queryParam("redirect_uri", localCallback ? LOCAL_CALLBACK : callbackUrl)
            .queryParam("scope", "user:email").queryParam("state", state)
            .queryParam("code_challenge", challenge(verifier)).queryParam("code_challenge_method", "S256")
            .build().encode().toUriString();
    }

    static String challenge(String verifier) {
        try {
            return Base64.getUrlEncoder().withoutPadding().encodeToString(
                MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(StandardCharsets.US_ASCII)));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException(exception);
        }
    }

    public GithubUser authenticate(String code, String verifier) {
        return authenticate(code, verifier, false);
    }

    GithubUser authenticate(String code, String verifier, boolean localCallback) {
        requireConfigured();
        if (code == null || code.isBlank() || code.length() > 512) throw failed();
        var form = new LinkedMultiValueMap<String, String>();
        form.add("client_id", clientId);
        form.add("client_secret", clientSecret);
        form.add("redirect_uri", localCallback ? LOCAL_CALLBACK : callbackUrl);
        form.add("code", code);
        form.add("code_verifier", verifier);
        try {
            var token = http.post().uri("https://github.com/login/oauth/access_token")
                .contentType(MediaType.APPLICATION_FORM_URLENCODED).accept(MediaType.APPLICATION_JSON)
                .body(form).retrieve().body(Map.class);
            if (token == null || token.containsKey("error") || !(token.get("access_token") instanceof String access)
                || access.isBlank() || !"bearer".equalsIgnoreCase(String.valueOf(token.get("token_type")))) throw failed();
            // Never persist or expose the GitHub token. Re-read the identity after every authorization.
            var user = http.get().uri("https://api.github.com/user").accept(MediaType.APPLICATION_JSON)
                .headers(headers -> { headers.setBearerAuth(access); headers.set("User-Agent", "Ji"); })
                .retrieve().body(GithubUser.class);
            if (user == null || user.id() <= 0 || user.login() == null || user.login().isBlank()) throw failed();
            String email = null;
            try {
                var emails = http.get().uri("https://api.github.com/user/emails").accept(MediaType.APPLICATION_JSON)
                    .headers(headers -> { headers.setBearerAuth(access); headers.set("User-Agent", "Ji"); })
                    .retrieve().body(GithubEmail[].class);
                if (emails != null) for (var item : emails) {
                    if (item != null && item.primary() && item.verified() && item.email() != null && item.email().length() <= 254) {
                        email = item.email(); break;
                    }
                }
            } catch (RestClientException ignored) { /* Email is optional; authorization can still complete. */ }
            return new GithubUser(user.id(), user.login(), user.name(), user.avatarUrl(), user.htmlUrl(), email);
        } catch (RestClientException exception) {
            // Provider responses and exception text may contain credentials; return a fixed public error.
            throw failed();
        }
    }

    private static String bounded(String value, int max) { return value == null || value.isBlank() || value.length() > max ? null : value; }
    private static String safeUrl(String value, String host) {
        if (value == null || value.length() > 2048) return null;
        try { var uri = java.net.URI.create(value); return "https".equals(uri.getScheme()) && host.equalsIgnoreCase(uri.getHost()) && uri.getUserInfo() == null && uri.getPort() == -1 ? value : null; }
        catch (IllegalArgumentException ex) { return null; }
    }
    private static ApiProblem failed() {
        return new ApiProblem(502, "GITHUB_LOGIN_FAILED", "problem.githubLoginFailed");
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record GithubEmail(String email, boolean primary, boolean verified) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record GithubUser(long id, String login, String name, @com.fasterxml.jackson.annotation.JsonProperty("avatar_url") String avatarUrl, @com.fasterxml.jackson.annotation.JsonProperty("html_url") String htmlUrl, String email) {
        public GithubUser(long id, String login) { this(id, login, null, null, null, null); }
    }
}
