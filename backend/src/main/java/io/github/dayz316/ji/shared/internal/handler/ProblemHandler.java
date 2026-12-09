package io.github.dayz316.ji.shared.internal.handler;

import io.github.dayz316.ji.shared.api.ApiProblem;
import io.github.dayz316.ji.shared.api.ProblemResponses;
import io.github.dayz316.ji.shared.internal.filter.PayloadTooLargeException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolationException;
import org.jspecify.annotations.NonNull;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.ServletWebRequest;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartException;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

import java.util.LinkedHashMap;

@RestControllerAdvice
public class ProblemHandler extends ResponseEntityExceptionHandler {
    private static final Logger log = LoggerFactory.getLogger(ProblemHandler.class);
    private final ProblemResponses problems;

    public ProblemHandler(ProblemResponses problems) {
        this.problems = problems;
    }

    @ExceptionHandler(ApiProblem.class)
    ResponseEntity<ProblemDetail> problem(ApiProblem exception, HttpServletRequest request) {
        var response = problems.response(request, exception.status, exception.code, exception.messageKey, exception.arguments);
        if (exception.retryAfterSeconds > 0) {
            response.getHeaders().set(HttpHeaders.RETRY_AFTER, Integer.toString(exception.retryAfterSeconds));
        }
        return response;
    }

    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(@NonNull MethodArgumentNotValidException exception,
                                                                  @NonNull HttpHeaders headers, @NonNull HttpStatusCode status,
                                                                  @NonNull WebRequest request) {
        var response = problems.response(((ServletWebRequest) request).getRequest(), 400,
            "VALIDATION_ERROR", "problem.validation");
        var fields = new LinkedHashMap<String, String>();
        exception.getBindingResult().getFieldErrors().forEach(e -> fields.putIfAbsent(e.getField(), e.getDefaultMessage()));
        if (response.getBody() != null) {
            response.getBody().setProperty("fields", fields);
        }
        return new ResponseEntity<>(response.getBody(), response.getHeaders(), response.getStatusCode());
    }

    @ExceptionHandler(ConstraintViolationException.class)
    ResponseEntity<ProblemDetail> validation(ConstraintViolationException exception, HttpServletRequest request) {
        var response = problems.response(request, 400, "VALIDATION_ERROR", "problem.validation");
        var fields = new LinkedHashMap<String, String>();
        exception.getConstraintViolations().stream()
            .sorted(java.util.Comparator.comparing(violation -> violation.getPropertyPath().toString() + violation.getMessageTemplate()))
            .forEach(violation -> fields.putIfAbsent(violation.getPropertyPath().toString(), violation.getMessage()));
        if (response.getBody() != null) {
            response.getBody().setProperty("fields", fields);
        }
        return response;
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<ProblemDetail> conflict(HttpServletRequest request) {
        return problems.response(request, 409, "CONFLICT", "problem.conflict");
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<ProblemDetail> unexpected(Exception exception, HttpServletRequest request) throws Exception {
        // Let the security filter preserve its own 401/403 response handling.
        if (exception instanceof org.springframework.security.access.AccessDeniedException
            || exception instanceof org.springframework.security.core.AuthenticationException) {
            throw exception;
        }
        // Never print an exception message: database and upstream messages may contain parameters.
        var requestId = (String) request.getAttribute(
            io.github.dayz316.ji.shared.internal.filter.RequestIdFilter.ATTRIBUTE);
        var frame = exception.getStackTrace().length == 0 ? "unknown" : exception.getStackTrace()[0].toString();
        log.error("Unhandled API failure requestId={} type={} at={}",
            requestId == null ? "-" : requestId, exception.getClass().getSimpleName(), frame);
        return problems.response(request, 500, null, "problem.unexpected");
    }

    @Override
    protected ResponseEntity<Object> handleMaxUploadSizeExceededException(@NonNull MaxUploadSizeExceededException exception,
                                                                          @NonNull HttpHeaders headers,
                                                                          @NonNull HttpStatusCode status,
                                                                          @NonNull WebRequest request) {
        var response = problems.response(((ServletWebRequest) request).getRequest(), 413,
            "PAYLOAD_TOO_LARGE", "problem.payloadTooLarge");
        return new ResponseEntity<>(response.getBody(), response.getHeaders(), response.getStatusCode());
    }

    @ExceptionHandler(MultipartException.class)
    ResponseEntity<ProblemDetail> multipart(MultipartException exception, HttpServletRequest request) {
        if (hasCause(exception, PayloadTooLargeException.class)
            || hasCause(exception, MaxUploadSizeExceededException.class)) {
            return problems.response(request, 413, "PAYLOAD_TOO_LARGE", "problem.payloadTooLarge");
        }
        return problems.response(request, 400, null, "problem.request");
    }

    @Override
    protected ResponseEntity<Object> handleHttpMessageNotReadable(@NonNull HttpMessageNotReadableException exception,
                                                                  @NonNull HttpHeaders headers, @NonNull HttpStatusCode status,
                                                                  @NonNull WebRequest request) {
        if (hasCause(exception, PayloadTooLargeException.class)) {
            var response = problems.response(((ServletWebRequest) request).getRequest(), 413,
                "PAYLOAD_TOO_LARGE", "problem.payloadTooLarge");
            return new ResponseEntity<>(response.getBody(), response.getHeaders(), response.getStatusCode());
        }
        return super.handleHttpMessageNotReadable(exception, headers, status, request);
    }

    private static boolean hasCause(Throwable throwable, Class<? extends Throwable> target) {
        Throwable current = throwable;
        while (current != null) {
            if (target.isInstance(current)) {
                return true;
            }
            current = current.getCause();
        }
        return false;
    }

    @Override
    protected ResponseEntity<Object> handleExceptionInternal(@NonNull Exception exception, @Nullable Object body,
                                                             @NonNull HttpHeaders headers, @NonNull HttpStatusCode status,
                                                             @NonNull WebRequest request) {
        var response = problems.response(((ServletWebRequest) request).getRequest(), status.value(), null,
            status.is5xxServerError() ? "problem.unexpected" : "problem.request");
        var merged = new HttpHeaders();
        merged.putAll(headers);
        merged.putAll(response.getHeaders());
        return new ResponseEntity<>(response.getBody(), merged, status);
    }
}
