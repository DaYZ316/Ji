package io.github.dayz316.ji.identity.internal.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import java.net.URI;
import java.time.Duration;

/**
 * S3-compatible object storage settings (e.g., Cloudflare R2) for user avatars.
 */
@ConfigurationProperties("app.identity.avatar-storage")
@Validated
public record AvatarStorageProperties(
    boolean enabled,
    String endpoint,
    String bucket,
    String accessKeyId,
    String secretAccessKey,
    String publicBaseUrl,
    String keyPrefix,
    String region,
    Duration connectTimeout,
    Duration readTimeout
) {
    private static final Duration MIN_TIMEOUT = Duration.ofSeconds(1);
    private static final Duration MAX_TIMEOUT = Duration.ofSeconds(60);

    public AvatarStorageProperties {
        endpoint = stripTrailingSlashes(endpoint);
        bucket = bucket == null ? "" : bucket.strip();
        accessKeyId = accessKeyId == null ? "" : accessKeyId.strip();
        secretAccessKey = secretAccessKey == null ? "" : secretAccessKey.strip();
        publicBaseUrl = stripTrailingSlashes(publicBaseUrl);
        keyPrefix = normalizePrefix(keyPrefix);
        region = region == null || region.isBlank() ? "auto" : region.strip();
        connectTimeout = connectTimeout == null ? Duration.ofSeconds(5) : connectTimeout;
        readTimeout = readTimeout == null ? Duration.ofSeconds(15) : readTimeout;
    }

    public static AvatarStorageProperties disabled() {
        return new AvatarStorageProperties(false, "", "", "", "", "", "avatars", "auto",
            Duration.ofSeconds(5), Duration.ofSeconds(15));
    }

    public void validate(boolean prod) {
        if (connectTimeout.compareTo(MIN_TIMEOUT) < 0 || connectTimeout.compareTo(MAX_TIMEOUT) > 0) {
            throw new IllegalStateException("AVATAR_STORAGE_CONNECT_TIMEOUT must be between 1s and 60s");
        }
        if (readTimeout.compareTo(MIN_TIMEOUT) < 0 || readTimeout.compareTo(MAX_TIMEOUT) > 0) {
            throw new IllegalStateException("AVATAR_STORAGE_READ_TIMEOUT must be between 1s and 60s");
        }
        if (!enabled) {
            return;
        }
        validateUri(endpoint, "AVATAR_R2_ENDPOINT", prod, true);
        if (!bucket.matches("[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]")) {
            throw new IllegalStateException("AVATAR_R2_BUCKET must be a valid bucket name");
        }
        if (accessKeyId.isBlank()) {
            throw new IllegalStateException("AVATAR_R2_ACCESS_KEY_ID is required when avatar storage is enabled");
        }
        if (secretAccessKey.isBlank()) {
            throw new IllegalStateException("AVATAR_R2_SECRET_ACCESS_KEY is required when avatar storage is enabled");
        }
        validateUri(publicBaseUrl, "AVATAR_PUBLIC_BASE_URL", prod, false);
        if (!keyPrefix.matches("[a-zA-Z0-9_-]+(/[a-zA-Z0-9_-]+)*")) {
            throw new IllegalStateException("AVATAR_KEY_PREFIX must contain only safe path segments");
        }
        if (!region.matches("[a-z0-9-]+")) {
            throw new IllegalStateException("AVATAR_R2_REGION must match [a-z0-9-]+");
        }
    }

    @Override
    public String toString() {
        return "AvatarStorageProperties[enabled=" + enabled + ", endpoint=" + endpoint + ", bucket=" + bucket
            + ", accessKeyId=<redacted>, secretAccessKey=<redacted>, publicBaseUrl=" + publicBaseUrl
            + ", keyPrefix=" + keyPrefix + ", region=" + region
            + ", connectTimeout=" + connectTimeout + ", readTimeout=" + readTimeout + "]";
    }

    private static void validateUri(String raw, String envName, boolean prod, boolean endpointRule) {
        if (raw.isBlank()) {
            throw new IllegalStateException(envName + " is required when avatar storage is enabled");
        }
        URI uri;
        try {
            uri = URI.create(raw);
        } catch (IllegalArgumentException ex) {
            throw new IllegalStateException(envName + " must be a valid URI");
        }
        String scheme = uri.getScheme();
        String host = uri.getHost();
        if (host == null || host.isBlank() || uri.getRawQuery() != null || uri.getRawFragment() != null) {
            throw new IllegalStateException(envName + " must have a valid host without query or fragment");
        }
        boolean isHttps = "https".equalsIgnoreCase(scheme);
        boolean isHttp = "http".equalsIgnoreCase(scheme);
        if (prod && !isHttps) {
            throw new IllegalStateException(envName + " must use https in prod");
        }
        if (!isHttps && !isHttp) {
            throw new IllegalStateException(envName + " must use http or https");
        }
        if (endpointRule && !prod && isHttp && !"127.0.0.1".equals(host) && !"localhost".equalsIgnoreCase(host)) {
            throw new IllegalStateException(envName + " may use http only for localhost or 127.0.0.1 in non-prod");
        }
    }

    private static String stripTrailingSlashes(String value) {
        if (value == null) {
            return "";
        }
        String stripped = value.strip();
        int end = stripped.length();
        while (end > 0 && stripped.charAt(end - 1) == '/') {
            end--;
        }
        return stripped.substring(0, end);
    }

    private static String normalizePrefix(String value) {
        if (value == null || value.isBlank()) {
            return "avatars";
        }
        String stripped = value.strip();
        int start = 0;
        int end = stripped.length();
        while (start < end && stripped.charAt(start) == '/') {
            start++;
        }
        while (end > start && stripped.charAt(end - 1) == '/') {
            end--;
        }
        return start >= end ? "avatars" : stripped.substring(start, end);
    }
}
