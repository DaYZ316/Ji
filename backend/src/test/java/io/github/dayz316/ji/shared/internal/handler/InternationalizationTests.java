package io.github.dayz316.ji.shared.internal.handler;

import io.github.dayz316.ji.identity.internal.config.SecurityConfiguration;
import io.github.dayz316.ji.identity.internal.controller.AuthController;
import io.github.dayz316.ji.identity.internal.mapper.SessionMapper;
import io.github.dayz316.ji.identity.internal.mapper.UserMapper;
import io.github.dayz316.ji.identity.internal.security.TokenService;
import io.github.dayz316.ji.identity.internal.service.IdentityService;
import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.shared.internal.config.InternationalizationConfiguration;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.MessageSource;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.support.ResourceBundleMessageSource;
import org.springframework.http.ProblemDetail;
import org.springframework.http.converter.json.ProblemDetailJacksonMixin;
import org.springframework.mock.web.MockServletContext;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.web.FilterChainProxy;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.validation.Validator;
import org.springframework.validation.beanvalidation.LocalValidatorFactoryBean;
import org.springframework.web.context.support.AnnotationConfigWebApplicationContext;
import org.springframework.web.servlet.config.annotation.EnableWebMvc;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

class InternationalizationTests {
    private final JsonMapper mapper = JsonMapper.builder().build();
    private AnnotationConfigWebApplicationContext context;
    private MockMvc mvc;

    @BeforeEach
    void setup() {
        context = new AnnotationConfigWebApplicationContext();
        context.setServletContext(new MockServletContext());
        context.getEnvironment().setActiveProfiles("dev");
        context.register(WebConfiguration.class, SecurityConfiguration.class,
            InternationalizationConfiguration.class, ProblemHandler.class, AuthController.class);
        context.refresh();
        mvc = MockMvcBuilders.webAppContextSetup(context)
            .addFilters(context.getBean(FilterChainProxy.class)).build();
        when(context.getBean(IdentityService.class).login(anyString(), anyString()))
            .thenThrow(new ApiProblem(401, "INVALID_CREDENTIALS", "problem.invalidCredentials"));
    }

    @AfterEach
    void close() {
        context.close();
    }

    @Test
    void securityErrorsUseTheRequestedLanguageBeforeMvcRuns() throws Exception {
        for (String locale : List.of("zh-CN", "en", "en-US", "zh-Hans-CN", "fr")) {
            var unauthenticated = mvc.perform(get("/api/v1/users/me").header("Accept-Language", locale)).andReturn();
            assertEquals(401, unauthenticated.getResponse().getStatus());
            assertEquals("UNAUTHENTICATED", body(unauthenticated).get("code").asString());
            assertLanguage(unauthenticated, locale.startsWith("en"));
            var csrf = mvc.perform(post("/api/v1/auth/login").header("Accept-Language", locale)
                .contentType("application/json").content("{}")).andReturn();
            assertEquals(403, csrf.getResponse().getStatus());
            assertEquals("CSRF_INVALID", body(csrf).get("code").asString());
            assertLanguage(csrf, locale.startsWith("en"));
        }
        assertLanguage(mvc.perform(get("/api/v1/users/me")).andReturn(), false);
        assertLanguage(mvc.perform(get("/api/v1/users/me").header("Accept-Language", "fr;q=1,en;q=0.8")).andReturn(), true);
    }

    @Test
    void businessErrorsAndValidationKeepCodesAndFieldShape() throws Exception {
        for (String locale : List.of("zh-CN", "en")) {
            var invalid = mvc.perform(withCsrf(post("/api/v1/auth/register"), locale)
                .contentType("application/json").content("{\"username\":\"!\",\"password\":\"x\"}")).andReturn();
            assertEquals(400, invalid.getResponse().getStatus());
            assertEquals("VALIDATION_ERROR", body(invalid).get("code").asString());
            String username = body(invalid).get("fields").get("username").asString();
            assertTrue(username.contains("6") && username.contains("32"), username);
            String password = body(invalid).get("fields").get("password").asString();
            assertTrue(password.contains("8") && password.contains("64"), password);
            assertLanguage(invalid, locale.equals("en"));
            var login = mvc.perform(withCsrf(post("/api/v1/auth/login"), locale)
                .contentType("application/json").content("{\"username\":\"unknown_test\",\"password\":\"x\"}")).andReturn();
            assertEquals(401, login.getResponse().getStatus());
            assertEquals("INVALID_CREDENTIALS", body(login).get("code").asString());
            assertLanguage(login, locale.equals("en"));
        }
        verify(context.getBean(IdentityService.class), never()).register(anyString(), anyString());
    }

    @Test
    void malformedJsonAndUnsupportedMediaTypesAreLocalized() throws Exception {
        var malformed = mvc.perform(withCsrf(post("/api/v1/auth/login"), "en")
            .contentType("application/json").content("{")).andReturn();
        assertEquals(400, malformed.getResponse().getStatus());
        assertLanguage(malformed, true);
        var mediaType = mvc.perform(withCsrf(post("/api/v1/auth/login"), "en")
            .contentType("text/plain").content("{}")).andReturn();
        assertEquals(415, mediaType.getResponse().getStatus());
        assertLanguage(mediaType, true);
    }

    @Test
    void migratedFeedbackHasEnglishWhileNewFeaturesUseTheConfirmedChineseFallback() throws Exception {
        var chinese = new java.util.Properties();
        var english = new java.util.Properties();
        try (var zh = new java.io.InputStreamReader(getClass().getResourceAsStream("/messages.properties"), StandardCharsets.UTF_8);
             var en = new java.io.InputStreamReader(getClass().getResourceAsStream("/messages_en.properties"), StandardCharsets.UTF_8)) {
            chinese.load(zh);
            english.load(en);
        }
        var chineseOnly = chinese.stringPropertyNames().stream().filter(key ->
                (key.startsWith("problem.training") && !key.equals("problem.trainingDeleteActive")) || key.equals("problem.ai.AI_STREAM_UNSUPPORTED"))
            .collect(java.util.stream.Collectors.toSet());
        assertFalse(chineseOnly.isEmpty());
        var translated = new java.util.HashSet<>(chinese.stringPropertyNames());
        translated.removeAll(chineseOnly);
        assertEquals(translated, english.stringPropertyNames());
        for (String key : chineseOnly) {
            assertEquals(chinese.getProperty(key), context.getBean(MessageSource.class).getMessage(key, null, java.util.Locale.ENGLISH), key);
        }
        for (String key : english.stringPropertyNames()) {
            String text = english.getProperty(key);
            assertFalse(text.isBlank(), key);
            assertFalse(text.codePoints().anyMatch(c -> Character.UnicodeScript.of(c) == Character.UnicodeScript.HAN), key);
        }
    }

    @Test
    void unexpectedFailuresReturnSafeLocalizedMessages() throws Exception {
        doThrow(new IllegalStateException("private-database-and-stack-detail"))
            .when(context.getBean(IdentityService.class)).login(anyString(), anyString());
        for (String locale : List.of("zh-CN", "en")) {
            var result = mvc.perform(withCsrf(post("/api/v1/auth/login"), locale)
                .contentType("application/json").content("{\"username\":\"test_user\",\"password\":\"password\"}")).andReturn();
            assertEquals(500, result.getResponse().getStatus());
            assertLanguage(result, locale.equals("en"));
            assertFalse(result.getResponse().getContentAsString().contains("private-database"));
            assertFalse(result.getResponse().getContentAsString().contains("IllegalStateException"));
        }
    }

    @Test
    void programmaticProfileValidationPreservesLocalizedFieldFeedback() throws Exception {
        doAnswer(invocation -> {
            var profile = new io.github.dayz316.ji.identity.internal.controller.UserProfileController.ProfileRequest("x".repeat(33), null, null, null, null);
            throw new jakarta.validation.ConstraintViolationException(context.getBean("validator", LocalValidatorFactoryBean.class).validate(profile));
        }).when(context.getBean(IdentityService.class)).login(anyString(), anyString());
        for (String locale : List.of("zh-CN", "en")) {
            var result = mvc.perform(withCsrf(post("/api/v1/auth/login"), locale)
                .contentType("application/json").content("{\"username\":\"test_user\",\"password\":\"password\"}")).andReturn();
            assertEquals(400, result.getResponse().getStatus());
            assertEquals("VALIDATION_ERROR", body(result).get("code").asString());
            assertTrue(body(result).get("fields").get("nickname").asString().contains("32"));
            assertLanguage(result, locale.equals("en"));
        }
    }

    private MockHttpServletRequestBuilder withCsrf(MockHttpServletRequestBuilder request, String locale) throws Exception {
        var csrf = mvc.perform(get("/api/v1/auth/csrf").header("Accept-Language", locale)).andReturn();
        var cookie = csrf.getResponse().getCookie("ji_csrf");
        assertNotNull(cookie);
        return request.cookie(cookie).header(body(csrf).get("headerName").asString(), body(csrf).get("token").asString())
            .header("Accept-Language", locale);
    }

    private JsonNode body(MvcResult result) throws Exception {
        return mapper.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8));
    }

    private void assertLanguage(MvcResult result, boolean english) throws Exception {
        assertEquals(english ? "en" : "zh-CN", result.getResponse().getHeader("Content-Language"));
        assertTrue(result.getResponse().getContentType().startsWith("application/problem+json"));
        String detail = body(result).get("detail").asString();
        assertEquals(!english, detail.codePoints().anyMatch(c -> Character.UnicodeScript.of(c) == Character.UnicodeScript.HAN), detail);
    }

    @Configuration
    @EnableWebMvc
    @EnableWebSecurity
    @org.springframework.boot.context.properties.EnableConfigurationProperties(
        io.github.dayz316.ji.identity.internal.config.AuthProperties.class)
    static class WebConfiguration implements WebMvcConfigurer {
        @Bean
        MessageSource messageSource() {
            var source = new ResourceBundleMessageSource();
            source.setBasename("messages");
            source.setDefaultEncoding("UTF-8");
            source.setFallbackToSystemLocale(false);
            return source;
        }

        @Bean
        LocalValidatorFactoryBean validator() {
            var validator = new LocalValidatorFactoryBean();
            validator.setValidationMessageSource(messageSource());
            return validator;
        }

        @Override
        public Validator getValidator() {
            return validator();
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
            return Clock.systemUTC();
        }
    }
}
