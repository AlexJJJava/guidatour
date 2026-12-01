package it.guidatour.users.internal;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import it.guidatour.common.db.ModuleSchema;

@Configuration(proxyBeanMethods = false)
class UsersModuleConfig {

    static final String SCHEMA = "gt_users";

    @Bean
    ModuleSchema usersSchema() {
        return new ModuleSchema(SCHEMA);
    }
}
