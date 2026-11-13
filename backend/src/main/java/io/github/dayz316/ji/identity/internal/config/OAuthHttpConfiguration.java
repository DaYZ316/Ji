package io.github.dayz316.ji.identity.internal.config;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestTemplate;

/**
 * Fixed OAuth endpoints share the module's explicit connect/read limits.
 */
@Configuration(proxyBeanMethods = false)
public class OAuthHttpConfiguration {
    private static SimpleClientHttpRequestFactory factory(AuthProperties.OAuthHttp http) {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(http.connectTimeout());
        factory.setReadTimeout(http.readTimeout());
        return factory;
    }

    @Bean
    RestClient.Builder restClientBuilder() {
        return RestClient.builder();
    }

    @Bean
    @Qualifier("oauthRestClient")
    RestClient oauthRestClient(RestClient.Builder builder, AuthProperties auth) {
        return builder.requestFactory(factory(auth.oauthHttp())).build();
    }

    @Bean
    @Qualifier("oauthRestTemplate")
    RestTemplate oauthRestTemplate(AuthProperties auth) {
        return new RestTemplate(factory(auth.oauthHttp()));
    }

    @Bean
    JwtDecoder googleJwtDecoder(@Qualifier("oauthRestTemplate") RestTemplate http) {
        // Keep Spring Security's decoder and RestOperations adapter; only the transport limits are ours.
        return NimbusJwtDecoder.withJwkSetUri("https://www.googleapis.com/oauth2/v3/certs")
            .restOperations(http).build();
    }
}
