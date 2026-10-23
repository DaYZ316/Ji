package io.github.dayz316.ji.shared.api;

public class ApiProblem extends RuntimeException {
    public final int status;
    public final String code;

    public ApiProblem(int status, String code, String detail) {
        super(detail);
        this.status = status;
        this.code = code;
    }

    public static ApiProblem unauthorized() {
        return new ApiProblem(401, "UNAUTHENTICATED", "登录已失效，请重新登录。");
    }
}
