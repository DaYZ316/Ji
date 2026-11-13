package io.github.dayz316.ji.ai.internal.service;

import org.apache.hc.client5.http.config.RequestConfig;
import org.apache.hc.client5.http.impl.classic.HttpClients;
import org.apache.hc.client5.http.impl.io.PoolingHttpClientConnectionManagerBuilder;
import org.apache.hc.core5.util.Timeout;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.MediaType;
import org.springframework.http.client.HttpComponentsClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.net.URI;
import java.util.Base64;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Future;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;

/**
 * Independent icon discovery and download. It reuses the shared address policy and redirect rules
 * but has its own timeout, capacity and body limits.
 */
@Component
public class AiIconService {
    private static final int ICON_BYTES = 98304;
    private static final int ICON_CHARS = 200000;
    private static final String ICON_ACCEPT = "image/png,image/jpeg,image/webp,image/gif,image/x-icon,image/vnd.microsoft.icon";
    private static final Pattern ICON_LINK = Pattern.compile(
        "<link\\b[^>]*\\brel\\s*=\\s*['\"]?[^'\">]*\\bicon\\b[^'\">]*['\"]?[^>]*>", Pattern.CASE_INSENSITIVE);
    private static final Pattern ICON_HREF = Pattern.compile("\\bhref\\s*=\\s*(['\"])(.*?)\\1", Pattern.CASE_INSENSITIVE);
    private static final Map<String, String> BRAND_ALIASES = Map.of("aliyuncs.com", "aliyun.com");

    private final AiAddressPolicy addresses;
    private final ExecutorService workers;
    private final Semaphore capacity = new Semaphore(2);

    public AiIconService(AiAddressPolicy addresses,
                         @Qualifier("aiUpstreamExecutor") ExecutorService workers) {
        this.addresses = addresses;
        this.workers = workers;
    }

    static String iconDataUri(byte[] bytes) {
        String mime;
        if (bytes.length > 8 && (bytes[0] & 255) == 0x89 && bytes[1] == 'P' && bytes[2] == 'N' && bytes[3] == 'G') {
            mime = "image/png";
        } else if (bytes.length > 3 && (bytes[0] & 255) == 0xFF && (bytes[1] & 255) == 0xD8 && (bytes[2] & 255) == 0xFF) {
            mime = "image/jpeg";
        } else if (bytes.length > 6 && bytes[0] == 'G' && bytes[1] == 'I' && bytes[2] == 'F' && bytes[3] == '8') {
            mime = "image/gif";
        } else if (bytes.length > 12 && bytes[0] == 'R' && bytes[1] == 'I' && bytes[2] == 'F' && bytes[3] == 'F'
            && bytes[8] == 'W' && bytes[9] == 'E' && bytes[10] == 'B' && bytes[11] == 'P') {
            mime = "image/webp";
        } else if (bytes.length > 4 && bytes[0] == 0 && bytes[1] == 0 && bytes[2] == 1 && bytes[3] == 0) {
            mime = "image/x-icon";
        } else {
            return null;
        }
        String data = "data:" + mime + ";base64," + Base64.getEncoder().encodeToString(bytes);
        return data.length() <= ICON_CHARS ? data : null;
    }

    static String parentHost(String host) {
        return AiAddressPolicy.parentHost(host);
    }

    /**
     * Looks up the provider's own logo at save time; any failure leaves the connection without one.
     */
    public String fetchIcon(String baseUrl) {
        if (!capacity.tryAcquire()) {
            return null;
        }
        Future<String> future;
        try {
            future = workers.submit(() -> {
                try {
                    return extractIcon(baseUrl);
                } finally {
                    capacity.release();
                }
            });
        } catch (RuntimeException ex) {
            capacity.release();
            return null;
        }
        try {
            return future.get(3, TimeUnit.SECONDS);
        } catch (Exception ex) {
            future.cancel(true);
            return null;
        }
    }

    private String extractIcon(String baseUrl) {
        try {
            var endpoint = addresses.parse(baseUrl);
            String origin = endpoint.getScheme() + "://" + endpoint.getAuthority();
            String icon = siteIcon(origin);
            String host = endpoint.getHost();
            if (icon == null && host != null) {
                String parent = AiAddressPolicy.parentHost(host);
                if (parent != null) {
                    parent = BRAND_ALIASES.getOrDefault(parent, parent);
                    if (!parent.equalsIgnoreCase(host)) {
                        icon = siteIcon(endpoint.getScheme() + "://" + parent);
                    }
                }
            }
            return icon;
        } catch (Exception ex) {
            return null;
        }
    }

    private String siteIcon(String origin) {
        String icon = readIcon(URI.create(origin + "/favicon.ico"));
        if (icon != null) {
            return icon;
        }
        String href = iconHref(origin);
        if (href == null) {
            return null;
        }
        try {
            return readIcon(URI.create(origin + "/").resolve(href));
        } catch (IllegalArgumentException ignored) {
            return null;
        }
    }

    private String readIcon(URI target) {
        var reply = follow(target, ICON_ACCEPT, ICON_BYTES);
        if (reply == null || reply.status() != 200 || reply.body().length > ICON_BYTES) {
            return null;
        }
        return iconDataUri(reply.body());
    }

    private String iconHref(String origin) {
        var reply = follow(URI.create(origin + "/"), "text/html", 65536);
        if (reply == null || reply.status() != 200) {
            return null;
        }
        if (reply.type() != null && !MediaType.TEXT_HTML.isCompatibleWith(reply.type())) {
            return null;
        }
        var link = ICON_LINK.matcher(new String(reply.body(), java.nio.charset.StandardCharsets.UTF_8));
        if (!link.find()) {
            return null;
        }
        var href = ICON_HREF.matcher(link.group());
        return href.find() ? href.group(2) : null;
    }

    /**
     * Follows up to three redirects, re-validating every hop before it is requested.
     */
    private Reply follow(URI start, String accept, int maxBytes) {
        URI uri = start;
        for (int hop = 0; hop < 4; hop++) {
            var reply = request(uri, accept, maxBytes);
            if (reply == null) {
                return null;
            }
            if (reply.status() < 300 || reply.status() >= 400 || reply.location() == null) {
                return reply;
            }
            try {
                uri = addresses.parse(uri.resolve(reply.location()).toString());
            } catch (IllegalArgumentException ex) {
                return null;
            }
        }
        return null;
    }

    private Reply request(URI target, String accept, int maxBytes) {
        try {
            var uri = addresses.parse(target.toString());
            try (var client = smallClient(uri)) {
                return RestClient.builder().requestFactory(new HttpComponentsClientHttpRequestFactory(client)).build()
                    .get().uri(uri).header("Accept", accept)
                    .exchange((req, response) -> new Reply(response.getStatusCode().value(),
                        response.getHeaders().getFirst("Location"),
                        response.getBody().readNBytes(maxBytes + 1),
                        response.getHeaders().getContentType()));
            }
        } catch (Exception ex) {
            return null;
        }
    }

    private org.apache.hc.client5.http.impl.classic.CloseableHttpClient smallClient(URI uri) {
        var manager = PoolingHttpClientConnectionManagerBuilder.create().setDnsResolver(addresses.resolver(uri))
            .setDefaultConnectionConfig(org.apache.hc.client5.http.config.ConnectionConfig.custom()
                .setConnectTimeout(Timeout.ofMilliseconds(800))
                .setSocketTimeout(Timeout.ofMilliseconds(1200)).build()).build();
        var config = RequestConfig.custom().setResponseTimeout(Timeout.ofMilliseconds(1200))
            .setConnectionRequestTimeout(Timeout.ofMilliseconds(800)).build();
        return HttpClients.custom().setConnectionManager(manager).setDefaultRequestConfig(config)
            .disableRedirectHandling().disableAutomaticRetries().disableCookieManagement().build();
    }

    private record Reply(int status, String location, byte[] body, MediaType type) {
    }
}
