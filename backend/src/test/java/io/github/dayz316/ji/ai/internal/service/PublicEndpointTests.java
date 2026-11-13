package io.github.dayz316.ji.ai.internal.service;

import org.junit.jupiter.api.Test;

import java.net.InetAddress;

import static org.junit.jupiter.api.Assertions.*;

class PublicEndpointTests {
    @Test
    void rejectsUnsafeUrls() {
        for (String url : new String[]{"http://example.com", "https://user:password@example.com", "https://example.com/?key=x", "https://example.com/#part"})
            assertThrows(IllegalArgumentException.class, () -> PublicEndpoint.parse(url));
        assertEquals("api.deepseek.com", PublicEndpoint.parse("https://api.deepseek.com").getHost());
        assertEquals("localhost", PublicEndpoint.parse("http://localhost:11434/v1", true).getHost());
        assertThrows(IllegalArgumentException.class, () -> PublicEndpoint.parse("http://localhost:11434/v1"));
        assertThrows(IllegalArgumentException.class, () -> PublicEndpoint.parse("http://user:pass@localhost/v1", true));
    }

    @Test
    void rejectsSpecialAddresses() throws Exception {
        for (String ip : new String[]{"127.0.0.1", "10.1.2.3", "100.64.0.1", "169.254.169.254", "192.0.2.1", "198.51.100.1", "203.0.113.1", "::1", "fc00::1", "fe80::1", "2001:db8::1", "2002::1", "::ffff:127.0.0.1"})
            assertFalse(PublicEndpoint.isPublic(InetAddress.getByName(ip)), ip);
        assertTrue(PublicEndpoint.isPublic(InetAddress.getByName("8.8.8.8")));
        assertTrue(PublicEndpoint.isPublic(InetAddress.getByName("2606:4700:4700::1111")));
    }
}
