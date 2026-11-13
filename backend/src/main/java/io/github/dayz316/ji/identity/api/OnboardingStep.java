package io.github.dayz316.ji.identity.api;

public enum OnboardingStep {
    IDENTITY(0), BODY(1), COMPLETED(2);
    @com.baomidou.mybatisplus.annotation.EnumValue
    private final int code;

    OnboardingStep(int code) {
        this.code = code;
    }
}
