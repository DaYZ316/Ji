package io.github.dayz316.ji.support;

import org.apache.ibatis.executor.statement.StatementHandler;
import org.apache.ibatis.plugin.Interceptor;
import org.apache.ibatis.plugin.Intercepts;
import org.apache.ibatis.plugin.Invocation;
import org.apache.ibatis.plugin.Signature;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;

import java.sql.Connection;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Counts prepared SQL statements in the isolated test context, without logging parameters.
 */
@Intercepts(@Signature(type = StatementHandler.class, method = "prepare", args = {Connection.class, Integer.class}))
public class SqlStatementCounter implements Interceptor {
    private final AtomicInteger statements = new AtomicInteger();

    @Override
    public Object intercept(Invocation invocation) throws Throwable {
        statements.incrementAndGet();
        return invocation.proceed();
    }

    public void reset() {
        statements.set(0);
    }

    public int count() {
        return statements.get();
    }

    @TestConfiguration(proxyBeanMethods = false)
    public static class Configuration {
        @Bean
        SqlStatementCounter sqlStatementCounter() {
            return new SqlStatementCounter();
        }
    }
}
