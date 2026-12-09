package io.github.dayz316.ji.identity.internal.service;

import io.github.dayz316.ji.identity.internal.config.AvatarStorageProperties;
import io.github.dayz316.ji.shared.api.ApiProblem;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

class R2AvatarStorageClientTests {
    private static final Clock FIXED_CLOCK = Clock.fixed(Instant.parse("2026-12-09T02:00:00Z"), ZoneOffset.UTC);

    private static AvatarStorageProperties properties() {
        return new AvatarStorageProperties(
            true,
            "https://acct.r2.cloudflarestorage.com",
            "ji-avatars",
            "test-access-key",
            "test-secret-key",
            "https://cdn.ji.example",
            "avatars",
            "auto",
            Duration.ofSeconds(5),
            Duration.ofSeconds(15)
        );
    }

    @Test
    void putsObjectWithSigV4AndImmutableCacheControl() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        var client = new R2AvatarStorageClient(builder.build(), properties(), FIXED_CLOCK);

        UUID userId = UUID.fromString("11111111-1111-1111-1111-111111111111");
        UUID fileId = UUID.fromString("22222222-2222-2222-2222-222222222222");
        String key = client.objectKey(userId, fileId);
        assertEquals("avatars/" + userId + "/" + fileId + ".jpg", key);
        assertEquals("https://cdn.ji.example/avatars/" + userId + "/" + fileId + ".jpg", client.publicUrl(key));

        server.expect(requestTo("https://acct.r2.cloudflarestorage.com/ji-avatars/" + key))
            .andExpect(method(HttpMethod.PUT))
            .andExpect(header(HttpHeaders.CACHE_CONTROL, "public, max-age=31536000, immutable"))
            .andExpect(header(HttpHeaders.CONTENT_TYPE, "image/jpeg"))
            .andExpect(header("x-amz-date", "20261209T020000Z"))
            .andExpect(headerDoesNotExist("Host"))
            .andRespond(withSuccess());

        client.putObject(key, new byte[] {1, 2, 3}, "image/jpeg");
        server.verify();
    }

    @Test
    void mapsPutFailuresTo502AndTreats404DeleteAsSuccess() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        var client = new R2AvatarStorageClient(builder.build(), properties(), FIXED_CLOCK);

        server.expect(requestTo("https://acct.r2.cloudflarestorage.com/ji-avatars/avatars/u/f.jpg"))
            .andExpect(method(HttpMethod.PUT))
            .andRespond(withStatus(HttpStatus.INTERNAL_SERVER_ERROR));

        var failure = assertThrows(ApiProblem.class,
            () -> client.putObject("avatars/u/f.jpg", new byte[] {1, 2}, "image/jpeg"));
        assertEquals(502, failure.status);
        assertEquals("AVATAR_UPLOAD_FAILED", failure.code);
        server.verify();

        RestClient.Builder deleteBuilder = RestClient.builder();
        MockRestServiceServer deleteServer = MockRestServiceServer.bindTo(deleteBuilder).build();
        var deleteClient = new R2AvatarStorageClient(deleteBuilder.build(), properties(), FIXED_CLOCK);

        deleteServer.expect(requestTo("https://acct.r2.cloudflarestorage.com/ji-avatars/avatars/u/f.jpg"))
            .andExpect(method(HttpMethod.DELETE))
            .andRespond(withStatus(HttpStatus.NOT_FOUND));

        assertDoesNotThrow(() -> deleteClient.deleteObject("avatars/u/f.jpg"));
        deleteServer.verify();
    }

    @Test
    void extractsOnlyManagedKeysOwnedByTheSameUser() {
        var client = new R2AvatarStorageClient(RestClient.builder().build(), properties(), FIXED_CLOCK);
        UUID owner = UUID.randomUUID();
        UUID other = UUID.randomUUID();

        assertEquals("avatars/" + owner + "/abc.jpg",
            client.extractManagedKey(owner, "https://cdn.ji.example/avatars/" + owner + "/abc.jpg").orElse(null));
        assertTrue(client.extractManagedKey(owner, "https://cdn.ji.example/avatars/" + other + "/abc.jpg").isEmpty());
        assertTrue(client.extractManagedKey(owner, "https://avatars.githubusercontent.com/u/123").isEmpty());
        assertTrue(client.extractManagedKey(owner, "https://cdn.ji.example/avatars/" + owner + "/../x.jpg").isEmpty());
        assertTrue(client.extractManagedKey(owner, "https://cdn.ji.example/avatars/" + owner + "/sub/x.jpg").isEmpty());
    }
}
