package io.github.dayz316.ji.identity.internal.security;

import io.github.dayz316.ji.identity.api.UserStatus;
import io.github.dayz316.ji.identity.internal.mapper.SessionMapper;
import io.github.dayz316.ji.identity.internal.mapper.UserMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Clock;
import java.util.List;
import java.util.UUID;

public class AccessTokenFilter extends OncePerRequestFilter {
    private final TokenService tokens;
    private final SessionMapper sessions;
    private final Clock clock;
    private final UserMapper users;

    public AccessTokenFilter(TokenService tokens, SessionMapper sessions, UserMapper users, Clock clock) {
        this.users = users;
        this.tokens = tokens;
        this.sessions = sessions;
        this.clock = clock;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
        throws ServletException, IOException {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            try {
                var jwt = tokens.decode(header.substring(7));
                if (jwt.getSubject() == null || jwt.getClaimAsString("sid") == null || jwt.getExpiresAt() == null
                    || !clock.instant().isBefore(jwt.getExpiresAt())) {
                    throw new IllegalArgumentException("Invalid access claims");
                }
                UUID userId = UUID.fromString(jwt.getSubject());
                var session = sessions.selectById(UUID.fromString(jwt.getClaimAsString("sid")));
                if (session != null && session.userId.equals(userId) && session.revokedAt == null && clock.instant().isBefore(session.expiresAt)) {
                    var user = users.selectById(userId);
                    if (user != null && user.status == UserStatus.ACTIVE) {
                        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(userId, null, List.of(new org.springframework.security.core.authority.SimpleGrantedAuthority("ROLE_" + user.role.name()))));
                        // SSE completion redispatches the same request. Preserve its validated identity without a session.
                        new org.springframework.security.web.context.RequestAttributeSecurityContextRepository()
                            .saveContext(SecurityContextHolder.getContext(), request, response);
                    }
                }
            } catch (JwtException | IllegalArgumentException ignored) {
                SecurityContextHolder.clearContext();
            }
        }
        chain.doFilter(request, response);
    }
}
