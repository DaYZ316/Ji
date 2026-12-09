package io.github.dayz316.ji.identity.internal.service;

import io.github.dayz316.ji.identity.internal.config.AvatarStorageProperties;
import io.github.dayz316.ji.shared.api.ApiProblem;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.net.URI;
import java.time.Clock;
import java.util.Optional;
import java.util.UUID;

/**
 * S3-compatible object client for Cloudflare R2 avatar uploads and cleanup.
 */
@Service
public class R2AvatarStorageClient {
    private static final Logger LOG = LoggerFactory.getLogger(R2AvatarStorageClient.class);
    private static final String IMMUTABLE_CACHE_CONTROL = "public, max-age=31536000, immutable";
    private static final byte[] EMPTY_PAYLOAD = new byte[0];

    private final RestClient restClient;
    private final AvatarStorageProperties properties;
    private final Clock clock;

    public R2AvatarStorageClient(@Qualifier("avatarStorageRestClient") RestClient restClient,
                                 AvatarStorageProperties properties, Clock clock) {
        this.restClient = restClient;
        this.properties = properties;
        this.clock = clock;
    }

    public boolean isEnabled() {
        return properties.enabled();
    }

    public String objectKey(UUID userId, UUID fileId) {
        return properties.keyPrefix() + "/" + userId + "/" + fileId + ".jpg";
    }

    public String publicUrl(String key) {
        return properties.publicBaseUrl() + "/" + key;
    }

    public Optional<String> extractManagedKey(UUID userId, @Nullable String avatarUrl) {
        if (!properties.enabled() || avatarUrl == null || avatarUrl.isBlank()) {
            return Optional.empty();
        }
        String userPrefix = properties.keyPrefix() + "/" + userId + "/";
        String expectedBase = properties.publicBaseUrl() + "/" + userPrefix;
        if (!avatarUrl.startsWith(expectedBase)) {
            return Optional.empty();
        }
        String fileName = avatarUrl.substring(expectedBase.length());
        if (!fileName.matches("[a-zA-Z0-9._-]{1,128}") || fileName.contains("..")) {
            return Optional.empty();
        }
        return Optional.of(userPrefix + fileName);
    }

    public void putObject(String key, byte[] content, String contentType) {
        URI target = objectUri(key);
        var signed = S3SigV4Signer.sign("PUT", target, properties.region(),
            properties.accessKeyId(), properties.secretAccessKey(), clock.instant(),
            content, contentType, IMMUTABLE_CACHE_CONTROL);
        try {
            var response = restClient.put()
                .uri(target)
                .contentType(MediaType.parseMediaType(contentType))
                .header(HttpHeaders.CACHE_CONTROL, IMMUTABLE_CACHE_CONTROL)
                .header("x-amz-date", signed.amzDate())
                .header("x-amz-content-sha256", signed.contentSha256())
                .header(HttpHeaders.AUTHORIZATION, signed.authorization())
                .body(content)
                .retrieve()
                .toBodilessEntity();
            if (!response.getStatusCode().is2xxSuccessful()) {
                LOG.warn("Avatar storage PUT returned status {}", response.getStatusCode().value());
                throw new ApiProblem(502, "AVATAR_UPLOAD_FAILED", "problem.avatarUploadFailed");
            }
        } catch (RestClientException ex) {
            LOG.warn("Avatar storage PUT failed: {}", ex.getClass().getSimpleName());
            throw new ApiProblem(502, "AVATAR_UPLOAD_FAILED", "problem.avatarUploadFailed");
        }
    }

    public void deleteObject(String key) {
        URI target = objectUri(key);
        var signed = S3SigV4Signer.sign("DELETE", target, properties.region(),
            properties.accessKeyId(), properties.secretAccessKey(), clock.instant(),
            EMPTY_PAYLOAD, null, null);
        try {
            restClient.delete()
                .uri(target)
                .header("x-amz-date", signed.amzDate())
                .header("x-amz-content-sha256", signed.contentSha256())
                .header(HttpHeaders.AUTHORIZATION, signed.authorization())
                .exchange((request, response) -> {
                    int status = response.getStatusCode().value();
                    if (status != 404 && !response.getStatusCode().is2xxSuccessful()) {
                        LOG.warn("Avatar storage DELETE returned status {}", status);
                    }
                    return null;
                });
        } catch (RestClientException ex) {
            LOG.warn("Avatar storage DELETE failed: {}", ex.getClass().getSimpleName());
        }
    }

    private URI objectUri(String key) {
        return URI.create(properties.endpoint() + "/" + properties.bucket() + "/" + key);
    }
}
