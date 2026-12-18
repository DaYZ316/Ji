package io.github.dayz316.ji.ai.internal.service;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper;
import io.github.dayz316.ji.ai.internal.config.AiProperties;
import io.github.dayz316.ji.ai.internal.entity.AiOfficialChannel;
import io.github.dayz316.ji.ai.internal.entity.AiOfficialSelection;
import io.github.dayz316.ji.ai.internal.mapper.AiOfficialChannelMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiOfficialSelectionMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.net.URI;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

import static io.github.dayz316.ji.ai.internal.service.AiModels.*;
import static io.github.dayz316.ji.ai.internal.service.AiService.problem;

/** Global channels never share personal connection IDs or credential ownership. */
@Service
public class AiOfficialChannels {
    private static final UUID CREDENTIAL_SCOPE = UUID.fromString("5f790c11-a77c-4d54-86ba-8c4411b7ce52");
    private static final Duration BUILTIN_CACHE_TTL = Duration.ofSeconds(30);
    private final AiOfficialChannelMapper channels;
    private final AiOfficialSelectionMapper selections;
    private final AiProperties properties;
    private final AiAddressPolicy addresses;
    private final Clock clock;
    private final AiUpstream upstream;
    private final TransactionTemplate tx;
    private volatile BuiltinCache builtinCache;

    public AiOfficialChannels(AiOfficialChannelMapper channels, AiOfficialSelectionMapper selections,
                              AiProperties properties, AiAddressPolicy addresses, Clock clock,
                              PlatformTransactionManager manager, AiUpstream upstream) {
        this.channels = channels;
        this.selections = selections;
        this.properties = properties;
        this.addresses = addresses;
        this.clock = clock;
        this.upstream = upstream;
        this.tx = new TransactionTemplate(manager);
    }

    public OfficialSettings settings() {
        return tx.execute(status -> {
            var selection = lock();
            return new OfficialSettings(selection.configured, selection.channelId, builtin(selection),
                channels.selectList(new QueryWrapper<AiOfficialChannel>().orderByAsc("created_at", "id"))
                    .stream().map(this::view).toList(), presets());
        });
    }

    public Icon icon(UUID id) {
        return new Icon(upstream.fetchIcon(channel(id).baseUrl));
    }

    public Icon previewIcon(String baseUrl) {
        return new Icon(upstream.fetchIcon(endpoint(baseUrl).toString()));
    }

    static List<Preset> presets() {
        return AiPresets.all().stream()
            .map(p -> new Preset(p.id(), p.provider(), p.name(), p.baseUrl(), p.protocol(), p.catalogUrl())).toList();
    }

    public Builtin builtin() {
        boolean bypass = TransactionSynchronizationManager.isActualTransactionActive()
            && !TransactionSynchronizationManager.isCurrentTransactionReadOnly();
        Instant now = clock.instant();
        var cached = builtinCache;
        if (!bypass && cached != null && now.isBefore(cached.expiresAt())) {
            return cached.value();
        }
        var loaded = builtin(selections.selectById(1));
        if (!bypass) {
            builtinCache = new BuiltinCache(loaded, now.plus(BUILTIN_CACHE_TTL));
        }
        return loaded;
    }

    private Builtin builtin(AiOfficialSelection selection) {
        if (!selection.configured) {
            var legacy = properties.builtin();
            return new Builtin(legacy.enabled(), legacy.name(), legacy.model(),
                legacy.enabled() && legacy.visionSupported());
        }
        var channel = selection.channelId == null ? null : channels.selectById(selection.channelId);
        return new Builtin(channel != null, "小迹官方 AI", channel == null ? "" : channel.model,
            channel != null && Boolean.TRUE.equals(channel.visionSupported));
    }

    public Connection save(UUID id, Input input) {
        String base = endpoint(AiPresets.apiBaseUrl(input.baseUrl())).toString().replaceAll("/+$", "");
        String catalog = catalog(base, input.modelCatalogUrl());
        String key = validatedKey(input.apiKey());
        String name = input.name().strip();
        String model = AiPresets.model(base, input.model());
        if (name.isEmpty() || model.isEmpty()) {
            throw problem(400, "AI_INVALID");
        }
        Protocol protocol = input.protocol() == null ? Protocol.CHAT_COMPLETIONS : input.protocol();
        String provider = AiPresets.provider(input.provider());
        var existing = id == null ? null : channel(id);
        boolean preAddressChanged = id == null || !base.equals(existing.baseUrl);
        if (preAddressChanged && key.isEmpty()) {
            throw problem(400, "AI_KEY_REQUIRED");
        }
        boolean configChanged = id == null || preAddressChanged || !model.equals(existing.model)
            || !key.isEmpty() || !Objects.equals(existing.protocol, protocol.code());
        boolean needsVisionProbe = configChanged || existing.visionCheckedAt == null;
        boolean probedVision = false;
        Instant probedAt = null;
        if (needsVisionProbe) {
            String probeKey = !key.isEmpty() ? key : decrypt(existing);
            probedVision = probeVisionSafely(base, probeKey, model, protocol);
            probedAt = clock.instant();
        }
        final boolean visionResult = probedVision;
        final Instant visionCheckedAt = probedAt;
        var saved = tx.execute(status -> {
            lock();
            var row = id == null ? new AiOfficialChannel() : channel(id);
            boolean addressChanged = id == null || !base.equals(row.baseUrl);
            if (addressChanged && key.isEmpty()) {
                throw problem(400, "AI_KEY_REQUIRED");
            }
            boolean changed = addressChanged || !model.equals(row.model) || !key.isEmpty()
                || !Objects.equals(row.protocol, protocol.code()) || !Objects.equals(row.modelCatalogUrl, catalog);
            if (id == null) {
                row.id = UUID.randomUUID();
                row.createdAt = clock.instant();
            }
            row.name = name;
            row.baseUrl = base;
            row.model = model;
            row.provider = provider;
            row.protocol = protocol.code();
            row.modelCatalogUrl = catalog;
            row.updatedAt = clock.instant();
            if (!key.isEmpty()) {
                var encrypted = cipher().encrypt(CREDENTIAL_SCOPE, row.id, key);
                row.keyVersion = encrypted.version();
                row.keyNonce = encrypted.nonce();
                row.keyCiphertext = encrypted.ciphertext();
            }
            if (changed) {
                row.checkedAt = null;
                row.checkDurationMs = null;
            }
            if (needsVisionProbe) {
                row.visionSupported = visionResult;
                row.visionCheckedAt = visionCheckedAt;
            }
            if (id == null) {
                channels.insert(row);
            } else {
                channels.update(row, new UpdateWrapper<AiOfficialChannel>().eq("id", id));
            }
            return view(row);
        });
        builtinCache = null;
        return saved;
    }

    private boolean probeVisionSafely(String baseUrl, String key, String model, Protocol protocol) {
        long deadline = System.nanoTime() + 15_000_000_000L;
        try {
            upstream.validate(baseUrl, deadline);
            return upstream.probeVision(baseUrl, key, model, protocol, deadline, null);
        } catch (RuntimeException ex) {
            return false;
        }
    }

    public void select(UUID id) {
        tx.executeWithoutResult(status -> {
            lock();
            if (id != null) {
                resolve(id);
            }
            var update = new UpdateWrapper<AiOfficialSelection>().eq("id", 1)
                .set("configured", true).set("channel_id", id);
            selections.update(null, update);
        });
        builtinCache = null;
    }

    public void delete(UUID id) {
        tx.executeWithoutResult(status -> {
            var selection = lock();
            channel(id);
            if (id.equals(selection.channelId)) {
                throw problem(409, "AI_OFFICIAL_CHANNEL_ACTIVE");
            }
            channels.deleteById(id);
        });
        builtinCache = null;
    }

    /** A null result means the installation has not yet migrated its environment provider. */
    public AiConnections.Resolved resolveActive() {
        return tx.execute(status -> {
            var selection = lock();
            if (!selection.configured) {
                return null;
            }
            if (selection.channelId == null) {
                throw problem(503, "AI_NOT_CONFIGURED");
            }
            return resolve(selection.channelId);
        });
    }

    public AiConnections.Resolved resolve(UUID id) {
        var row = channel(id);
        return new AiConnections.Resolved(row.baseUrl, decrypt(row), row.model, Protocol.from(row.protocol),
            row.modelCatalogUrl == null ? AiPresets.catalogUrl(row.baseUrl) : row.modelCatalogUrl,
            row.modelCatalogUrl != null, null, Boolean.TRUE.equals(row.visionSupported));
    }

    AiQuotaService.QueryConnection quotaConnection(UUID id) {
        var row = channel(id);
        String snapshot = row.updatedAt + "|" + row.baseUrl + "|" + row.model + "|"
            + java.util.Base64.getEncoder().encodeToString(row.keyNonce);
        return new AiQuotaService.QueryConnection(CREDENTIAL_SCOPE, row.id, row.baseUrl, snapshot,
            () -> decrypt(row), true);
    }

    public String keyForPreview(UUID id, URI base) {
        var row = channel(id);
        if (!sameOrigin(endpoint(row.baseUrl), base)) {
            throw problem(400, "AI_KEY_REQUIRED");
        }
        return decrypt(row);
    }

    public void recordCheck(UUID id, AiConnections.Resolved resolved, Check result) {
        tx.executeWithoutResult(status -> {
            lock();
            var row = channels.selectById(id);
            if (row != null && resolve(id).equals(resolved)) {
                channels.update(null, new UpdateWrapper<AiOfficialChannel>().eq("id", id)
                    .set("checked_at", result.checkedAt())
                    .set("check_duration_ms", result.durationMs())
                    .set("vision_supported", result.visionSupported())
                    .set("vision_checked_at", result.checkedAt()));
            }
        });
        builtinCache = null;
    }

    private AiOfficialSelection lock() {
        return selections.selectOne(new QueryWrapper<AiOfficialSelection>().eq("id", 1).last("FOR UPDATE"));
    }

    private AiOfficialChannel channel(UUID id) {
        var row = id == null ? null : channels.selectById(id);
        if (row == null) {
            throw problem(404, "AI_CONNECTION_NOT_FOUND");
        }
        return row;
    }

    private Connection view(AiOfficialChannel row) {
        return new Connection(row.id, row.name, row.baseUrl, row.model, true, row.checkedAt,
            row.checkedAt == null ? null : row.model, row.checkDurationMs, null, row.provider,
            Protocol.from(row.protocol), row.modelCatalogUrl,
            Boolean.TRUE.equals(row.visionSupported), row.visionCheckedAt);
    }

    private CredentialCipher cipher() {
        try {
            return new CredentialCipher(properties.security().encryptionKey());
        } catch (IllegalStateException e) {
            throw problem(503, "AI_KEY_UNAVAILABLE");
        }
    }

    private String decrypt(AiOfficialChannel row) {
        try {
            return cipher().decrypt(CREDENTIAL_SCOPE, row.id,
                new CredentialCipher.Encrypted(row.keyVersion, row.keyNonce, row.keyCiphertext));
        } catch (IllegalStateException e) {
            throw problem(503, "AI_KEY_UNAVAILABLE");
        }
    }

    private URI endpoint(String value) {
        try {
            return addresses.parse(value);
        } catch (IllegalArgumentException e) {
            throw problem(400, "AI_ENDPOINT_INVALID");
        }
    }

    private String catalog(String base, String override) {
        if (override == null || override.isBlank()) {
            return null;
        }
        var uri = endpoint(override.strip());
        if (!sameOrigin(endpoint(base), uri)) {
            throw problem(400, "AI_ENDPOINT_INVALID");
        }
        String value = uri.toString().replaceAll("/+$", "");
        return value.equals(base + "/models") ? null : value;
    }

    private static boolean sameOrigin(URI left, URI right) {
        return left.getScheme().equalsIgnoreCase(right.getScheme())
            && left.getHost().equalsIgnoreCase(right.getHost()) && port(left) == port(right);
    }

    private static int port(URI uri) {
        return uri.getPort() != -1 ? uri.getPort() : "https".equalsIgnoreCase(uri.getScheme()) ? 443 : 80;
    }

    private static String validatedKey(String input) {
        String key = input == null ? "" : input.strip();
        if (key.chars().anyMatch(ch -> ch < 33 || ch > 126)) {
            throw problem(400, "AI_INVALID");
        }
        return key;
    }

    private record BuiltinCache(Builtin value, Instant expiresAt) {
    }
}
