package io.github.dayz316.ji.ai.internal.service;

import java.net.Inet4Address;
import java.net.Inet6Address;
import java.net.InetAddress;
import java.net.URI;

/**
 * Validation shared by saved endpoints and the HTTP client's DNS resolver.
 */
public final class PublicEndpoint {
    private PublicEndpoint() {
    }

    public static URI parse(String value) {
        return parse(value, false);
    }

    public static URI parse(String value, boolean allowLocal) {
        try {
            URI uri = URI.create(value);
            if (!("https".equalsIgnoreCase(uri.getScheme()) || (allowLocal && "http".equalsIgnoreCase(uri.getScheme()))) || uri.getHost() == null || uri.getUserInfo() != null
                || uri.getQuery() != null || uri.getFragment() != null || uri.getHost().contains("%") || uri.getPort() == 0
                || uri.getPort() > 65535 || value.length() > 2048) {
                throw new IllegalArgumentException("Invalid AI endpoint");
            }
            return uri;
        } catch (NullPointerException ex) {
            throw new IllegalArgumentException("Invalid AI endpoint", ex);
        }
    }

    public static boolean isLocal(InetAddress address) {
        if (address.isAnyLocalAddress() || address.isLinkLocalAddress() || address.isMulticastAddress()) {
            return false;
        }
        byte[] bytes = address.getAddress();
        return address.isLoopbackAddress() || address.isSiteLocalAddress()
            || (address instanceof Inet6Address && (bytes[0] & 0xfe) == 0xfc);
    }

    public static boolean isPublic(InetAddress address) {
        if (address.isAnyLocalAddress() || address.isLoopbackAddress() || address.isLinkLocalAddress()
            || address.isSiteLocalAddress() || address.isMulticastAddress()) {
            return false;
        }
        byte[] bytes = address.getAddress();
        if (address instanceof Inet4Address) {
            int a = bytes[0] & 255, b = bytes[1] & 255, c = bytes[2] & 255;
            return a != 0 && a != 10 && a != 127 && a < 224
                && !(a == 100 && b >= 64 && b <= 127)
                && !(a == 169 && b == 254) && !(a == 172 && b >= 16 && b <= 31)
                && !(a == 192 && (b == 168 || b == 0 || (b == 88 && c == 99)))
                && !(a == 198 && (b == 18 || b == 19 || (b == 51 && c == 100)))
                && !(a == 203 && b == 0 && c == 113);
        }
        if (address instanceof Inet6Address) {
            int a = bytes[0] & 255, b = bytes[1] & 255;
            // Limit outbound IPv6 to global unicast and reject documentation addresses.
            int c = bytes[2] & 255, d = bytes[3] & 255;
            return (a & 0xe0) == 0x20
                && !(a == 0x20 && b == 0x01 && (c < 2 || (c == 0x0d && d == 0xb8)))
                && !(a == 0x20 && b == 0x02)
                && !(a == 0x3f && (b & 0xf0) == 0xf0);
        }
        return false;
    }
}
