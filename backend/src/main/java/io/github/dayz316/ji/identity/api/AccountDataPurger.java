package io.github.dayz316.ji.identity.api;

import java.util.UUID;

/**
 * SPI implemented by business modules to purge user-owned records inside the caller's locked user transaction.
 */
public interface AccountDataPurger {
    int order();

    void purgeUserData(UUID userId);
}
