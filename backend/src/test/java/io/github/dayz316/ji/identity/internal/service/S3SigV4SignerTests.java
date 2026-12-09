package io.github.dayz316.ji.identity.internal.service;

import org.junit.jupiter.api.Test;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Instant;

import static org.junit.jupiter.api.Assertions.*;

class S3SigV4SignerTests {
    @Test
    void producesStandardAws4HmacSha256SignatureHeaders() {
        byte[] payload = "avatar-bytes".getBytes(StandardCharsets.UTF_8);
        var signed = S3SigV4Signer.sign(
            "PUT",
            URI.create("https://acct.r2.cloudflarestorage.com/ji-avatars/avatars/u1/file.jpg"),
            "auto",
            "AKIAIOSFODNN7EXAMPLE",
            "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
            Instant.parse("2026-12-09T02:00:00Z"),
            payload,
            "image/jpeg",
            "public, max-age=31536000, immutable"
        );

        assertEquals("20261209T020000Z", signed.amzDate());
        assertEquals(S3SigV4Signer.sha256Hex(payload), signed.contentSha256());
        assertTrue(signed.authorization().startsWith(
            "AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20261209/auto/s3/aws4_request, "
                + "SignedHeaders=cache-control;content-type;host;x-amz-content-sha256;x-amz-date, Signature="));
        String signature = signed.authorization().substring(signed.authorization().lastIndexOf('=') + 1);
        assertEquals(64, signature.length());
        assertTrue(signature.matches("[0-9a-f]{64}"));
    }

    @Test
    void omitsContentTypeAndCacheControlOnEmptyDelete() {
        var signed = S3SigV4Signer.sign(
            "DELETE",
            URI.create("http://127.0.0.1:9000/ji-avatars/avatars/u1/file.jpg"),
            "auto",
            "test-key",
            "test-secret",
            Instant.parse("2026-12-09T02:00:00Z"),
            new byte[0],
            null,
            null
        );

        assertEquals("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", signed.contentSha256());
        assertTrue(signed.authorization().contains("SignedHeaders=host;x-amz-content-sha256;x-amz-date,"));
    }
}
