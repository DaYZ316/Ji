package io.github.dayz316.ji.identity.internal.controller;

import io.github.dayz316.ji.identity.internal.config.AuthProperties;
import io.github.dayz316.ji.identity.internal.service.IdentityService;
import io.github.dayz316.ji.identity.internal.service.OAuthAccounts;
import io.github.dayz316.ji.identity.internal.service.OAuthFlows;
import io.github.dayz316.ji.identity.internal.service.OAuthProviders;
import io.github.dayz316.ji.shared.api.ApiProblem;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.util.UriComponentsBuilder;

import java.time.Clock;
import java.time.Duration;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class OAuthController {
    private final OAuthFlows flows;
    private final OAuthProviders providers;
    private final OAuthAccounts accounts;
    private final IdentityService identity;
    private final boolean secure;
    private final Clock clock;

    public OAuthController(OAuthFlows flows, OAuthProviders providers, OAuthAccounts accounts, IdentityService identity,
                           AuthProperties auth, Clock clock) {
        this.flows = flows;
        this.providers = providers;
        this.accounts = accounts;
        this.identity = identity;
        this.secure = auth.cookieSecure();
        this.clock = clock;
    }

    private static void redirect(HttpServletResponse response, String location) {
        response.setStatus(303);
        response.setHeader(HttpHeaders.LOCATION, location);
    }

    @GetMapping("/auth/oauth/providers")
    public List<OAuthProviders.ProviderView> providers() {
        return providers.available();
    }

    @PostMapping("/auth/oauth/{provider}/start")
    public StartResponse start(@PathVariable String provider, @Valid @RequestBody StartRequest body,
                               @AuthenticationPrincipal UUID currentUser,
                               @CookieValue(name = "ji_refresh", required = false) String refresh,
                               @CookieValue(name = "ji_oauth_flow", required = false) String oldCookie,
                               @RequestHeader(name = "Origin", required = false) String origin,
                               HttpServletResponse response) {
        var adapter = providers.require(provider);
        var actor = identity.browserSession(refresh);
        String purpose = body.purpose() == null ? "LOGIN" : body.purpose();
        if (!"LOGIN".equals(purpose)) {
            if (currentUser == null || actor == null || !currentUser.equals(actor.userId())) {
                throw ApiProblem.unauthorized();
            }
            accounts.validateManagementStart(currentUser, provider, purpose);
        }
        flows.cancel(oldCookie);
        boolean localCallback = adapter.supportsLocalCallback() && "http://127.0.0.1:5173".equals(origin);
        var started = flows.start(provider, purpose, body.returnTo(), actor, localCallback);
        flowCookie(response, started.cookie(), Duration.ofMinutes(10));
        return new StartResponse(adapter.authorizationUrl(started.state(), started.verifier(), localCallback));
    }

    @GetMapping("/auth/oauth/{provider}/callback")
    public void callback(@PathVariable String provider, @RequestParam(required = false) String state,
                         @RequestParam(required = false) String code, @RequestParam(required = false) String error,
                         @CookieValue(name = "ji_oauth_flow", required = false) String cookie,
                         @CookieValue(name = "ji_refresh", required = false) String refresh,
                         HttpServletResponse response) {
        response.setHeader("Referrer-Policy", "no-referrer");
        response.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
        String result = "failed";
        boolean consumed = false;
        try {
            var adapter = providers.require(provider);
            flows.consumeAuthorization(provider, state, cookie, identity.browserSession(refresh));
            consumed = true;
            if (error != null) {
                result = "access_denied".equals(error) ? "cancelled" : "failed";
            } else {
                String[] cookieParts = cookie.split("\\.");
                var completion = accounts.complete(cookie, refresh, adapter.exchange(code, cookieParts[1], cookieParts.length == 3));
                if (completion.login() == null) {
                    redirect(response, "/welcome");
                    return;
                }
                session(completion.login(), response);
                clearFlow(cookie, response);
                redirect(response, UriComponentsBuilder.fromPath("/login").queryParam("oauth", "success")
                    .queryParam("returnTo", "{destination}").encode().buildAndExpand(completion.returnTo()).toUriString());
                return;
            }
        } catch (ApiProblem problem) {
            result = switch (problem.code) {
                case "OAUTH_FLOW_EXPIRED" -> "expired";
                case "OAUTH_CONTEXT_CHANGED" -> "context_changed";
                case "OAUTH_IDENTITY_IN_USE" -> "in_use";
                default -> "failed";
            };
        } catch (DataAccessException exception) {
            result = "failed";
        }
        // An invalid/replayed callback must not cancel an unrelated or already pending browser flow.
        if (consumed) {
            clearFlow(cookie, response);
        }
        redirect(response, "/welcome?result=" + result);
    }

    @GetMapping("/auth/oauth/pending")
    public OAuthAccounts.PendingView pending(@CookieValue(name = "ji_oauth_flow", required = false) String cookie,
                                             @CookieValue(name = "ji_refresh", required = false) String refresh) {
        return accounts.pending(cookie, identity.browserSession(refresh));
    }

    @PostMapping("/auth/oauth/pending/bind")
    public BindingResponse bind(@Valid @RequestBody BindingRequest body,
                                @CookieValue(name = "ji_oauth_flow", required = false) String cookie,
                                @CookieValue(name = "ji_refresh", required = false) String refresh, HttpServletResponse response) {
        accounts.pending(cookie, identity.browserSession(refresh));
        var verified = identity.verifyCredentials(body.username(), body.password());
        try {
            var outcome = accounts.bind(cookie, refresh, verified, body.replace(), body.expectedBindingId());
            if (outcome.replacement() != null) {
                return new BindingResponse(null, null, null, outcome.replacement());
            }
            var access = session(outcome.login(), response);
            clearFlow(cookie, response);
            return new BindingResponse(access.accessToken(), access.expiresAt(), outcome.returnTo(), null);
        } catch (DataIntegrityViolationException exception) {
            throw OAuthAccounts.changed();
        }
    }

    @PostMapping("/auth/oauth/pending/register")
    public BindingResponse register(@Valid @RequestBody AuthController.Credentials body,
                                    @CookieValue(name = "ji_oauth_flow", required = false) String cookie,
                                    @CookieValue(name = "ji_refresh", required = false) String refresh, HttpServletResponse response) {
        try {
            var outcome = accounts.register(cookie, refresh, body.username(), body.password());
            var access = session(outcome.login(), response);
            clearFlow(cookie, response);
            return new BindingResponse(access.accessToken(), access.expiresAt(), outcome.returnTo(), null);
        } catch (DataIntegrityViolationException exception) {
            throw OAuthAccounts.changed();
        }
    }

    @PostMapping("/auth/oauth/pending/password")
    public AuthController.AccessResponse password(@AuthenticationPrincipal UUID user, @Valid @RequestBody InitialPassword body,
                                                  @CookieValue(name = "ji_oauth_flow", required = false) String cookie,
                                                  @CookieValue(name = "ji_refresh", required = false) String refresh, HttpServletResponse response) {
        var access = session(accounts.setupPassword(cookie, refresh, user, body.password()), response);
        clearFlow(cookie, response);
        return access;
    }

    @DeleteMapping("/auth/oauth/pending")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    public void cancel(@CookieValue(name = "ji_oauth_flow", required = false) String cookie, HttpServletResponse response) {
        clearFlow(cookie, response);
    }

    @GetMapping("/users/me/oauth-identities")
    public List<OAuthAccounts.BindingView> bindings(@AuthenticationPrincipal UUID user) {
        return accounts.bindings(user);
    }

    // Auth path is intentional: the refresh cookie is scoped to /api/v1/auth.
    @DeleteMapping("/auth/oauth/bindings/{provider}")
    public AuthController.AccessResponse unlink(@PathVariable String provider, @AuthenticationPrincipal UUID user,
                                                @Valid @RequestBody UnlinkRequest body,
                                                @CookieValue(name = "ji_refresh", required = false) String refresh, HttpServletResponse response) {
        var verified = identity.verifyCredentials(body.username(), body.password());
        return session(accounts.unlink(user, refresh, verified, provider, body.expectedBindingId()), response);
    }

    private AuthController.AccessResponse session(IdentityService.LoginResult login, HttpServletResponse response) {
        response.addHeader(HttpHeaders.SET_COOKIE, ResponseCookie.from("ji_refresh", login.refreshToken()).httpOnly(true).secure(secure)
            .sameSite("Lax").path("/api/v1/auth").maxAge(Duration.between(clock.instant(), login.refreshExpiresAt())).build().toString());
        return new AuthController.AccessResponse(login.accessToken(), login.expiresAt());
    }

    private void clearFlow(String cookie, HttpServletResponse response) {
        flows.cancel(cookie);
        flowCookie(response, "", Duration.ZERO);
    }

    private void flowCookie(HttpServletResponse response, String cookie, Duration age) {
        response.addHeader(HttpHeaders.SET_COOKIE, ResponseCookie.from("ji_oauth_flow", cookie).httpOnly(true).secure(secure)
            .sameSite("Lax").path("/api/v1/auth").maxAge(age).build().toString());
    }

    public record StartRequest(String returnTo,
                               @Pattern(regexp = "LOGIN|BIND|PASSWORD_SETUP", message = "{validation.oauthPurpose}") String purpose) {
    }

    public record StartResponse(String authorizationUrl) {
    }

    public record BindingRequest(
        @NotNull(message = "{validation.required}") @Pattern(regexp = "[A-Za-z0-9_]{3,32}", message = "{validation.loginUsername}") String username,
        @NotNull(message = "{validation.required}") @Size(min = 1, max = 128, message = "{validation.password}") String password,
        boolean replace, UUID expectedBindingId) {
    }

    public record UnlinkRequest(
        @NotNull(message = "{validation.required}") @Pattern(regexp = "[A-Za-z0-9_]{3,32}", message = "{validation.loginUsername}") String username,
        @NotNull(message = "{validation.required}") @Size(min = 1, max = 128, message = "{validation.password}") String password,
        @NotNull(message = "{validation.required}") UUID expectedBindingId) {
    }

    public record InitialPassword(
        @NotNull(message = "{validation.required}") @Size(min = 8, max = 64, message = "{validation.password}") String password) {
    }

    public record BindingResponse(String accessToken, java.time.Instant expiresAt, String returnTo,
                                  OAuthAccounts.ReplacementView replacement) {
    }
}
