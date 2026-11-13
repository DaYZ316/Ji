package io.github.dayz316.ji.identity.internal.controller;

import io.github.dayz316.ji.administration.internal.controller.AdminUsersController.StatusRequest;
import io.github.dayz316.ji.identity.api.UserStatus;
import io.github.dayz316.ji.identity.internal.controller.UserProfileController.ProfileRequest;
import jakarta.validation.Validation;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.*;

class UserProfileValidationTests {
    @Test
    void optionalFieldsTrimmedNamesAndMeasurementBoundaries() {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            var validator = factory.getValidator();
            assertTrue(validator.validate(new ProfileRequest(null, null, null, null, null)).isEmpty());
            assertTrue(validator.validate(new ProfileRequest(null, null, null, null, null, "person@example.com")).isEmpty());
            assertFalse(validator.validate(new ProfileRequest(null, null, null, null, null, "not-an-email")).isEmpty());
            assertTrue(validator.validate(new ProfileRequest("  昵称  ", null, LocalDate.of(1990, 1, 1), new BigDecimal("300.0"), new BigDecimal("1000.00"))).isEmpty());
            assertEquals("昵称", new ProfileRequest("  昵称  ", null, null, null, null).nickname());
            assertTrue(validator.validate(new ProfileRequest(" ".repeat(100) + "a".repeat(32), null, null, null, null)).isEmpty());
            assertFalse(validator.validate(new ProfileRequest("a".repeat(33), null, null, null, null)).isEmpty());
            assertFalse(validator.validate(new ProfileRequest(null, null, LocalDate.of(9999, 1, 1), null, null)).isEmpty());
            for (String value : new String[]{"0", "-1", "300.1", "180.11"})
                assertFalse(validator.validate(new ProfileRequest(null, null, null, new BigDecimal(value), null)).isEmpty(), value);
            for (String value : new String[]{"0", "-1", "1000.01", "60.111"})
                assertFalse(validator.validate(new ProfileRequest(null, null, null, null, new BigDecimal(value))).isEmpty(), value);
            assertTrue(validator.validate(new StatusRequest(UserStatus.DISABLED, "  运维处理  ")).isEmpty());
            assertFalse(validator.validate(new StatusRequest(UserStatus.DISABLED, "   ")).isEmpty());
            assertFalse(validator.validate(new StatusRequest(null, "说明")).isEmpty());
            assertFalse(validator.validate(new StatusRequest(UserStatus.ACTIVE, "a".repeat(201))).isEmpty());
        }
    }
}
