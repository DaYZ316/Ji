package io.github.dayz316.ji.identity.api;

import java.util.UUID;

/**
 * SPI implemented by business modules to export user-owned sanitized data for account export.
 */
public interface AccountDataExporter {
    String section();

    int order();

    Object exportData(UUID userId);
}
