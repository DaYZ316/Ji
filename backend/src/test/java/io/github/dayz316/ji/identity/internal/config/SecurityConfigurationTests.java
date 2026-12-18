package io.github.dayz316.ji.identity.internal.config;

import io.github.dayz316.ji.identity.api.UserRole;
import io.github.dayz316.ji.identity.api.UserStatus;
import io.github.dayz316.ji.identity.internal.controller.AuthController;
import io.github.dayz316.ji.identity.internal.entity.LoginSession;
import io.github.dayz316.ji.identity.internal.entity.UserAccount;
import io.github.dayz316.ji.identity.internal.mapper.SessionMapper;
import io.github.dayz316.ji.identity.internal.mapper.UserMapper;
import io.github.dayz316.ji.identity.internal.security.TokenService;
import io.github.dayz316.ji.identity.internal.service.IdentityService;
import io.github.dayz316.ji.shared.internal.config.InternationalizationConfiguration;
import io.github.dayz316.ji.shared.internal.handler.ProblemHandler;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.MessageSource;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.support.ResourceBundleMessageSource;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.converter.json.ProblemDetailJacksonMixin;
import org.springframework.mock.web.MockServletContext;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.web.FilterChainProxy;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.context.support.AnnotationConfigWebApplicationContext;
import org.springframework.web.servlet.config.annotation.EnableWebMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

class SecurityConfigurationTests {
    private static final Instant NOW = Instant.parse("2026-12-18T02:00:00Z");

    private final JsonMapper mapper = JsonMapper.builder().build();
    private AnnotationConfigWebApplicationContext context;
    private MockMvc mvc;

    @BeforeEach
    void setup() {
        context = new AnnotationConfigWebApplicationContext();
        context.setServletContext(new MockServletContext());
        context.getEnvironment().setActiveProfiles("dev");
        context.register(TestConfiguration.class, SecurityConfiguration.class,
            InternationalizationConfiguration.class, ProblemHandler.class,
            AuthController.class, StubWorkoutsController.class);
        context.refresh();
        mvc = MockMvcBuilders.webAppContextSetup(context)
            .addFilters(context.getBean(FilterChainProxy.class)).build();
    }

    @AfterEach
    void close() {
        context.close();
    }

    @Test
    void quickLogAndWorkoutDateRoutesRequireAuthenticationAndCsrfInsteadOfDenyAll() throws Exception {
        UUID workoutId = UUID.randomUUID();
        String token = stubAuthenticatedUser();

        var quickLogNoCsrf = mvc.perform(post("/api/v1/workouts/quick-log")
            .header("Authorization", "Bearer " + token)).andReturn();
        assertEquals(403, quickLogNoCsrf.getResponse().getStatus());
        assertEquals("CSRF_INVALID", body(quickLogNoCsrf).get("code").asString());

        var quickLogAnon = mvc.perform(withCsrf(post("/api/v1/workouts/quick-log"))).andReturn();
        assertEquals(401, quickLogAnon.getResponse().getStatus());
        assertEquals("UNAUTHENTICATED", body(quickLogAnon).get("code").asString());

        var quickLogOk = mvc.perform(withCsrf(post("/api/v1/workouts/quick-log"))
            .header("Authorization", "Bearer " + token)).andReturn();
        assertEquals(201, quickLogOk.getResponse().getStatus());

        var dateNoCsrf = mvc.perform(patch("/api/v1/workouts/{id}/date", workoutId)
            .header("Authorization", "Bearer " + token)).andReturn();
        assertEquals(403, dateNoCsrf.getResponse().getStatus());
        assertEquals("CSRF_INVALID", body(dateNoCsrf).get("code").asString());

        var dateAnon = mvc.perform(withCsrf(patch("/api/v1/workouts/{id}/date", workoutId))).andReturn();
        assertEquals(401, dateAnon.getResponse().getStatus());
        assertEquals("UNAUTHENTICATED", body(dateAnon).get("code").asString());

        var dateOk = mvc.perform(withCsrf(patch("/api/v1/workouts/{id}/date", workoutId))
            .header("Authorization", "Bearer " + token)).andReturn();
        assertEquals(200, dateOk.getResponse().getStatus());
    }

    private String stubAuthenticatedUser() {
        UUID userId = UUID.randomUUID();
        UUID sessionId = UUID.randomUUID();
        String rawToken = "test-access-token";

        var jwt = new Jwt(rawToken, NOW.minusSeconds(60), NOW.plusSeconds(600),
            Map.of("alg", "HS256"), Map.of("sub", userId.toString(), "sid", sessionId.toString()));
        when(context.getBean(TokenService.class).decode(rawToken)).thenReturn(jwt);

        var session = new LoginSession();
        session.id = sessionId;
        session.userId = userId;
        session.expiresAt = NOW.plusSeconds(3600);
        when(context.getBean(SessionMapper.class).selectById(sessionId)).thenReturn(session);

        var user = new UserAccount();
        user.id = userId;
        user.role = UserRole.USER;
        user.status = UserStatus.ACTIVE;
        when(context.getBean(UserMapper.class).selectById(userId)).thenReturn(user);

        return rawToken;
    }

    private MockHttpServletRequestBuilder withCsrf(MockHttpServletRequestBuilder request) throws Exception {
        var csrf = mvc.perform(get("/api/v1/auth/csrf")).andReturn();
        var cookie = csrf.getResponse().getCookie("ji_csrf");
        assertNotNull(cookie);
        return request.cookie(cookie).header("X-XSRF-TOKEN", body(csrf).get("token").asString());
    }

    private JsonNode body(MvcResult result) throws Exception {
        return mapper.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8));
    }

    @RestController
    @RequestMapping("/api/v1/workouts")
    static class StubWorkoutsController {
        @PostMapping("/quick-log")
        @ResponseStatus(HttpStatus.CREATED)
        Map<String, Boolean> quickLog() {
            return Map.of("ok", true);
        }

        @PatchMapping("/{id}/date")
        Map<String, String> updateDate(@PathVariable UUID id) {
            return Map.of("id", id.toString());
        }
    }

    @Configuration
    @EnableWebMvc
    @EnableWebSecurity
    @EnableConfigurationProperties(AuthProperties.class)
    static class TestConfiguration {
        @Bean
        MessageSource messageSource() {
            var source = new ResourceBundleMessageSource();
            source.setBasename("messages");
            source.setDefaultEncoding("UTF-8");
            source.setFallbackToSystemLocale(false);
            return source;
        }

        @Bean
        JsonMapper jsonMapper() {
            return JsonMapper.builder().addMixIn(ProblemDetail.class, ProblemDetailJacksonMixin.class).build();
        }

        @Bean
        IdentityService identityService() {
            return mock(IdentityService.class);
        }

        @Bean
        TokenService tokenService() {
            return mock(TokenService.class);
        }

        @Bean
        SessionMapper sessionMapper() {
            return mock(SessionMapper.class);
        }

        @Bean
        UserMapper userMapper() {
            return mock(UserMapper.class);
        }

        @Bean
        Clock clock() {
            return Clock.fixed(NOW, ZoneOffset.UTC);
        }
    }
}
