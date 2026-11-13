package io.github.dayz316.ji.ai.internal.config;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Named virtual-thread executors by purpose. Spring shuts them down after the services that depend
 * on them, so no service owns a hidden static executor.
 */
@Configuration(proxyBeanMethods = false)
public class AiExecutors {
    @Bean(name = "aiTaskExecutor", destroyMethod = "shutdownNow")
    @Qualifier("aiTaskExecutor")
    ExecutorService aiTaskExecutor() {
        return Executors.newVirtualThreadPerTaskExecutor();
    }

    @Bean(name = "aiUpstreamExecutor", destroyMethod = "shutdownNow")
    @Qualifier("aiUpstreamExecutor")
    ExecutorService aiUpstreamExecutor() {
        return Executors.newVirtualThreadPerTaskExecutor();
    }

    @Bean(name = "aiSseExecutor", destroyMethod = "shutdownNow")
    @Qualifier("aiSseExecutor")
    ExecutorService aiSseExecutor() {
        return Executors.newVirtualThreadPerTaskExecutor();
    }

    @Bean(name = "aiReplySaveExecutor", destroyMethod = "shutdownNow")
    @Qualifier("aiReplySaveExecutor")
    ExecutorService aiReplySaveExecutor() {
        return Executors.newVirtualThreadPerTaskExecutor();
    }

    @Bean(name = "aiTitleExecutor", destroyMethod = "shutdownNow")
    @Qualifier("aiTitleExecutor")
    ExecutorService aiTitleExecutor() {
        return Executors.newVirtualThreadPerTaskExecutor();
    }

    @Bean(name = "aiRedisExecutor", destroyMethod = "shutdownNow")
    @Qualifier("aiRedisExecutor")
    ExecutorService aiRedisExecutor() {
        return Executors.newVirtualThreadPerTaskExecutor();
    }
}
