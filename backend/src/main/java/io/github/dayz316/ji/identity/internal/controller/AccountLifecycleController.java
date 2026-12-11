package io.github.dayz316.ji.identity.internal.controller;

import io.github.dayz316.ji.identity.internal.config.AuthProperties;
import io.github.dayz316.ji.identity.internal.service.AccountLifecycleService;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.UUID;

/**
 * Self-service account data export and permanent account deletion endpoints.
 */
@RestController
@RequestMapping("/api/v1/users/me")
public class AccountLifecycleController {
    private static final DateTimeFormatter FILE_DATE = DateTimeFormatter.ofPattern("yyyyMMdd")
        .withZone(ZoneOffset.UTC);

    private final AccountLifecycleService lifecycle;
    private final JsonMapper json;
    private final boolean secure;
    private final Clock clock;

    public AccountLifecycleController(AccountLifecycleService lifecycle, JsonMapper json,
                                      AuthProperties auth, Clock clock) {
        this.lifecycle = lifecycle;
        this.json = json;
        this.secure = auth.cookieSecure();
        this.clock = clock;
    }

    @GetMapping("/export")
    public ResponseEntity<byte[]> exportData(@AuthenticationPrincipal UUID user) {
        byte[] payload = json.writerWithDefaultPrettyPrinter()
            .writeValueAsString(lifecycle.exportAccount(user))
            .getBytes(StandardCharsets.UTF_8);
        String filename = "ji-account-export-" + FILE_DATE.format(clock.instant()) + ".json";
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(new MediaType(MediaType.APPLICATION_JSON, StandardCharsets.UTF_8));
        headers.setContentDisposition(ContentDisposition.attachment().filename(filename, StandardCharsets.UTF_8).build());
        return ResponseEntity.ok().headers(headers).body(payload);
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteAccount(@AuthenticationPrincipal UUID user,
                              @Valid @RequestBody DeleteAccountInput body,
                              HttpServletResponse response) {
        lifecycle.deleteAccount(user, body.confirmUsername(), body.password());
        response.addHeader(HttpHeaders.SET_COOKIE, ResponseCookie.from("ji_refresh", "")
            .httpOnly(true)
            .secure(secure)
            .sameSite("Lax")
            .path("/api/v1/auth")
            .maxAge(Duration.ZERO)
            .build()
            .toString());
    }

    public record DeleteAccountInput(
        @NotBlank(message = "{validation.required}") @Size(max = 32, message = "{validation.username}") String confirmUsername,
        @Size(max = 128, message = "{validation.password}") String password
    ) {
    }
}
