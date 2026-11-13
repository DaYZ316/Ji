package io.github.dayz316.ji.ai.internal.service;

import org.junit.jupiter.api.Test;

import java.util.Base64;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class CredentialCipherTests {
    private final CredentialCipher cipher = new CredentialCipher(Base64.getEncoder().encodeToString(new byte[32]));
    private final UUID user = UUID.randomUUID();
    private final UUID connection = UUID.randomUUID();

    @Test
    void bindsCiphertextToOwnerAndConnection() {
        var encrypted = cipher.encrypt(user, connection, "sk-example");
        assertEquals("sk-example", cipher.decrypt(user, connection, encrypted));
        assertThrows(IllegalStateException.class, () -> cipher.decrypt(UUID.randomUUID(), connection, encrypted));
        assertThrows(IllegalStateException.class, () -> cipher.decrypt(user, UUID.randomUUID(), encrypted));
    }

    @Test
    void usesFreshNoncesAndDetectsTampering() {
        var first = cipher.encrypt(user, connection, "sk-example");
        var second = cipher.encrypt(user, connection, "sk-example");
        assertFalse(java.util.Arrays.equals(first.nonce(), second.nonce()));
        byte[] altered = first.ciphertext();
        altered[0] ^= 1;
        var tampered = new CredentialCipher.Encrypted(first.version(), first.nonce(), altered);
        assertThrows(IllegalStateException.class, () -> cipher.decrypt(user, connection, tampered));
    }

    @Test
    void rejectsMissingOrInvalidKey() {
        assertThrows(IllegalStateException.class, () -> new CredentialCipher(""));
        assertThrows(IllegalStateException.class, () -> new CredentialCipher("invalid"));
        assertThrows(IllegalStateException.class, () -> new CredentialCipher(Base64.getEncoder().encodeToString(new byte[16])));
    }
}
