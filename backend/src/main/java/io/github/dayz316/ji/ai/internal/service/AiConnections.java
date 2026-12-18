package io.github.dayz316.ji.ai.internal.service;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper;
import io.github.dayz316.ji.ai.internal.config.AiProperties;
import io.github.dayz316.ji.ai.internal.entity.AiConnection;
import io.github.dayz316.ji.ai.internal.entity.AiConnectionUsage;
import io.github.dayz316.ji.ai.internal.entity.AiSelection;
import io.github.dayz316.ji.ai.internal.mapper.AiConnectionMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiConnectionUsageMapper;
import io.github.dayz316.ji.ai.internal.mapper.AiSelectionMapper;
import io.github.dayz316.ji.ai.internal.service.AiModels.*;
import io.github.dayz316.ji.identity.api.UserDirectory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.net.URI;
import java.time.Clock;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

import static io.github.dayz316.ji.ai.internal.service.AiService.problem;

/**
 * Connection CRUD, credential decryption and provider selection.
 */
@Service
public class AiConnections {
    private final AiConnectionMapper connections;
    private final AiSelectionMapper selections;
    private final AiConnectionUsageMapper connectionUsage;
    private final UserDirectory users;
    private final AiProperties properties;
    private final AiAddressPolicy addresses;
    private final Clock clock;
    private final TransactionTemplate tx;
    private final AiUpstream upstream;
    private final AiOfficialChannels official;
    private final AiAccess access;

    public AiConnections(AiConnectionMapper connections, AiSelectionMapper selections,
                         AiConnectionUsageMapper connectionUsage, UserDirectory users,
                         AiProperties properties, AiAddressPolicy addresses, Clock clock,
                         PlatformTransactionManager manager, AiUpstream upstream, AiOfficialChannels official,
                         AiAccess access) {
        this.connections = connections;
        this.selections = selections;
        this.connectionUsage = connectionUsage;
        this.users = users;
        this.properties = properties;
        this.addresses = addresses;
        this.clock = clock;
        this.tx = new TransactionTemplate(manager);
        this.upstream = upstream;
        this.official = official;
        this.access = access;
    }

    private static Protocol protocol(AiConnection c) {
        if (c.protocol == null) {
            return Protocol.CHAT_COMPLETIONS;
        }
        try {
            return Protocol.from(c.protocol);
        } catch (IllegalArgumentException e) {
            return Protocol.CHAT_COMPLETIONS;
        }
    }

    private static String normalized(URI uri) {
        return uri.toString().replaceAll("/+$", "");
    }

    private static int port(URI uri) {
        if (uri.getPort() != -1) {
            return uri.getPort();
        }
        return "https".equalsIgnoreCase(uri.getScheme()) ? 443 : 80;
    }

    private static boolean sameOrigin(URI left, URI right) {
        return left.getScheme().equalsIgnoreCase(right.getScheme())
            && left.getHost().equalsIgnoreCase(right.getHost()) && port(left) == port(right);
    }

    private static String key(String apiKey) {
        String text = apiKey == null ? "" : apiKey.strip();
        if (text.chars().anyMatch(ch -> ch < 33 || ch > 126)) {
            throw problem(400, "AI_INVALID");
        }
        return text;
    }

    public Settings settings(UUID user) {
        var s = selections.selectOne(new QueryWrapper<AiSelection>().eq("user_id", user));
        var builtin = official.builtin();
        boolean byokAllowed = access.canByok(user);
        boolean isDirect = !access.admin(user) && access.tier(user) == io.github.dayz316.ji.membership.api.MembershipTier.DIRECT;
        List<Connection> saved = byokAllowed
            ? connections.selectList(new QueryWrapper<AiConnection>().eq("user_id", user)
                .orderByAsc("created_at")).stream().map(this::view).toList()
            : List.of();
        Selection selection;
        if (!byokAllowed) {
            selection = new Selection(Source.BUILTIN, null);
        } else if (s != null) {
            if (s.source == Source.BYOK.code()) {
                boolean validConnection = s.connectionId != null
                    && saved.stream().anyMatch(item -> item.id().equals(s.connectionId));
                if (validConnection) {
                    selection = new Selection(Source.BYOK, s.connectionId);
                } else if (isDirect && !saved.isEmpty()) {
                    selection = new Selection(Source.BYOK, saved.getFirst().id());
                } else {
                    selection = new Selection(Source.BUILTIN, null);
                }
            } else {
                selection = new Selection(Source.BUILTIN, null);
            }
        } else if (isDirect && !saved.isEmpty()) {
            selection = new Selection(Source.BYOK, saved.getFirst().id());
        } else {
            selection = new Selection(Source.BUILTIN, null);
        }
        return new Settings(selection,
            new Builtin(builtin.enabled(), builtin.name(), builtin.model(), builtin.visionSupported()),
            saved,
            AiPresets.all().stream().map(p -> new Preset(p.id(), p.provider(), p.name(), p.baseUrl(), p.protocol(), p.catalogUrl())).toList(),
            null);
    }

    public boolean activeVisionSupported(UUID user) {
        var s = settings(user);
        if (s.selection().source() == Source.BUILTIN) {
            return access.canUseOfficial(user) && s.builtin().enabled() && s.builtin().visionSupported();
        }
        if (s.selection().connectionId() == null) {
            return false;
        }
        return s.connections().stream()
            .filter(c -> c.id().equals(s.selection().connectionId()))
            .findFirst()
            .map(Connection::visionSupported)
            .orElse(false);
    }

    public Target selectedTarget(UUID user) {
        var s = settings(user).selection();
        return new Target(s.source(), s.connectionId());
    }

    public Connection save(UUID user, UUID id, Input input) {
        access.requireByok(user);
        var base = endpoint(AiPresets.apiBaseUrl(input.baseUrl()));
        String url = normalized(base);
        String key = key(input.apiKey());
        Protocol protocol = input.protocol() == null ? Protocol.CHAT_COMPLETIONS : input.protocol();
        String provider = AiPresets.provider(input.provider());
        String requestedCatalog = input.modelCatalogUrl() == null || input.modelCatalogUrl().isBlank()
            ? null : catalogUrl(base, input.modelCatalogUrl());
        String catalog = requestedCatalog != null && requestedCatalog.equals(url + "/models") ? null : requestedCatalog;
        String name = input.name().strip();
        String model = AiPresets.model(url, input.model());
        if (name.isEmpty() || model.isEmpty()) {
            throw problem(400, "AI_INVALID");
        }
        var existing = id == null ? null : owned(user, id);
        boolean preAddressChanged = id == null || !url.equals(existing.baseUrl);
        if (preAddressChanged && key.isEmpty()) {
            throw problem(400, "AI_KEY_REQUIRED");
        }
        boolean configChanged = id == null || preAddressChanged || !model.equals(existing.model)
            || !key.isEmpty() || protocol.code() != protocol(existing).code();
        boolean needsVisionProbe = configChanged || existing.visionCheckedAt == null;
        boolean probedVision = false;
        java.time.Instant probedAt = null;
        if (needsVisionProbe) {
            String probeKey = !key.isEmpty() ? key : decrypt(user, existing);
            String sessionId = AiPresets.isOpenCode(url)
                ? AiService.session(user, new Target(Source.BYOK, id), null)
                : null;
            probedVision = probeVisionSafely(url, probeKey, model, protocol, sessionId);
            probedAt = clock.instant();
        }
        final boolean visionResult = probedVision;
        final java.time.Instant visionCheckedAt = probedAt;
        var saved = tx.execute(status -> {
            users.lockExisting(user);
            var c = id == null ? new AiConnection() : owned(user, id);
            boolean addressChanged = id == null || !url.equals(c.baseUrl);
            boolean protocolChanged = id != null && protocol.code() != protocol(c).code();
            boolean catalogChanged = !Objects.equals(catalog, c.modelCatalogUrl);
            if (addressChanged && key.isEmpty()) {
                throw problem(400, "AI_KEY_REQUIRED");
            }
            var crypt = cipher();
            if (id == null) {
                c.id = UUID.randomUUID();
                c.userId = user;
                c.createdAt = clock.instant();
            }
            boolean changed = addressChanged || !model.equals(c.model) || !key.isEmpty()
                || protocolChanged || catalogChanged;
            c.name = name;
            c.baseUrl = url;
            c.model = model;
            c.updatedAt = clock.instant();
            c.provider = provider;
            c.protocol = protocol.code();
            c.modelCatalogUrl = catalog;
            if (addressChanged) {
                c.iconData = null;
            }
            if (!key.isEmpty()) {
                var encrypted = crypt.encrypt(user, c.id, key);
                c.keyVersion = encrypted.version();
                c.keyNonce = encrypted.nonce();
                c.keyCiphertext = encrypted.ciphertext();
            }
            if (changed) {
                c.checkedAt = null;
                c.checkedModel = null;
                c.checkDurationMs = null;
            }
            if (needsVisionProbe) {
                c.visionSupported = visionResult;
                c.visionCheckedAt = visionCheckedAt;
            }
            if (id == null) {
                connections.insert(c);
                if (!access.admin(user) && access.tier(user) == io.github.dayz316.ji.membership.api.MembershipTier.DIRECT) {
                    var current = selections.selectOne(new QueryWrapper<AiSelection>().eq("user_id", user));
                    if (current == null) {
                        var row = new AiSelection();
                        row.userId = user;
                        row.source = Source.BYOK.code();
                        row.connectionId = c.id;
                        selections.insert(row);
                    } else if (current.source == Source.BUILTIN.code() || current.connectionId == null) {
                        selections.update(null, new UpdateWrapper<AiSelection>().eq("user_id", user)
                            .set("source", Source.BYOK.code()).set("connection_id", c.id));
                    }
                }
            } else {
                connections.update(c, new UpdateWrapper<AiConnection>().eq("user_id", user).eq("id", id));
            }
            return new Saved(c, addressChanged);
        });
        // The icon lookup stays outside the transaction and a failure only leaves the connection without a logo.
        if (saved.refreshIcon()) {
            String icon = upstream.fetchIcon(url);
            if (icon != null) {
                tx.executeWithoutResult(status -> connections.update(null, new UpdateWrapper<AiConnection>()
                    .eq("user_id", user).eq("id", saved.row().id).set("icon_data", icon)));
                saved.row().iconData = icon;
            }
        }
        return view(saved.row());
    }

    private boolean probeVisionSafely(String baseUrl, String key, String model, Protocol protocol, String sessionId) {
        long deadline = System.nanoTime() + 15_000_000_000L;
        try {
            upstream.validate(baseUrl, deadline);
            return upstream.probeVision(baseUrl, key, model, protocol, deadline, sessionId);
        } catch (RuntimeException ex) {
            return false;
        }
    }

    private String decrypt(UUID user, AiConnection c) {
        try {
            return cipher().decrypt(user, c.id,
                new CredentialCipher.Encrypted(c.keyVersion, c.keyNonce, c.keyCiphertext));
        } catch (IllegalStateException e) {
            throw problem(503, "AI_KEY_UNAVAILABLE");
        }
    }

    /**
     * Fills a missing logo for an existing connection; the settings page calls this once per load.
     */
    public Icon refreshIcon(UUID user, UUID id) {
        var c = owned(user, id);
        String icon = upstream.fetchIcon(c.baseUrl);
        if (icon != null) {
            tx.executeWithoutResult(status -> connections.update(null, new UpdateWrapper<AiConnection>()
                .eq("user_id", user).eq("id", id).set("icon_data", icon)));
        }
        return new Icon(icon);
    }

    public void delete(UUID user, UUID id) {
        tx.executeWithoutResult(status -> {
            users.lockExisting(user);
            owned(user, id);
            if (!access.admin(user) && access.tier(user) == io.github.dayz316.ji.membership.api.MembershipTier.DIRECT) {
                var current = selections.selectOne(new QueryWrapper<AiSelection>().eq("user_id", user));
                if (current != null && id.equals(current.connectionId)) {
                    var replacement = connections.selectOne(new QueryWrapper<AiConnection>()
                        .eq("user_id", user).ne("id", id).orderByAsc("created_at").last("LIMIT 1"));
                    if (replacement != null) {
                        selections.update(null, new UpdateWrapper<AiSelection>().eq("user_id", user)
                            .set("source", Source.BYOK.code()).set("connection_id", replacement.id));
                    } else {
                        selections.update(null, new UpdateWrapper<AiSelection>().eq("user_id", user)
                            .set("source", Source.BUILTIN.code()).set("connection_id", null));
                    }
                }
            } else {
                selections.update(null, new UpdateWrapper<AiSelection>().eq("user_id", user).eq("connection_id", id)
                    .set("source", 0).set("connection_id", null));
            }
            connectionUsage.update(null, new UpdateWrapper<AiConnectionUsage>()
                .eq("user_id", user).eq("connection_id", id).set("deleted", true));
            connections.delete(new QueryWrapper<AiConnection>().eq("user_id", user).eq("id", id));
        });
    }

    public void select(UUID user, Selection selection) {
        if (selection.source() == Source.BUILTIN) {
            access.requireOfficial(user);
        } else {
            access.requireByok(user);
        }
        tx.executeWithoutResult(status -> {
            users.lockExisting(user);
            if (selection.source() == Source.BYOK) {
                owned(user, selection.connectionId());
            } else if (selection.connectionId() != null) {
                throw problem(400, "AI_INVALID");
            }
            var row = selections.selectOne(new QueryWrapper<AiSelection>().eq("user_id", user));
            if (row == null) {
                row = new AiSelection();
                row.userId = user;
                row.source = selection.source().code();
                row.connectionId = selection.connectionId();
                selections.insert(row);
            } else {
                selections.update(null, new UpdateWrapper<AiSelection>().eq("user_id", user)
                    .set("source", selection.source().code()).set("connection_id", selection.connectionId()));
            }
        });
    }

    public Resolved resolve(UUID user, Target target) {
        if (target.source() == Source.BUILTIN) {
            access.requireOfficial(user);
            if (target.connectionId() != null) {
                throw problem(400, "AI_INVALID");
            }
            var managed = official.resolveActive();
            if (managed != null) {
                return managed;
            }
            var builtin = properties.builtin();
            if (!builtin.enabled()) {
                throw problem(503, "AI_NOT_CONFIGURED");
            }
            String base = AiPresets.apiBaseUrl(builtin.baseUrl());
            String override = builtin.modelCatalogUrl();
            return new Resolved(base, builtin.apiKey(), builtin.model(), builtin.protocol(),
                catalogUrl(endpoint(base), override), !override.isEmpty(), null, builtin.visionSupported());
        }
        access.requireByok(user);
        if (target.connectionId() == null) {
            throw problem(400, "AI_BYOK_CONNECTION_REQUIRED");
        }
        var c = owned(user, target.connectionId());
        try {
            return new Resolved(AiPresets.apiBaseUrl(c.baseUrl),
                cipher().decrypt(user, c.id, new CredentialCipher.Encrypted(c.keyVersion, c.keyNonce, c.keyCiphertext)),
                c.model, protocol(c), c.modelCatalogUrl == null ? AiPresets.catalogUrl(c.baseUrl) : c.modelCatalogUrl,
                c.modelCatalogUrl != null, c, Boolean.TRUE.equals(c.visionSupported));
        } catch (IllegalStateException e) {
            throw problem(503, "AI_KEY_UNAVAILABLE");
        }
    }

    private CredentialCipher cipher() {
        try {
            return new CredentialCipher(properties.security().encryptionKey());
        } catch (IllegalStateException e) {
            throw problem(503, "AI_KEY_UNAVAILABLE");
        }
    }

    public AiConnection connection(UUID user, UUID id) {
        return owned(user, id);
    }

    /**
     * Editing may reuse only a saved key for the same origin; a temporary key is never stored.
     */
    public String keyForPreview(UUID user, UUID id, URI base) {
        access.requireByok(user);
        var saved = owned(user, id);
        if (!sameOrigin(endpoint(saved.baseUrl), base)) {
            throw problem(400, "AI_KEY_REQUIRED");
        }
        try {
            return cipher().decrypt(user, saved.id,
                new CredentialCipher.Encrypted(saved.keyVersion, saved.keyNonce, saved.keyCiphertext));
        } catch (IllegalStateException e) {
            throw problem(503, "AI_KEY_UNAVAILABLE");
        }
    }

    public void recordCheck(UUID user, AiConnection c, java.time.Instant now, long duration) {
        recordCheck(user, c, now, duration, Boolean.TRUE.equals(c.visionSupported));
    }

    public void recordCheck(UUID user, AiConnection c, java.time.Instant now, long duration, boolean visionSupported) {
        tx.executeWithoutResult(s -> {
            users.lockExisting(user);
            var guard = new UpdateWrapper<AiConnection>().eq("id", c.id).eq("user_id", user)
                .eq("key_nonce", c.keyNonce).eq("base_url", c.baseUrl).eq("model", c.model)
                .eq("protocol", c.protocol == null ? 0 : c.protocol);
            if (c.modelCatalogUrl == null) {
                guard.isNull("model_catalog_url");
            } else {
                guard.eq("model_catalog_url", c.modelCatalogUrl);
            }
            connections.update(null, guard.set("checked_at", now)
                .set("checked_model", c.model)
                .set("check_duration_ms", duration)
                .set("vision_supported", visionSupported)
                .set("vision_checked_at", now));
        });
    }

    private AiConnection owned(UUID user, UUID id) {
        if (id == null) {
            throw problem(400, "AI_INVALID");
        }
        var c = connections.selectOne(new QueryWrapper<AiConnection>().eq("user_id", user).eq("id", id));
        if (c == null) {
            throw problem(404, "AI_CONNECTION_NOT_FOUND");
        }
        return c;
    }

    private Connection view(AiConnection c) {
        return new Connection(c.id, c.name, c.baseUrl, c.model, true, c.checkedAt, c.checkedModel, c.checkDurationMs,
            c.iconData, c.provider == null ? "custom" : c.provider, protocol(c), c.modelCatalogUrl,
            Boolean.TRUE.equals(c.visionSupported), c.visionCheckedAt);
    }

    private URI endpoint(String text) {
        try {
            return addresses.parse(text);
        } catch (IllegalArgumentException e) {
            throw problem(400, "AI_ENDPOINT_INVALID");
        }
    }

    /**
     * The catalog is either the default sibling of the API prefix or an explicitly supplied same-origin URL.
     */
    private String catalogUrl(URI base, String override) {
        if (override == null || override.isBlank()) {
            return AiPresets.catalogUrl(normalized(base));
        }
        var catalog = endpoint(override.strip());
        if (!sameOrigin(base, catalog)) {
            throw problem(400, "AI_ENDPOINT_INVALID");
        }
        return normalized(catalog);
    }

    public record Resolved(String url, String key, String model, Protocol protocol, String catalogUrl,
                           boolean catalogOverride, AiConnection connection, boolean visionSupported) {
        public Resolved(String url, String key, String model, Protocol protocol, String catalogUrl,
                        boolean catalogOverride, AiConnection connection) {
            this(url, key, model, protocol, catalogUrl, catalogOverride, connection, false);
        }

        @Override
        public String toString() {
            return "AI target [redacted]";
        }
    }

    private record Saved(AiConnection row, boolean refreshIcon) {
    }
}
