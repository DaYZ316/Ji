package io.github.dayz316.ji.identity.internal.controller;

import io.github.dayz316.ji.identity.internal.service.IdentityService;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class AuthController {
    private final IdentityService identity;
    private final boolean secure;
    private final Clock clock;

    public AuthController(IdentityService identity, @Value("${app.auth.cookie-secure:true}") boolean secure, Clock clock) {
        this.identity = identity;
        this.secure = secure;
        this.clock = clock;
    }

    @GetMapping("/auth/csrf")
    public CsrfResponse csrf(CsrfToken token, HttpServletResponse response) {
        response.addHeader(HttpHeaders.SET_COOKIE, ResponseCookie.from("XSRF-TOKEN", "").httpOnly(true).secure(secure)
            .sameSite("Lax").path("/api/v1/auth").maxAge(Duration.ZERO).build().toString());
        return new CsrfResponse(token.getToken(), token.getHeaderName());
    }

    @PostMapping("/auth/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AccessResponse register(@Valid @RequestBody Credentials body, HttpServletResponse response) {
        return respond(identity.register(body.username(), body.password()), response);
    }

    @PostMapping("/auth/login")
    public AccessResponse login(@Valid @RequestBody LoginCredentials body, HttpServletResponse response) {
        return respond(identity.login(body.username(), body.password()), response);
    }

    @PostMapping("/auth/refresh")
    public AccessResponse refresh(@CookieValue(name = "ji_refresh", required = false) String refresh, HttpServletResponse response) {
        return respond(identity.refresh(refresh), response);
    }

    @PostMapping("/auth/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(@CookieValue(name = "ji_refresh", required = false) String refresh, HttpServletResponse response) {
        identity.logout(refresh);
        clearCookie(response);
    }

    @PostMapping("/auth/change-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void password(@AuthenticationPrincipal UUID user, @Valid @RequestBody PasswordChange body, HttpServletResponse response) {
        identity.changePassword(user, body.currentPassword(), body.newPassword());
        clearCookie(response);
    }

    @GetMapping("/users/me")
    public IdentityService.UserView me(@AuthenticationPrincipal UUID user) {
        return identity.me(user);
    }

    @PutMapping("/users/me/language")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void language(@AuthenticationPrincipal UUID user, @Valid @RequestBody LanguageInput body) {
        identity.language(user, body.locale());
    }

    public record LanguageInput(@NotNull(message = "{validation.required}") @Pattern(regexp = "zh-CN|en-US", message = "{validation.selection}") String locale) {}

    private AccessResponse respond(IdentityService.LoginResult result, HttpServletResponse response) {
        cookie(response, result.refreshToken(), Duration.between(clock.instant(), result.refreshExpiresAt()));
        return new AccessResponse(result.accessToken(), result.expiresAt());
    }

    private void clearCookie(HttpServletResponse response) {
        cookie(response, "", Duration.ZERO);
    }

    private void cookie(HttpServletResponse response, String value, Duration age) {
        response.addHeader(HttpHeaders.SET_COOKIE, ResponseCookie.from("ji_refresh", value).httpOnly(true).secure(secure)
            .sameSite("Lax").path("/api/v1/auth").maxAge(age).build().toString());
    }

    public record Credentials(
        @NotNull(message = "{validation.required}") @Pattern(regexp = "[A-Za-z0-9_]{6,32}", message = "{validation.username}") String username,
        @NotNull(message = "{validation.required}") @Size(min = 8, max = 64, message = "{validation.password}") String password) {
    }

    public record LoginCredentials(@NotNull(message = "{validation.required}") @Pattern(regexp = "[A-Za-z0-9_]{3,32}", message = "{validation.loginUsername}") String username,
                                   @NotNull(message = "{validation.required}") @Size(min = 1, max = 128, message = "{validation.password}") String password) {
    }

    public record PasswordChange(@NotNull(message = "{validation.required}") @Size(min = 1, max = 128, message = "{validation.password}") String currentPassword,
                                 @NotNull(message = "{validation.required}") @Size(min = 8, max = 64, message = "{validation.password}") String newPassword) {
    }

    public record AccessResponse(String accessToken, Instant expiresAt) {
    }

    public record CsrfResponse(String token, String headerName) {
    }
}
