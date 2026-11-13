package io.github.dayz316.ji.shared.internal.filter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.jspecify.annotations.NonNull;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

@Component
public class ApiCacheFilter extends OncePerRequestFilter {
    private final org.springframework.web.servlet.LocaleResolver locales;

    public ApiCacheFilter(org.springframework.web.servlet.LocaleResolver locales) {
        this.locales = locales;
    }

    @Override
    protected void doFilterInternal(@NonNull HttpServletRequest req, @NonNull HttpServletResponse res, @NonNull FilterChain chain)
        throws ServletException, IOException {
        if (req.getRequestURI().startsWith("/api/")) {
            res.setHeader("Cache-Control", "no-store");
            res.addHeader("Vary", "Accept-Language");
            res.setHeader("Content-Language", "en".equals(locales.resolveLocale(req).getLanguage()) ? "en" : "zh-CN");
        }
        chain.doFilter(req, res);
    }
}
