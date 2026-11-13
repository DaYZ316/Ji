package io.github.dayz316.ji.identity.internal.controller;

import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class AuthValidationTests {
    private ValidatorFactory factory;
    private Validator validator;

    @BeforeEach
    void setup() {
        factory = Validation.buildDefaultValidatorFactory();
        validator = factory.getValidator();
    }

    @AfterEach
    void close() {
        factory.close();
    }

    @Test
    void registrationAcceptsOnlyTheNewLengthRange() {
        assertTrue(validator.validate(new AuthController.Credentials("a".repeat(6), "p".repeat(8))).isEmpty());
        assertTrue(validator.validate(new AuthController.Credentials("a".repeat(32), "p".repeat(64))).isEmpty());
        for (int length : new int[]{5, 33})
            assertFalse(validator.validate(new AuthController.Credentials("a".repeat(length), "p".repeat(8))).isEmpty());
        for (int length : new int[]{7, 65})
            assertFalse(validator.validate(new AuthController.Credentials("abcdef", "p".repeat(length))).isEmpty());
        assertFalse(validator.validate(new AuthController.Credentials("bad-name", "p".repeat(8))).isEmpty());
    }

    @Test
    void passwordChangesApplyTheNewRangeOnlyToTheNewPassword() {
        assertTrue(validator.validate(new AuthController.PasswordChange("x", "p".repeat(8))).isEmpty());
        assertTrue(validator.validate(new AuthController.PasswordChange("p".repeat(128), "p".repeat(64))).isEmpty());
        for (int length : new int[]{7, 65})
            assertFalse(validator.validate(new AuthController.PasswordChange("old", "p".repeat(length))).isEmpty());
        assertFalse(validator.validate(new AuthController.PasswordChange("", "p".repeat(8))).isEmpty());
        assertFalse(validator.validate(new AuthController.PasswordChange("p".repeat(129), "p".repeat(8))).isEmpty());
    }

    @Test
    void loginKeepsExistingCredentialsCompatible() {
        assertTrue(validator.validate(new AuthController.LoginCredentials("abc", "x")).isEmpty());
        assertTrue(validator.validate(new AuthController.LoginCredentials("a".repeat(32), "p".repeat(128))).isEmpty());
        assertFalse(validator.validate(new AuthController.LoginCredentials("ab", "x")).isEmpty());
        assertFalse(validator.validate(new AuthController.LoginCredentials("a".repeat(33), "x")).isEmpty());
        assertFalse(validator.validate(new AuthController.LoginCredentials("abcdef", "")).isEmpty());
        assertFalse(validator.validate(new AuthController.LoginCredentials("abcdef", "p".repeat(129))).isEmpty());
    }
}
