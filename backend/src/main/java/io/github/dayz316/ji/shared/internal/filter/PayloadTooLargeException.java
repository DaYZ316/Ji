package io.github.dayz316.ji.shared.internal.filter;

import java.io.IOException;

/**
 * Raised when a streaming or chunked request body exceeds the configured byte boundary.
 */
public final class PayloadTooLargeException extends IOException {
    public PayloadTooLargeException(String message) {
        super(message);
    }
}
