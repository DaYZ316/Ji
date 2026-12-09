package io.github.dayz316.ji.identity.internal.service;

import org.jspecify.annotations.Nullable;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.Map;
import java.util.TreeMap;

/**
 * Minimal AWS Signature Version 4 signer for S3-compatible object operations (PUT / DELETE).
 */
final class S3SigV4Signer {
    private static final String ALGORITHM = "AWS4-HMAC-SHA256";
    private static final String SERVICE = "s3";
    private static final String TERMINATOR = "aws4_request";
    private static final DateTimeFormatter AMZ_DATE_FORMAT =
        DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss'Z'").withZone(ZoneOffset.UTC);
    private static final DateTimeFormatter DATE_STAMP_FORMAT =
        DateTimeFormatter.ofPattern("yyyyMMdd").withZone(ZoneOffset.UTC);
    private static final char[] HEX = "0123456789abcdef".toCharArray();

    private S3SigV4Signer() {
    }

    static SignedHeaders sign(String method, URI uri, String region, String accessKeyId, String secretAccessKey,
                              Instant timestamp, byte[] payload, @Nullable String contentType,
                              @Nullable String cacheControl) {
        String amzDate = AMZ_DATE_FORMAT.format(timestamp);
        String dateStamp = DATE_STAMP_FORMAT.format(timestamp);
        String payloadHash = sha256Hex(payload);
        String host = canonicalHost(uri);

        var canonicalHeaders = new TreeMap<String, String>();
        if (cacheControl != null && !cacheControl.isBlank()) {
            canonicalHeaders.put("cache-control", cacheControl.strip());
        }
        if (contentType != null && !contentType.isBlank()) {
            canonicalHeaders.put("content-type", contentType.strip());
        }
        canonicalHeaders.put("host", host);
        canonicalHeaders.put("x-amz-content-sha256", payloadHash);
        canonicalHeaders.put("x-amz-date", amzDate);

        var headerLines = new StringBuilder();
        var signedNames = new StringBuilder();
        for (Map.Entry<String, String> entry : canonicalHeaders.entrySet()) {
            headerLines.append(entry.getKey()).append(':').append(entry.getValue()).append('\n');
            if (!signedNames.isEmpty()) {
                signedNames.append(';');
            }
            signedNames.append(entry.getKey());
        }
        String signedHeaders = signedNames.toString();
        String canonicalUri = encodePath(uri.getRawPath());
        String canonicalRequest = method + "\n"
            + canonicalUri + "\n"
            + "\n"
            + headerLines + "\n"
            + signedHeaders + "\n"
            + payloadHash;

        String credentialScope = dateStamp + "/" + region + "/" + SERVICE + "/" + TERMINATOR;
        String stringToSign = ALGORITHM + "\n"
            + amzDate + "\n"
            + credentialScope + "\n"
            + sha256Hex(canonicalRequest.getBytes(StandardCharsets.UTF_8));

        byte[] signingKey = deriveSigningKey(secretAccessKey, dateStamp, region);
        String signature = hex(hmacSha256(signingKey, stringToSign.getBytes(StandardCharsets.UTF_8)));
        String authorization = ALGORITHM
            + " Credential=" + accessKeyId + "/" + credentialScope
            + ", SignedHeaders=" + signedHeaders
            + ", Signature=" + signature;
        return new SignedHeaders(amzDate, payloadHash, authorization);
    }

    static String sha256Hex(byte[] data) {
        try {
            return hex(MessageDigest.getInstance("SHA-256").digest(data));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }

    private static byte[] deriveSigningKey(String secretAccessKey, String dateStamp, String region) {
        byte[] kSecret = ("AWS4" + secretAccessKey).getBytes(StandardCharsets.UTF_8);
        byte[] kDate = hmacSha256(kSecret, dateStamp.getBytes(StandardCharsets.UTF_8));
        byte[] kRegion = hmacSha256(kDate, region.getBytes(StandardCharsets.UTF_8));
        byte[] kService = hmacSha256(kRegion, SERVICE.getBytes(StandardCharsets.UTF_8));
        return hmacSha256(kService, TERMINATOR.getBytes(StandardCharsets.UTF_8));
    }

    private static byte[] hmacSha256(byte[] key, byte[] data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key, "HmacSHA256"));
            return mac.doFinal(data);
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("HmacSHA256 unavailable", ex);
        }
    }

    private static String canonicalHost(URI uri) {
        String host = uri.getHost();
        int port = uri.getPort();
        if (port == -1
            || ("http".equalsIgnoreCase(uri.getScheme()) && port == 80)
            || ("https".equalsIgnoreCase(uri.getScheme()) && port == 443)) {
            return host;
        }
        return host + ":" + port;
    }

    private static String encodePath(@Nullable String rawPath) {
        if (rawPath == null || rawPath.isEmpty()) {
            return "/";
        }
        var out = new StringBuilder(rawPath.length());
        byte[] bytes = rawPath.getBytes(StandardCharsets.UTF_8);
        for (byte raw : bytes) {
            int b = raw & 0xFF;
            if ((b >= 'A' && b <= 'Z')
                || (b >= 'a' && b <= 'z')
                || (b >= '0' && b <= '9')
                || b == '-' || b == '_' || b == '.' || b == '~' || b == '/') {
                out.append((char) b);
            } else {
                out.append('%').append(Character.toUpperCase(HEX[b >>> 4])).append(Character.toUpperCase(HEX[b & 0x0F]));
            }
        }
        return out.toString();
    }

    private static String hex(byte[] bytes) {
        char[] out = new char[bytes.length * 2];
        for (int i = 0; i < bytes.length; i++) {
            int value = bytes[i] & 0xFF;
            out[i * 2] = HEX[value >>> 4];
            out[i * 2 + 1] = HEX[value & 0x0F];
        }
        return new String(out);
    }

    record SignedHeaders(String amzDate, String contentSha256, String authorization) {
    }
}
