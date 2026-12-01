package it.guidatour.common.db;

import java.util.regex.Pattern;

/**
 * Database schema owned by one module. Each module declares one as a bean.
 * <p>
 * Migrations live in {@code classpath:db/migration/<schema>} inside the module jar and are applied
 * with their own Flyway history table in that schema, so the module can later move to its own database
 * without touching the other modules' migrations.
 *
 * @param schema schema name, for example {@code gt_users} (on MySQL a schema is a database)
 */
public record ModuleSchema(String schema) {

    private static final Pattern VALID = Pattern.compile("gt_[a-z][a-z0-9_]{1,40}");

    public ModuleSchema {
        if (!VALID.matcher(schema).matches()) {
            throw new IllegalArgumentException("Invalid module schema name: " + schema);
        }
    }

    public String migrationLocation() {
        return "classpath:db/migration/" + schema;
    }
}
