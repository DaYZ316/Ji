package dev.ji.identity;

import org.springframework.web.bind.annotation.*;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.*;
import java.util.LinkedHashMap;

@RestControllerAdvice
public class ProblemHandler {
    @ExceptionHandler(ApiProblem.class)
    ProblemDetail problem(ApiProblem exception) {
        return create(exception.status, exception.code, exception.getMessage());
    }
    @ExceptionHandler(MethodArgumentNotValidException.class)
    ProblemDetail validation(MethodArgumentNotValidException exception) {
        var problem = create(400, "VALIDATION_ERROR", "请检查填写内容。");
        var fields = new LinkedHashMap<String, String>();
        exception.getBindingResult().getFieldErrors().forEach(e -> fields.putIfAbsent(e.getField(), e.getDefaultMessage()));
        problem.setProperty("fields", fields);
        return problem;
    }
    @ExceptionHandler(DataIntegrityViolationException.class)
    ProblemDetail conflict() {
        return create(409, "CONFLICT", "记录已存在或发生冲突，请刷新后重试。");
    }
    static ProblemDetail create(int status, String code, String detail) {
        var problem = ProblemDetail.forStatusAndDetail(HttpStatusCode.valueOf(status), detail);
        problem.setProperty("code", code);
        return problem;
    }
}
