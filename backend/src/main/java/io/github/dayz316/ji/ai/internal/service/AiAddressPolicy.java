package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.ai.internal.config.AiProperties;
import org.apache.hc.client5.http.DnsResolver;
import org.springframework.stereotype.Component;

import java.net.InetAddress;
import java.net.URI;
import java.net.UnknownHostException;
import java.util.Arrays;
import java.util.Set;

/**
 * One place for the endpoint address policy and the resolver that is attached to every new
 * connection. The resolver checks the actual addresses, so a DNS rebind cannot bypass the
 * preflight check.
 */
@Component
public class AiAddressPolicy {
    static final DnsResolver PUBLIC_DNS = new DnsResolver() {
        @Override
        public InetAddress[] resolve(String host) throws UnknownHostException {
            var addresses = InetAddress.getAllByName(host);
            if (addresses.length == 0 || Arrays.stream(addresses).anyMatch(a -> !PublicEndpoint.isPublic(a))) {
                throw new UnknownHostException("AI endpoint is not public");
            }
            return addresses;
        }

        @Override
        public String resolveCanonicalHostname(String host) throws UnknownHostException {
            resolve(host);
            return host;
        }
    };

    private final boolean allowLocal;

    public AiAddressPolicy(AiProperties properties) {
        this.allowLocal = properties.upstream().allowLocal();
    }

    static boolean localName(String host) {
        return "localhost".equals(host) || host.endsWith(".localhost") || "0.0.0.0".equals(host)
            || "::1".equals(host) || "host.docker.internal".equals(host) || host.startsWith("127.")
            || host.startsWith("10.") || host.startsWith("192.168.")
            || host.matches("^172\\.(1[6-9]|2\\d|3[01])\\..*")
            || host.endsWith(".local") || host.endsWith(".lan") || host.endsWith(".internal");
    }

    static String parentHost(String host) {
        String h = host.toLowerCase(java.util.Locale.ROOT);
        if (h.contains(":") || localName(h)) {
            return null;
        }
        String[] parts = h.split("\\.");
        if (parts.length < 3) {
            return null;
        }
        boolean countryCode = parts[parts.length - 1].length() == 2;
        boolean sharedSecond = countryCode && Set.of("com", "net", "org", "gov", "edu", "co").contains(parts[parts.length - 2]);
        int keep = sharedSecond ? 3 : 2;
        return parts.length == keep ? null : String.join(".", Arrays.copyOfRange(parts, parts.length - keep, parts.length));
    }

    public boolean allowLocal() {
        return allowLocal;
    }

    public URI parse(String value) {
        return PublicEndpoint.parse(value, allowLocal);
    }

    public DnsResolver resolver(URI uri) {
        if (!allowLocal) {
            return PUBLIC_DNS;
        }
        boolean localOnly = "http".equalsIgnoreCase(uri.getScheme());
        return new DnsResolver() {
            @Override
            public InetAddress[] resolve(String host) throws UnknownHostException {
                var addresses = InetAddress.getAllByName(host);
                if (addresses.length == 0 || Arrays.stream(addresses).anyMatch(a ->
                    localOnly ? !PublicEndpoint.isLocal(a)
                        : !PublicEndpoint.isPublic(a) && !PublicEndpoint.isLocal(a))) {
                    throw new UnknownHostException("AI endpoint address is not allowed");
                }
                return addresses;
            }

            @Override
            public String resolveCanonicalHostname(String host) throws UnknownHostException {
                resolve(host);
                return host;
            }
        };
    }
}
