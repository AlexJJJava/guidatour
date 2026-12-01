package it.guidatour.common.db;

import java.util.Comparator;
import java.util.List;

import javax.sql.DataSource;

import org.flywaydb.core.Flyway;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Applies the Flyway migrations of every module at startup, one schema at a time.
 * <p>
 * Spring Boot's single Flyway auto-configuration is not used on purpose: one history per schema keeps
 * module migrations independent (each module numbers its own versions V1, V2, ...).
 * Disable with {@code guidatour.db.migrate=false} (for example when a pipeline runs migrations separately).
 */
@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "guidatour.db.migrate", havingValue = "true", matchIfMissing = true)
public class ModuleMigrations {

    private static final Logger log = LoggerFactory.getLogger(ModuleMigrations.class);

    /** Marker bean: exists once all module schemas are migrated. */
    public record Migrated(List<String> schemas) {
    }

    @Bean
    Migrated moduleMigrationsApplied(DataSource dataSource, List<ModuleSchema> schemas) {
        List<ModuleSchema> ordered = schemas.stream().sorted(Comparator.comparing(ModuleSchema::schema)).toList();
        for (ModuleSchema module : ordered) {
            var result = Flyway.configure()
                .dataSource(dataSource)
                .schemas(module.schema())
                .defaultSchema(module.schema())
                .createSchemas(true)
                .locations(module.migrationLocation())
                .load()
                .migrate();
            log.info("Schema {}: {} migration(s) applied, now at version {}",
                module.schema(), result.migrationsExecuted, result.targetSchemaVersion);
        }
        return new Migrated(ordered.stream().map(ModuleSchema::schema).toList());
    }
}
