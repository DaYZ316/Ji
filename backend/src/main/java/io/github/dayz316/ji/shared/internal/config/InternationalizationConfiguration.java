package io.github.dayz316.ji.shared.internal.config;

import io.github.dayz316.ji.shared.api.ProblemResponses;
import org.springframework.context.MessageSource;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.LocaleResolver;
import org.springframework.web.servlet.i18n.AcceptHeaderLocaleResolver;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.Locale;

@Configuration(proxyBeanMethods = false)
public class InternationalizationConfiguration {
    @Bean
    LocaleResolver localeResolver() {
        var resolver = new AcceptHeaderLocaleResolver();
        resolver.setSupportedLocales(List.of(Locale.SIMPLIFIED_CHINESE, Locale.CHINESE, Locale.ENGLISH));
        resolver.setDefaultLocale(Locale.SIMPLIFIED_CHINESE);
        return resolver;
    }

    @Bean
    ProblemResponses problemResponses(MessageSource messages, LocaleResolver localeResolver, JsonMapper mapper) {
        return new ProblemResponses(messages, localeResolver, mapper);
    }
}
