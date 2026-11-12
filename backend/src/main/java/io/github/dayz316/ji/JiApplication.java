package io.github.dayz316.ji;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication(excludeName = "org.springframework.boot.security.autoconfigure.UserDetailsServiceAutoConfiguration")
@ConfigurationPropertiesScan
public class JiApplication {

    public static void main(String[] args) {
        var context = SpringApplication.run(JiApplication.class, args);
        if (context.getEnvironment().acceptsProfiles(org.springframework.core.env.Profiles.of("membership-cli"))) {
            System.exit(SpringApplication.exit(context));
        }
    }
}
