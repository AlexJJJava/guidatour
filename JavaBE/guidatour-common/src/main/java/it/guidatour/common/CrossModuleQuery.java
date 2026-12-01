package it.guidatour.common;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Marks a read-only query that joins tables owned by other modules.
 * <p>
 * Allowed only in phase 1, while all module schemas live on the same database instance.
 * When a module becomes a separate service, every query marked with its name must be rewritten
 * (API composition or a local projection fed by events): search for this annotation to find them.
 */
@Documented
@Retention(RetentionPolicy.RUNTIME)
@Target({ ElementType.METHOD, ElementType.TYPE })
public @interface CrossModuleQuery {

    /** Modules whose tables are read, for example {@code "tours"}. */
    String[] value();

    /** What the query should become in phase 2. */
    String phase2() default "";
}
