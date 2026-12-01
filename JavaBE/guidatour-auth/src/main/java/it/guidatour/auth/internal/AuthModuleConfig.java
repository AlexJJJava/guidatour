package it.guidatour.auth.internal;

import java.util.Map;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.DelegatingPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import it.guidatour.common.db.ModuleSchema;

@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(AuthProperties.class)
class AuthModuleConfig {

    @Bean
    ModuleSchema authSchema() {
        return new ModuleSchema("gt_auth");
    }

    /**
     * Argon2id for new hashes. Hashes are stored with their algorithm prefix ({@code {argon2}...}), so the
     * algorithm or its cost can change later: old hashes are upgraded at the next successful login.
     */
    @Bean
    PasswordEncoder passwordEncoder() {
        return new DelegatingPasswordEncoder("argon2", Map.of(
            "argon2", Argon2PasswordEncoder.defaultsForSpringSecurity_v5_8(),
            "bcrypt", new BCryptPasswordEncoder()));
    }
}
