package io.github.dayz316.ji.shared.api;

public class ApiProblem extends RuntimeException {
    public final int status;
    public final String code;
    public final String messageKey;
    public final Object[] arguments;
    public int retryAfterSeconds;
    public String detail;

    public ApiProblem(int status, String code, String messageKey, Object... arguments) {
        super(messageKey);
        this.status = status;
        this.code = code;
        this.messageKey = messageKey;
        this.arguments = arguments.clone();
    }

    public static ApiProblem unauthorized() {
        return new ApiProblem(401, "UNAUTHENTICATED", "problem.sessionExpired");
    }

    public ApiProblem retryAfter(int seconds) {
        this.retryAfterSeconds = seconds;
        return this;
    }

    public ApiProblem withDetail(String detail) {
        this.detail = detail;
        return this;
    }
}
