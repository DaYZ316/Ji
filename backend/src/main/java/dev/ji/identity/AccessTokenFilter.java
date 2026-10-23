package dev.ji.identity;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.web.filter.OncePerRequestFilter;
import java.io.IOException;
import java.time.Clock;
import java.util.*;

public class AccessTokenFilter extends OncePerRequestFilter {
    private final TokenService tokens;
    private final SessionRepository sessions;
    private final Clock clock;
    public AccessTokenFilter(TokenService tokens, SessionRepository sessions, Clock clock) {
        this.tokens = tokens; this.sessions = sessions; this.clock = clock;
    }
    @Override protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            try {
                var jwt = tokens.decode(header.substring(7));
                if (jwt.getSubject() == null || jwt.getClaimAsString("sid") == null || jwt.getExpiresAt() == null
                        || !clock.instant().isBefore(jwt.getExpiresAt())) throw new IllegalArgumentException("Invalid access claims");
                UUID userId = UUID.fromString(jwt.getSubject());
                var session = sessions.findById(UUID.fromString(jwt.getClaimAsString("sid"))).orElse(null);
                if (session != null && session.userId.equals(userId) && session.revokedAt == null && clock.instant().isBefore(session.expiresAt)) {
                    SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(userId, null, List.of()));
                }
            } catch (JwtException | IllegalArgumentException ignored) {
                SecurityContextHolder.clearContext();
            }
        }
        chain.doFilter(request, response);
    }
}
