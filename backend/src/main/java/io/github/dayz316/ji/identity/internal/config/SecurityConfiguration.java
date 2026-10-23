package io.github.dayz316.ji.identity.internal.config;

import io.github.dayz316.ji.identity.internal.security.AccessTokenFilter;
import io.github.dayz316.ji.identity.internal.security.TokenService;

import io.github.dayz316.ji.identity.internal.mapper.SessionMapper;
import io.github.dayz316.ji.identity.internal.mapper.UserMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.password.DelegatingPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.crypto.password.Pbkdf2PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfException;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.net.URI;
import java.time.Clock;
import java.util.Map;

@Configuration(proxyBeanMethods = false)
public class SecurityConfiguration {
    private static void writeProblem(JsonMapper mapper, HttpServletRequest req, HttpServletResponse res,
                                     int status, String code, String detail) throws IOException {
        var problem = ProblemDetail.forStatusAndDetail(HttpStatusCode.valueOf(status), detail);
        problem.setProperty("code", code);
        problem.setInstance(URI.create(req.getRequestURI()));
        res.setStatus(status);
        res.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        mapper.writeValue(res.getOutputStream(), problem);
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return new DelegatingPasswordEncoder("pbkdf2-v5_8", Map.of("pbkdf2-v5_8", Pbkdf2PasswordEncoder.defaultsForSpringSecurity_v5_8()));
    }

    @Bean
    @ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
    SecurityFilterChain securityFilterChain(HttpSecurity http, Environment environment, JsonMapper jsonMapper,
                                            TokenService tokens, SessionMapper sessions, UserMapper users, Clock clock) throws Exception {
        var csrf = new CookieCsrfTokenRepository();
        csrf.setCookiePath("/api/v1/auth");
        csrf.setCookieCustomizer(cookie -> cookie.httpOnly(true).sameSite("Lax")
            .secure(environment.getProperty("app.auth.cookie-secure", Boolean.class, true)));
        http.formLogin(AbstractHttpConfigurer::disable).httpBasic(AbstractHttpConfigurer::disable)
            .logout(AbstractHttpConfigurer::disable).requestCache(AbstractHttpConfigurer::disable)
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .csrf(c -> c.csrfTokenRepository(csrf))
            .addFilterBefore(new AccessTokenFilter(tokens, sessions, users, clock), UsernamePasswordAuthenticationFilter.class)
            .authorizeHttpRequests(a -> {
                a.requestMatchers(HttpMethod.GET, "/actuator/health", "/actuator/health/liveness", "/api/v1/auth/csrf").permitAll();
                a.requestMatchers(HttpMethod.POST, "/api/v1/auth/register", "/api/v1/auth/login", "/api/v1/auth/refresh", "/api/v1/auth/logout").permitAll();
                a.requestMatchers(HttpMethod.GET, "/api/v1/admin/users").hasRole("ADMIN");
                a.requestMatchers("/api/v1/users/me", "/api/v1/membership/me", "/api/v1/auth/change-password").authenticated();
                if (environment.acceptsProfiles(Profiles.of("dev")))
                    a.requestMatchers("/v3/api-docs", "/v3/api-docs/**", "/swagger-ui.html", "/swagger-ui/**").permitAll();
                a.anyRequest().denyAll();
            }).exceptionHandling(e -> e
                .authenticationEntryPoint((req, res, ex) -> writeProblem(jsonMapper, req, res, 401, "UNAUTHENTICATED", "请先登录。"))
                .accessDeniedHandler((req, res, ex) -> writeProblem(jsonMapper, req, res, 403,
                    ex instanceof CsrfException ? "CSRF_INVALID" : "FORBIDDEN", "请求被拒绝，请刷新后重试。")));
        return http.build();
    }
}
