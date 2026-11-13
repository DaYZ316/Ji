package io.github.dayz316.ji.identity.internal.controller;

import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

/**
 * Compatibility routes for the already registered GitHub OAuth App.
 */
@RestController
@RequestMapping("/api/v1/auth/github")
public class GithubOAuthController {
    private final OAuthController oauth;

    public GithubOAuthController(OAuthController oauth) {
        this.oauth = oauth;
    }

    @PostMapping
    public OAuthController.StartResponse start(@Valid @RequestBody OAuthController.StartRequest body,
                                               @AuthenticationPrincipal UUID user,
                                               @CookieValue(name = "ji_refresh", required = false) String refresh,
                                               @CookieValue(name = "ji_oauth_flow", required = false) String cookie,
                                               @RequestHeader(name = "Origin", required = false) String origin,
                                               HttpServletResponse response) {
        return oauth.start("github", body, user, refresh, cookie, origin, response);
    }

    @GetMapping("/callback")
    public void callback(@RequestParam(required = false) String state, @RequestParam(required = false) String code,
                         @RequestParam(required = false) String error,
                         @CookieValue(name = "ji_oauth_flow", required = false) String cookie,
                         @CookieValue(name = "ji_refresh", required = false) String refresh, HttpServletResponse response) {
        oauth.callback("github", state, code, error, cookie, refresh, response);
    }
}
