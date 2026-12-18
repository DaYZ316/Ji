package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.ai.internal.service.AiConnections.Resolved;
import io.github.dayz316.ji.ai.internal.service.AiModels.*;
import io.github.dayz316.ji.ai.internal.service.AiQuotaLedger.UsageTarget;
import io.github.dayz316.ji.shared.api.ApiProblem;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.time.Clock;
import java.util.List;
import java.util.UUID;

/**
 * Generation facade. Connection/credential work lives in {@link AiConnections}, daily quota
 * reservations in {@link AiQuotaLedger}, and supplier plan quotas in {@link AiQuotaService}.
 * Network waits never hold a database transaction.
 */
@Service
public class AiService {
    private final AiConnections connections;
    private final AiQuotaLedger ledger;
    private final AiQuotaService providerQuotas;
    private final AiUpstream upstream;
    private final AiAddressPolicy addresses;
    private final AiOfficialChannels official;
    private final AiAccess access;
    private final Clock clock;

    public AiService(AiConnections connections, AiQuotaLedger ledger, AiQuotaService providerQuotas,
                     AiUpstream upstream, AiAddressPolicy addresses, Clock clock, AiOfficialChannels official,
                     AiAccess access) {
        this.connections = connections;
        this.ledger = ledger;
        this.providerQuotas = providerQuotas;
        this.upstream = upstream;
        this.addresses = addresses;
        this.official = official;
        this.access = access;
        this.clock = clock;
    }

    static ApiProblem problem(int status, String code) {
        return new ApiProblem(status, code, "problem.ai." + code);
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

    /**
     * Stable across turns, tool rounds and auxiliary requests; never exposes a user identifier.
     */
    static String session(UUID user, Target target, UUID conversation) {
        Object context = conversation != null ? conversation : target.connectionId() != null ? target.connectionId() : "builtin";
        return UUID.nameUUIDFromBytes(("Ji:ai:" + user + ":" + context).getBytes(java.nio.charset.StandardCharsets.UTF_8)).toString();
    }

    public Settings settings(UUID user) {
        var base = connections.settings(user);
        return new Settings(base.selection(), base.builtin(), base.connections(), base.presets(), ledger.plan(user));
    }

    public Plan plan(UUID user) {
        return ledger.plan(user);
    }

    public DailyBonusClaim claimDailyBonus(UUID user) {
        return ledger.claimDailyBonus(user);
    }

    public PointsLedger pointsLedger(UUID user) {
        return ledger.pointsLedger(user);
    }

    /**
     * Verifies whether the account is allowed to invoke AI capabilities before queuing work.
     */
    public void requireUse(UUID user) {
        access.requireUse(user);
    }

    public Connection save(UUID user, UUID id, Input input) {
        var saved = connections.save(user, id, input);
        providerQuotas.invalidate(user, saved.id());
        return saved;
    }

    public Icon refreshIcon(UUID user, UUID id) {
        return connections.refreshIcon(user, id);
    }

    public void delete(UUID user, UUID id) {
        connections.delete(user, id);
        providerQuotas.invalidate(user, id);
    }

    public void select(UUID user, Selection selection) {
        connections.select(user, selection);
    }

    public Target selectedTarget(UUID user) {
        requireUse(user);
        return connections.selectedTarget(user);
    }

    public Target selectedTarget(UUID user, Workload workload) {
        requireUse(user);
        return connections.selectedTarget(user);
    }

    public boolean isVisionSupported(UUID user, Target target) {
        return connections.resolve(user, target).visionSupported();
    }

    public void requireVision(UUID user, Target target) {
        if (!isVisionSupported(user, target)) {
            throw problem(403, "AI_VISION_UNSUPPORTED");
        }
    }

    /**
     * Resolves the model for a target without exposing the connection or its credential.
     */
    public String modelOf(UUID user, Target target) {
        return connections.resolve(user, target).model();
    }

    public List<String> models(UUID user, Target target) {
        long deadline = System.nanoTime() + 6_000_000_000L;
        var resolved = connections.resolve(user, target);
        upstream.validate(resolved.url(), deadline);
        if (resolved.catalogOverride()) {
            upstream.validate(resolved.catalogUrl(), deadline);
        }
        var usageTarget = targetOf(resolved, RequestKind.MODELS);
        var date = ledger.reserve(user, target.source(), usageTarget);
        AiUpstream.Result result;
        try {
            result = (!resolved.catalogOverride() && resolved.protocol() == Protocol.CHAT_COMPLETIONS)
                ? upstream.call(resolved.url(), resolved.key(), resolved.model(), false, deadline)
                : new AiUpstream.Result(upstream.catalog(resolved.catalogUrl(), resolved.key(), resolved.protocol(), deadline)
                .stream().map(AiUpstream.ModelEntry::id).toList(), null, null);
        } catch (RuntimeException e) {
            ledger.finish(user, target.source(), date, false, null, null, usageTarget);
            throw e;
        }
        ledger.finish(user, target.source(), date, true, null, null, usageTarget);
        return result.models();
    }

    /**
     * Discovers models for a configuration that has not been saved yet; temporary keys are never stored.
     */
    public ModelPreview preview(UUID user, PreviewInput input) {
        return preview(user, input, false);
    }

    public ModelPreview preview(UUID user, PreviewInput input, boolean officialChannel) {
        if (!officialChannel) {
            access.requireByok(user);
        }
        var base = endpoint(AiPresets.apiBaseUrl(input.baseUrl()));
        Protocol protocol = input.protocol() == null ? Protocol.CHAT_COMPLETIONS : input.protocol();
        String key = key(input.apiKey());
        if (key.isEmpty()) {
            if (input.connectionId() == null) {
                throw problem(400, "AI_KEY_REQUIRED");
            }
            key = officialChannel ? official.keyForPreview(input.connectionId(), base)
                : connections.keyForPreview(user, input.connectionId(), base);
        }
        String catalog = catalogUrl(base, input.modelCatalogUrl());
        long deadline = System.nanoTime() + 10_000_000_000L;
        upstream.validate(base.toString(), deadline);
        upstream.validate(catalog, deadline);
        var usageTarget = new UsageTarget("unsaved", null, "", "custom", AiModels.MODEL_QUERY, RequestKind.MODELS);
        Source source = officialChannel ? Source.BUILTIN : Source.BYOK;
        var date = ledger.reserve(user, source, usageTarget);
        List<AiUpstream.ModelEntry> found;
        try {
            found = upstream.catalog(catalog, key, protocol, deadline);
        } catch (RuntimeException e) {
            ledger.finish(user, source, date, false, null, null, usageTarget);
            throw e;
        }
        ledger.finish(user, source, date, true, null, null, usageTarget);
        return new ModelPreview(found.stream().map(entry -> {
            var hint = AiPresets.hint(base.toString(), entry.id());
            return new ModelOption(entry.id(), entry.name(),
                hint.map(AiPresets.ModelHint::protocol).orElse(null),
                hint.map(AiPresets.ModelHint::baseUrl).orElse(null));
        }).toList(), base.toString(), catalog);
    }

    public Check check(UUID user, Target target) {
        var resolved = connections.resolve(user, target);
        return check(user, target, resolved);
    }

    public Check checkOfficial(UUID user, UUID id) {
        var resolved = official.resolve(id);
        var result = check(user, new Target(Source.BUILTIN, null), resolved);
        official.recordCheck(id, resolved, result);
        return result;
    }

    private Check check(UUID user, Target target, Resolved resolved) {
        long deadline = System.nanoTime() + (resolved.url().regionMatches(true, 0, "http://", 0, 7) ? 120_000_000_000L : 20_000_000_000L);
        upstream.validate(resolved.url(), deadline);
        var usageTarget = targetOf(resolved, RequestKind.CHECK);
        var date = ledger.reserve(user, target.source(), usageTarget);
        long start = System.nanoTime();
        AiUpstream.Result result;
        try {
            result = AiPresets.isOpenCode(resolved.url())
                ? upstream.call(resolved.url(), resolved.key(), resolved.model(), resolved.protocol(), true, deadline, session(user, target, null))
                : resolved.protocol() == Protocol.CHAT_COMPLETIONS
                ? upstream.call(resolved.url(), resolved.key(), resolved.model(), true, deadline)
                : upstream.call(resolved.url(), resolved.key(), resolved.model(), resolved.protocol(), true, deadline);
        } catch (RuntimeException e) {
            ledger.finish(user, target.source(), date, false, null, null, usageTarget);
            throw e;
        }
        ledger.finish(user, target.source(), date, true, result.input(), result.output(), usageTarget);
        long duration = (System.nanoTime() - start) / 1_000_000;
        var now = clock.instant();
        boolean visionSupported = probeVisionSafely(user, target, resolved);
        if (resolved.connection() != null) {
            connections.recordCheck(user, resolved.connection(), now, duration, visionSupported);
        }
        return new Check(resolved.model(), duration, now, visionSupported);
    }

    private boolean probeVisionSafely(UUID user, Target target, Resolved resolved) {
        long deadline = System.nanoTime() + 15_000_000_000L;
        try {
            String sessionId = AiPresets.isOpenCode(resolved.url()) ? session(user, target, null) : null;
            return upstream.probeVision(resolved.url(), resolved.key(), resolved.model(),
                resolved.protocol(), deadline, sessionId);
        } catch (RuntimeException ex) {
            return false;
        }
    }

    /**
     * Every actual generation is charged once; decoding failures also retain the attempt.
     */
    public <T> T generate(UUID user, Target target, List<AiUpstream.Message> messages, long deadline,
                          java.util.function.Function<String, T> decode) {
        return generate(user, target, messages, deadline, decode, null);
    }

    public <T> T generate(UUID user, Target target, List<AiUpstream.Message> messages, long deadline,
                          java.util.function.Function<String, T> decode, UUID conversation) {
        return generate(user, target, null, messages, deadline, decode, conversation);
    }

    public <T> T generateFast(UUID user, Target target, List<AiUpstream.Message> messages, long deadline,
                              java.util.function.Function<String, T> decode) {
        return generate(user, target, null, messages, deadline, decode, null, Workload.FAST_STRUCTURED, RequestKind.FAST_INLINE);
    }

    /**
     * Generates with an optional pinned model so auxiliary work keeps the first request's target.
     */
    public <T> T generate(UUID user, Target target, String model, List<AiUpstream.Message> messages, long deadline,
                          java.util.function.Function<String, T> decode, UUID conversation) {
        return generate(user, target, model, messages, deadline, decode, conversation, Workload.DEEP_AGENT, RequestKind.GENERATE);
    }

    private <T> T generate(UUID user, Target target, String model, List<AiUpstream.Message> messages, long deadline,
                           java.util.function.Function<String, T> decode, UUID conversation,
                           Workload workload, RequestKind kind) {
        var resolved = connections.resolve(user, target);
        if (model != null && !model.isBlank() && !model.equals(resolved.model())) {
            resolved = new Resolved(resolved.url(), resolved.key(), model, resolved.protocol(), resolved.catalogUrl(),
                resolved.catalogOverride(), resolved.connection(), resolved.visionSupported());
        }
        if (messages != null && messages.stream().anyMatch(m -> m.images() != null && !m.images().isEmpty())
            && !resolved.visionSupported()) {
            throw problem(403, "AI_VISION_UNSUPPORTED");
        }
        upstream.validate(resolved.url(), deadline);
        var usageTarget = targetOf(resolved, kind);
        var date = ledger.reserve(user, target.source(), usageTarget, workload);
        AiUpstream.Completion reply = null;
        try {
            reply = AiPresets.isOpenCode(resolved.url())
                ? upstream.complete(resolved.url(), resolved.key(), resolved.model(), resolved.protocol(), messages, deadline, session(user, target, conversation))
                : resolved.protocol() == Protocol.CHAT_COMPLETIONS
                ? upstream.complete(resolved.url(), resolved.key(), resolved.model(), messages, deadline)
                : upstream.complete(resolved.url(), resolved.key(), resolved.model(), resolved.protocol(), messages, deadline);
            T result = decode.apply(reply.content());
            ledger.finish(user, target.source(), date, true, reply.input(), reply.output(), usageTarget, workload);
            return result;
        } catch (RuntimeException e) {
            final AiUpstream.Completion recorded = reply;
            finishLedgerSafely(() -> ledger.finish(user, target.source(), date, false,
                recorded == null ? null : recorded.input(), recorded == null ? null : recorded.output(), usageTarget, workload));
            throw e;
        }
    }

    public AiUpstream.AgentCompletion agentGenerate(UUID user, Target target, List<java.util.Map<String, Object>> messages,
                                                    List<Object> tools, long deadline) {
        return agentGenerate(user, target, messages, tools, deadline, null);
    }

    public AiUpstream.AgentCompletion agentGenerate(UUID user, Target target, List<java.util.Map<String, Object>> messages,
                                                    List<Object> tools, long deadline, java.util.function.Consumer<String> text) {
        return agentGenerate(user, target, messages, tools, deadline, text, null);
    }

    public AiUpstream.AgentCompletion agentGenerate(UUID user, Target target, List<java.util.Map<String, Object>> messages,
                                                    List<Object> tools, long deadline, java.util.function.Consumer<String> text,
                                                    UUID conversation) {
        var resolved = connections.resolve(user, target);
        if (messages != null && messages.stream().anyMatch(m -> !AiCodecSupport.images(m).isEmpty())
            && !resolved.visionSupported()) {
            throw problem(403, "AI_VISION_UNSUPPORTED");
        }
        upstream.validate(resolved.url(), deadline);
        var usageTarget = targetOf(resolved, RequestKind.AGENT);
        var date = ledger.reserve(user, target.source(), usageTarget);
        AiUpstream.AgentCompletion reply = null;
        try {
            if (AiPresets.isOpenCode(resolved.url())) {
                String session = session(user, target, conversation);
                reply = text == null
                    ? upstream.agentComplete(resolved.url(), resolved.key(), resolved.model(), resolved.protocol(), messages, tools, deadline, session)
                    : upstream.agentStream(resolved.url(), resolved.key(), resolved.model(), resolved.protocol(), messages, tools, deadline, text, session);
            } else if (resolved.protocol() == Protocol.CHAT_COMPLETIONS) {
                reply = text == null
                    ? upstream.agentComplete(resolved.url(), resolved.key(), resolved.model(), messages, tools, deadline)
                    : upstream.agentStream(resolved.url(), resolved.key(), resolved.model(), messages, tools, deadline, text);
            } else {
                reply = text == null
                    ? upstream.agentComplete(resolved.url(), resolved.key(), resolved.model(), resolved.protocol(), messages, tools, deadline)
                    : upstream.agentStream(resolved.url(), resolved.key(), resolved.model(), resolved.protocol(), messages, tools, deadline, text);
            }
            ledger.finish(user, target.source(), date, true, reply.input(), reply.output(), usageTarget);
            return reply;
        } catch (RuntimeException ex) {
            final AiUpstream.AgentCompletion recorded = reply;
            finishLedgerSafely(() -> ledger.finish(user, target.source(), date, false,
                recorded == null ? null : recorded.input(), recorded == null ? null : recorded.output(), usageTarget));
            throw ex;
        }
    }

    private void finishLedgerSafely(Runnable action) {
        boolean interrupted = Thread.interrupted();
        try {
            action.run();
        } finally {
            if (interrupted) {
                Thread.currentThread().interrupt();
            }
        }
    }

    public List<Usage> usage(UUID user) {
        return ledger.usage(user);
    }

    public void cleanup() {
        ledger.cleanup();
    }

    private UsageTarget targetOf(Resolved resolved, RequestKind kind) {
        var connection = resolved.connection();
        String model = kind == RequestKind.MODELS ? AiModels.MODEL_QUERY : resolved.model();
        if (connection != null) {
            return new UsageTarget(connection.id.toString(), connection.id, connection.name,
                connection.provider == null ? "custom" : connection.provider, model, kind);
        }
        return new UsageTarget("builtin", null, official.builtin().name(), "builtin", model, kind);
    }

    private URI endpoint(String text) {
        try {
            return addresses.parse(text);
        } catch (IllegalArgumentException e) {
            throw problem(400, "AI_ENDPOINT_INVALID");
        }
    }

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
}
