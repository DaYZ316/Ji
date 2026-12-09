package io.github.dayz316.ji.shared.internal.config;

import io.lettuce.core.SocketOptions;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.data.redis.autoconfigure.DataRedisProperties;
import org.springframework.boot.data.redis.autoconfigure.LettuceClientOptionsBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Duration;

/**
 * Applies TCP keep-alive to Spring Data Redis Lettuce connections to match Upstash TLS proxy timeouts.
 */
@Configuration(proxyBeanMethods = false)
public class RedisClientConfiguration {
    @Bean
    LettuceClientOptionsBuilderCustomizer lettuceKeepAliveCustomizer(ObjectProvider<DataRedisProperties> propertiesProvider) {
        return builder -> {
            var properties = propertiesProvider.getIfAvailable();
            var connectTimeout = properties != null && properties.getConnectTimeout() != null
                ? properties.getConnectTimeout()
                : Duration.ofSeconds(2);
            var keepAlive = SocketOptions.KeepAliveOptions.builder()
                .enable()
                .idle(Duration.ofSeconds(15))
                .interval(Duration.ofSeconds(5))
                .count(3)
                .build();
            builder.socketOptions(SocketOptions.builder()
                .connectTimeout(connectTimeout)
                .keepAlive(keepAlive)
                .build());
        };
    }
}
