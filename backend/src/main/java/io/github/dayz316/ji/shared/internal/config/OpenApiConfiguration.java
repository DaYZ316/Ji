package io.github.dayz316.ji.shared.internal.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
public class OpenApiConfiguration {

    @Bean
    OpenAPI openApi() {
        return new OpenAPI().info(new Info()
            .title("迹 API")
            .version("v1")
            .description("账号认证与会员等级框架，业务接口统一使用 /api/v1。"));
    }
}
