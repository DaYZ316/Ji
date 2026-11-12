package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.ai.internal.service.AiModels.*;
import io.github.dayz316.ji.shared.api.ApiProblem;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.time.Clock;
import java.util.List;
import java.util.UUID;

import static io.github.dayz316.ji.ai.internal.service.AiModels.Target;

/**
 * Generation facade. Connection/credential work lives in {@link AiConnections}, and daily quota
 * reservations live in {@link AiQuotaService}; network waits never hold a database transaction.
 */
@Service
public class AiService {
    private final AiConnections connections;
    private final AiQuotaService quotas;
    private final AiUpstream upstream;
    private final AiAddressPolicy addresses;
    private final Clock clock;

    public AiService(AiConnections connections, AiQuotaService quotas, AiUpstream upstream,
                     AiAddressPolicy addresses, Clock clock) {
        this.connections = connections;
        this.quotas = quotas;
        this.upstream = upstream;
        this.addresses = addresses;
        this.clock = clock;
    }

    static ApiProblem problem(int status, String code) {
        return new ApiProblem(status, code, "problem.ai." + code);
    }

    public Settings settings(UUID user) {
        return connections.settings(user);
    }

    public Connection save(UUID user, UUID id, Input input) {
        return connections.save(user, id, input);
    }

    public Icon refreshIcon(UUID user, UUID id) {
        return connections.refreshIcon(user, id);
    }

    public void delete(UUID user, UUID id) {
        connections.delete(user, id);
    }

    public void select(UUID user, Selection selection) {
        connections.select(user, selection);
    }

    public Target selectedTarget(UUID user) {
        return connections.selectedTarget(user);
    }

    public List<String> models(UUID user, Target target) {
        long deadline = System.nanoTime() + 6_000_000_000L;
        var resolved = connections.resolve(user, target);
        upstream.validate(resolved.url(), deadline);
        if (resolved.catalogOverride()) upstream.validate(resolved.catalogUrl(), deadline);
        var date = quotas.reserve(user, target.source());
        AiUpstream.Result result;
        try {
            result = (!resolved.catalogOverride() && resolved.protocol() == Protocol.CHAT_COMPLETIONS)
                ? upstream.call(resolved.url(), resolved.key(), resolved.model(), false, deadline)
                : new AiUpstream.Result(upstream.catalog(resolved.catalogUrl(), resolved.key(), resolved.protocol(), deadline)
                    .stream().map(AiUpstream.ModelEntry::id).toList(), null, null);
        } catch (RuntimeException e) {
            quotas.finish(user, target.source(), date, false, null, null);
            throw e;
        }
        quotas.finish(user, target.source(), date, true, null, null);
        return result.models();
    }

    /** Discovers models for a configuration that has not been saved yet; temporary keys are never stored. */
    public ModelPreview preview(UUID user, PreviewInput input) {
        var base = endpoint(AiPresets.apiBaseUrl(input.baseUrl()));
        Protocol protocol = input.protocol() == null ? Protocol.CHAT_COMPLETIONS : input.protocol();
        String key = key(input.apiKey());
        if (key.isEmpty()) {
            if (input.connectionId() == null) throw problem(400, "AI_KEY_REQUIRED");
            key = connections.keyForPreview(user, input.connectionId(), base);
        }
        String catalog = catalogUrl(base, input.modelCatalogUrl());
        long deadline = System.nanoTime() + 10_000_000_000L;
        upstream.validate(base.toString(), deadline);
        upstream.validate(catalog, deadline);
        var date = quotas.reserve(user, Source.BYOK);
        List<AiUpstream.ModelEntry> found;
        try {
            found = upstream.catalog(catalog, key, protocol, deadline);
        } catch (RuntimeException e) {
            quotas.finish(user, Source.BYOK, date, false, null, null);
            throw e;
        }
        quotas.finish(user, Source.BYOK, date, true, null, null);
        return new ModelPreview(found.stream().map(entry -> {
            var hint = AiPresets.hint(base.toString(), entry.id());
            return new ModelOption(entry.id(), entry.name(),
                hint.map(AiPresets.ModelHint::protocol).orElse(null),
                hint.map(AiPresets.ModelHint::baseUrl).orElse(null));
        }).toList(), base.toString(), catalog);
    }

    public Check check(UUID user, Target target) {
        var resolved = connections.resolve(user, target);
        long deadline = System.nanoTime() + (resolved.url().regionMatches(true, 0, "http://", 0, 7) ? 120_000_000_000L : 20_000_000_000L);
        upstream.validate(resolved.url(), deadline);
        var date = quotas.reserve(user, target.source());
        long start = System.nanoTime();
        AiUpstream.Result result;
        try {
            result = AiPresets.isOpenCode(resolved.url())
                ? upstream.call(resolved.url(), resolved.key(), resolved.model(), resolved.protocol(), true, deadline, session(user, target, null))
                : resolved.protocol() == Protocol.CHAT_COMPLETIONS
                ? upstream.call(resolved.url(), resolved.key(), resolved.model(), true, deadline)
                : upstream.call(resolved.url(), resolved.key(), resolved.model(), resolved.protocol(), true, deadline);
        } catch (RuntimeException e) {
            quotas.finish(user, target.source(), date, false, null, null);
            throw e;
        }
        quotas.finish(user, target.source(), date, true, result.input(), result.output());
        long duration = (System.nanoTime() - start) / 1_000_000;
        var now = clock.instant();
        if (resolved.connection() != null) connections.recordCheck(user, resolved.connection(), now, duration);
        return new Check(resolved.model(), duration, now);
    }

    /** Every actual generation is charged once; decoding failures also retain the attempt. */
    public <T> T generate(UUID user, Target target, List<AiUpstream.Message> messages, long deadline,
                          java.util.function.Function<String, T> decode) {
        return generate(user, target, messages, deadline, decode, null);
    }

    public <T> T generate(UUID user, Target target, List<AiUpstream.Message> messages, long deadline,
                          java.util.function.Function<String, T> decode, UUID conversation) {
        var resolved = connections.resolve(user, target);
        upstream.validate(resolved.url(), deadline);
        var date = quotas.reserve(user, target.source());
        AiUpstream.Completion reply = null;
        try {
            reply = AiPresets.isOpenCode(resolved.url())
                ? upstream.complete(resolved.url(), resolved.key(), resolved.model(), resolved.protocol(), messages, deadline, session(user, target, conversation))
                : resolved.protocol() == Protocol.CHAT_COMPLETIONS
                ? upstream.complete(resolved.url(), resolved.key(), resolved.model(), messages, deadline)
                : upstream.complete(resolved.url(), resolved.key(), resolved.model(), resolved.protocol(), messages, deadline);
            T result = decode.apply(reply.content());
            quotas.finish(user, target.source(), date, true, reply.input(), reply.output());
            return result;
        } catch (RuntimeException e) {
            quotas.finish(user, target.source(), date, false, reply == null ? null : reply.input(), reply == null ? null : reply.output());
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
        upstream.validate(resolved.url(), deadline);
        var date = quotas.reserve(user, target.source());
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
            quotas.finish(user, target.source(), date, true, reply.input(), reply.output());
            return reply;
        } catch (RuntimeException ex) {
            quotas.finish(user, target.source(), date, false, reply == null ? null : reply.input(), reply == null ? null : reply.output());
            throw ex;
        }
    }

    public List<Usage> usage(UUID user) {
        return quotas.usage(user);
    }

    public void cleanup() {
        quotas.cleanup();
    }

    private URI endpoint(String text) {
        try {
            return addresses.parse(text);
        } catch (IllegalArgumentException e) {
            throw problem(400, "AI_ENDPOINT_INVALID");
        }
    }

    private String catalogUrl(URI base, String override) {
        if (override == null || override.isBlank()) return AiPresets.catalogUrl(normalized(base));
        var catalog = endpoint(override.strip());
        if (!sameOrigin(base, catalog)) throw problem(400, "AI_ENDPOINT_INVALID");
        return normalized(catalog);
    }

    private static String normalized(URI uri) {
        return uri.toString().replaceAll("/+$", "");
    }

    private static int port(URI uri) {
        if (uri.getPort() != -1) return uri.getPort();
        return "https".equalsIgnoreCase(uri.getScheme()) ? 443 : 80;
    }

    private static boolean sameOrigin(URI left, URI right) {
        return left.getScheme().equalsIgnoreCase(right.getScheme())
            && left.getHost().equalsIgnoreCase(right.getHost()) && port(left) == port(right);
    }

    private static String key(String apiKey) {
        String text = apiKey == null ? "" : apiKey.strip();
        if (text.chars().anyMatch(ch -> ch < 33 || ch > 126)) throw problem(400, "AI_INVALID");
        return text;
    }

    /** Stable across turns, tool rounds and auxiliary requests; never exposes a user identifier. */
    static String session(UUID user, Target target, UUID conversation) {
        Object context = conversation != null ? conversation : target.connectionId() != null ? target.connectionId() : "builtin";
        return UUID.nameUUIDFromBytes(("Ji:ai:" + user + ":" + context).getBytes(java.nio.charset.StandardCharsets.UTF_8)).toString();
    }
}
