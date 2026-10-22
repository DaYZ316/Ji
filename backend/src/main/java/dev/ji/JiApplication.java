package dev.ji;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication(excludeName = "org.springframework.boot.security.autoconfigure.UserDetailsServiceAutoConfiguration")
public class JiApplication {

    public static void main(String[] args) {
        SpringApplication.run(JiApplication.class, args);
    }
}
