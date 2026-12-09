package io.github.dayz316.ji.identity.internal.config;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

/**
 * Dedicated RestClient with explicit connect/read timeouts for S3-compatible avatar storage.
 */
@Configuration(proxyBeanMethods = false)
public class AvatarHttpConfiguration {
    @Bean
    @Qualifier("avatarStorageRestClient")
    RestClient avatarStorageRestClient(RestClient.Builder builder, AvatarStorageProperties properties) {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(properties.connectTimeout());
        factory.setReadTimeout(properties.readTimeout());
        return builder.clone().requestFactory(factory).build();
    }
}
