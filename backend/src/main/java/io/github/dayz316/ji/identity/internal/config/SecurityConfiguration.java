package io.github.dayz316.ji.identity.internal.config;

import io.github.dayz316.ji.identity.internal.mapper.SessionMapper;
import io.github.dayz316.ji.identity.internal.mapper.UserMapper;
import io.github.dayz316.ji.identity.internal.security.AccessTokenFilter;
import io.github.dayz316.ji.identity.internal.security.TokenService;
import io.github.dayz316.ji.shared.api.ProblemResponses;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.annotation.web.configurers.HeadersConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.password.DelegatingPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.crypto.password.Pbkdf2PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfException;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter;

import java.time.Clock;
import java.util.Map;

@Configuration(proxyBeanMethods = false)
public class SecurityConfiguration {
    @Bean
    PasswordEncoder passwordEncoder() {
        return new DelegatingPasswordEncoder("pbkdf2-v5_8", Map.of("pbkdf2-v5_8", Pbkdf2PasswordEncoder.defaultsForSpringSecurity_v5_8()));
    }

    @Bean
    @ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
    SecurityFilterChain securityFilterChain(HttpSecurity http, AuthProperties auth, Environment environment,
                                            ProblemResponses problems, TokenService tokens, SessionMapper sessions,
                                            UserMapper users, Clock clock) throws Exception {
        var csrf = new CookieCsrfTokenRepository();
        csrf.setCookieName("ji_csrf");
        csrf.setCookiePath("/api/v1");
        csrf.setCookieCustomizer(cookie -> cookie.httpOnly(true).sameSite("Lax")
            .secure(auth.cookieSecure()));
        http.formLogin(AbstractHttpConfigurer::disable).httpBasic(AbstractHttpConfigurer::disable)
            .logout(AbstractHttpConfigurer::disable).requestCache(AbstractHttpConfigurer::disable)
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .securityContext(s -> s.securityContextRepository(new org.springframework.security.web.context.RequestAttributeSecurityContextRepository()))
            .headers(h -> {
                h.contentTypeOptions(Customizer.withDefaults())
                    .frameOptions(HeadersConfigurer.FrameOptionsConfig::deny)
                    .referrerPolicy(r -> r.policy(ReferrerPolicyHeaderWriter.ReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN))
                    .permissionsPolicyHeader(p -> p.policy("camera=(self), microphone=(), geolocation=(), payment=()"));
                if (!environment.acceptsProfiles(Profiles.of("dev"))) {
                    h.contentSecurityPolicy(c -> c.policyDirectives("default-src 'none'; frame-ancestors 'none'"));
                }
            })
            .csrf(c -> c.csrfTokenRepository(csrf))
            .addFilterBefore(new AccessTokenFilter(tokens, sessions, users, clock), UsernamePasswordAuthenticationFilter.class)
            .authorizeHttpRequests(a -> {
                a.requestMatchers(HttpMethod.GET, "/actuator/health", "/actuator/health/liveness", "/api/v1/auth/csrf").permitAll();
                a.requestMatchers(HttpMethod.GET, "/api/v1/auth/github/callback").permitAll();
                a.requestMatchers(HttpMethod.POST, "/api/v1/auth/github").permitAll();
                a.requestMatchers(HttpMethod.GET, "/api/v1/auth/oauth/providers", "/api/v1/auth/oauth/pending", "/api/v1/auth/oauth/{provider}/callback").permitAll();
                a.requestMatchers(HttpMethod.POST, "/api/v1/auth/oauth/{provider}/start", "/api/v1/auth/oauth/pending/bind", "/api/v1/auth/oauth/pending/register").permitAll();
                a.requestMatchers(HttpMethod.DELETE, "/api/v1/auth/oauth/pending").permitAll();
                a.requestMatchers(HttpMethod.POST, "/api/v1/auth/oauth/pending/password").authenticated();
                a.requestMatchers(HttpMethod.DELETE, "/api/v1/auth/oauth/bindings/{provider}").authenticated();
                a.requestMatchers(HttpMethod.GET, "/api/v1/users/me/oauth-identities").authenticated();
                a.requestMatchers(HttpMethod.POST, "/api/v1/auth/register", "/api/v1/auth/login", "/api/v1/auth/refresh", "/api/v1/auth/logout").permitAll();
                a.requestMatchers(HttpMethod.GET, "/api/v1/admin/users", "/api/v1/admin/users/{id}").hasRole("ADMIN");
                a.requestMatchers("/api/v1/admin/ai/**").hasRole("ADMIN");
                a.requestMatchers(HttpMethod.GET, "/api/v1/admin/flyway", "/api/v1/admin/flyway/{id}").hasRole("ADMIN");
                a.requestMatchers(HttpMethod.PUT, "/api/v1/admin/users/{id}/status",
                    "/api/v1/admin/users/{id}/membership").hasRole("ADMIN");
                a.requestMatchers(HttpMethod.GET, "/api/v1/admin/membership/codes").hasRole("ADMIN");
                a.requestMatchers(HttpMethod.POST, "/api/v1/admin/membership/codes").hasRole("ADMIN");
                a.requestMatchers(HttpMethod.DELETE, "/api/v1/admin/membership/codes/{id}").hasRole("ADMIN");
                a.requestMatchers(HttpMethod.GET, "/api/v1/users/me/profile", "/api/v1/users/me/export").authenticated();
                a.requestMatchers(HttpMethod.POST, "/api/v1/users/me/avatar").authenticated();
                a.requestMatchers(HttpMethod.DELETE, "/api/v1/users/me/avatar", "/api/v1/users/me").authenticated();
                a.requestMatchers(HttpMethod.PUT, "/api/v1/users/me/language").authenticated();
                a.requestMatchers(HttpMethod.GET, "/api/v1/admin/exercises", "/api/v1/admin/exercises/{id}").hasRole("ADMIN");
                a.requestMatchers(HttpMethod.POST, "/api/v1/admin/exercises").hasRole("ADMIN");
                a.requestMatchers(HttpMethod.PUT, "/api/v1/admin/exercises/{id}", "/api/v1/admin/exercises/{id}/status").hasRole("ADMIN");
                a.requestMatchers(HttpMethod.GET, "/api/v1/exercises", "/api/v1/exercises/metadata", "/api/v1/exercises/index", "/api/v1/exercises/recent", "/api/v1/exercises/{id}", "/api/v1/exercises/{id}/source", "/api/v1/exercises/{id}/stats").authenticated();
                a.requestMatchers(HttpMethod.POST, "/api/v1/exercises").authenticated();
                a.requestMatchers(HttpMethod.PUT, "/api/v1/exercises/{id}", "/api/v1/exercises/{id}/status", "/api/v1/exercises/{id}/favorite").authenticated();
                a.requestMatchers(HttpMethod.DELETE, "/api/v1/exercises/{id}/favorite").authenticated();
                a.requestMatchers(HttpMethod.PUT, "/api/v1/users/me/profile").authenticated();
                a.requestMatchers(HttpMethod.PATCH, "/api/v1/users/me/profile").authenticated();
                a.requestMatchers(HttpMethod.PUT, "/api/v1/users/me/onboarding/identity", "/api/v1/users/me/onboarding/body").authenticated();
                a.requestMatchers(HttpMethod.POST, "/api/v1/users/me/onboarding/skip").authenticated();
                a.requestMatchers("/api/v1/users/me", "/api/v1/membership/me", "/api/v1/auth/change-password").authenticated();
                a.requestMatchers(HttpMethod.POST, "/api/v1/membership/redeem").authenticated();
                if (environment.acceptsProfiles(Profiles.of("dev"))) {
                    a.requestMatchers("/v3/api-docs", "/v3/api-docs/**", "/swagger-ui.html", "/swagger-ui/**").permitAll();
                }
                a.requestMatchers("/api/v1/ai/**").authenticated();
                a.requestMatchers(HttpMethod.GET, "/api/v1/nutrition/profile", "/api/v1/nutrition/daily",
                    "/api/v1/nutrition/calendar", "/api/v1/nutrition/templates",
                    "/api/v1/nutrition/weights",
                    "/api/v1/nutrition/weekly-reports/latest",
                    "/api/v1/nutrition/weekly-reports").authenticated();
                a.requestMatchers(HttpMethod.POST, "/api/v1/nutrition/meals", "/api/v1/nutrition/templates",
                    "/api/v1/nutrition/templates/{id}/log",
                    "/api/v1/nutrition/weekly-reports/{id}/apply",
                    "/api/v1/nutrition/weekly-reports/{id}/dismiss").authenticated();
                a.requestMatchers(HttpMethod.PUT, "/api/v1/nutrition/profile", "/api/v1/nutrition/meals/{id}",
                    "/api/v1/nutrition/templates/{id}", "/api/v1/nutrition/weights/{date}").authenticated();
                a.requestMatchers(HttpMethod.DELETE, "/api/v1/nutrition/meals/{id}",
                    "/api/v1/nutrition/templates/{id}", "/api/v1/nutrition/weights/{date}").authenticated();
                a.requestMatchers(HttpMethod.GET, "/api/v1/training-plans", "/api/v1/training-plans/{id}", "/api/v1/training-schedule", "/api/v1/training-preferences", "/api/v1/training-mesocycles/active", "/api/v1/training-progressions/latest", "/api/v1/workouts", "/api/v1/workouts/calendar", "/api/v1/workouts/current", "/api/v1/workouts/stats/muscles", "/api/v1/workouts/daily-brief", "/api/v1/workouts/{id}", "/api/v1/workouts/{id}/summary", "/api/v1/workouts/{id}/substitutes", "/api/v1/workouts/{id}/exercises/{workoutExerciseId}/substitutes").authenticated();
                a.requestMatchers(HttpMethod.POST, "/api/v1/training-plans", "/api/v1/training-plans/{id}/copy", "/api/v1/training-schedule/apply-weekly-plan", "/api/v1/training-mesocycles", "/api/v1/training-mesocycles/{id}/archive", "/api/v1/training-progressions/{id}/apply", "/api/v1/training-progressions/{id}/dismiss", "/api/v1/workouts", "/api/v1/workouts/quick-log", "/api/v1/workouts/{id}/commands", "/api/v1/workouts/{id}/commands/batch").authenticated();
                a.requestMatchers(HttpMethod.PUT, "/api/v1/training-plans/{id}", "/api/v1/training-schedule", "/api/v1/training-preferences").authenticated();
                a.requestMatchers(HttpMethod.PATCH, "/api/v1/workouts/{id}/record", "/api/v1/workouts/{id}/date").authenticated();
                a.requestMatchers(HttpMethod.DELETE, "/api/v1/training-plans/{id}", "/api/v1/training-schedule", "/api/v1/workouts/{id}").authenticated();
                a.anyRequest().denyAll();
            }).exceptionHandling(e -> e
                .authenticationEntryPoint((req, res, ex) -> problems.write(req, res, 401, "UNAUTHENTICATED", "problem.loginRequired"))
                .accessDeniedHandler((req, res, ex) -> problems.write(req, res, 403,
                    ex instanceof CsrfException ? "CSRF_INVALID" : "FORBIDDEN",
                    ex instanceof CsrfException ? "problem.csrf" : "problem.denied")));
        return http.build();
    }
}
