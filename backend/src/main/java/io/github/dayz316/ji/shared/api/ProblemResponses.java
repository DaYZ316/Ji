package io.github.dayz316.ji.shared.api;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.MessageSource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.servlet.LocaleResolver;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.net.URI;
import java.util.Locale;

public class ProblemResponses {
    private final MessageSource messages;
    private final LocaleResolver locales;
    private final JsonMapper mapper;

    public ProblemResponses(MessageSource messages, LocaleResolver locales, JsonMapper mapper) {
        this.messages = messages;
        this.locales = locales;
        this.mapper = mapper;
    }

    public Locale locale(HttpServletRequest request) {
        return locales.resolveLocale(request).getLanguage().equals("en") ? Locale.ENGLISH : Locale.SIMPLIFIED_CHINESE;
    }

    public ResponseEntity<ProblemDetail> response(HttpServletRequest request, int status, String code,
                                                  String messageKey, Object... arguments) {
        var locale = locale(request);
        var problem = ProblemDetail.forStatusAndDetail(HttpStatusCode.valueOf(status),
            messages.getMessage(messageKey, arguments, locale));
        problem.setTitle(messages.getMessage("http." + status, null,
            messages.getMessage("http.error", null, locale), locale));
        problem.setInstance(URI.create(request.getRequestURI()));
        var requestId = (String) request.getAttribute(
            io.github.dayz316.ji.shared.internal.filter.RequestIdFilter.ATTRIBUTE);
        if (requestId != null) problem.setProperty("requestId", requestId);
        if (code != null) problem.setProperty("code", code);
        return ResponseEntity.status(status).contentType(MediaType.APPLICATION_PROBLEM_JSON)
            .header(HttpHeaders.CONTENT_LANGUAGE, locale.toLanguageTag()).body(problem);
    }

    public void write(HttpServletRequest request, HttpServletResponse response, int status, String code,
                      String messageKey) throws IOException {
        var result = response(request, status, code, messageKey);
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        response.setHeader(HttpHeaders.CONTENT_LANGUAGE, result.getHeaders().getFirst(HttpHeaders.CONTENT_LANGUAGE));
        mapper.writeValue(response.getOutputStream(), result.getBody());
    }
}
