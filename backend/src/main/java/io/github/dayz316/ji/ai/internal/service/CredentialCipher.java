package io.github.dayz316.ji.ai.internal.service;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.UUID;

/**
 * Encrypts provider credentials and binds them to their owner and connection.
 */
public final class CredentialCipher {
    private static final int KEY_BYTES = 32;
    private static final int NONCE_BYTES = 12;
    private final SecretKeySpec key;
    private final SecureRandom random = new SecureRandom();

    public CredentialCipher(String base64Key) {
        if (base64Key == null || base64Key.isBlank()) {
            throw new IllegalStateException("AI credential encryption key is not configured");
        }
        byte[] decoded;
        try {
            decoded = Base64.getDecoder().decode(base64Key);
        } catch (IllegalArgumentException ex) {
            throw new IllegalStateException("AI credential encryption key must be base64", ex);
        }
        if (decoded.length != KEY_BYTES) {
            throw new IllegalStateException("AI credential encryption key must be 32 bytes");
        }
        key = new SecretKeySpec(decoded, "AES");
        java.util.Arrays.fill(decoded, (byte) 0);
    }

    public Encrypted encrypt(UUID userId, UUID connectionId, String plaintext) {
        byte[] nonce = new byte[NONCE_BYTES];
        random.nextBytes(nonce);
        try {
            Cipher cipher = cipher(Cipher.ENCRYPT_MODE, userId, connectionId, nonce);
            return new Encrypted(1, nonce, cipher.doFinal(plaintext.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("Unable to encrypt AI credential", ex);
        }
    }

    public String decrypt(UUID userId, UUID connectionId, Encrypted encrypted) {
        if (encrypted.version() != 1 || encrypted.nonce().length != NONCE_BYTES) {
            throw new IllegalArgumentException("Unsupported AI credential format");
        }
        try {
            Cipher cipher = cipher(Cipher.DECRYPT_MODE, userId, connectionId, encrypted.nonce());
            return new String(cipher.doFinal(encrypted.ciphertext()), StandardCharsets.UTF_8);
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("Unable to decrypt AI credential", ex);
        }
    }

    private Cipher cipher(int mode, UUID userId, UUID connectionId, byte[] nonce) throws GeneralSecurityException {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(mode, key, new GCMParameterSpec(128, nonce));
        cipher.updateAAD((userId.toString() + ":" + connectionId).getBytes(StandardCharsets.US_ASCII));
        return cipher;
    }

    public record Encrypted(int version, byte[] nonce, byte[] ciphertext) {
        public Encrypted {
            nonce = nonce.clone();
            ciphertext = ciphertext.clone();
        }

        @Override
        public byte[] nonce() {
            return nonce.clone();
        }

        @Override
        public byte[] ciphertext() {
            return ciphertext.clone();
        }
    }
}
