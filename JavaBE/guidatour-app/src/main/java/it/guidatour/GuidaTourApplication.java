package it.guidatour;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.web.servlet.support.SpringBootServletInitializer;

/**
 * Entry point of the GuidaTour backend (phase 1: modular monolith).
 * <p>
 * Each functional module is its own Maven module and jar ({@code guidatour-users}, {@code guidatour-auth}, ...)
 * under {@code it.guidatour.<module>}; this module only assembles them into one WAR. Modules depend on each
 * other in one direction (identity &lt;- offer &lt;- demand/collaboration) and only through their {@code api}
 * packages, so each one can later become a separate service.
 * <p>
 * Extends {@link SpringBootServletInitializer} so the WAR can also be deployed on an external Tomcat.
 */
@SpringBootApplication
public class GuidaTourApplication extends SpringBootServletInitializer {

    public static void main(String[] args) {
        SpringApplication.run(GuidaTourApplication.class, args);
    }

    @Override
    protected SpringApplicationBuilder configure(SpringApplicationBuilder builder) {
        return builder.sources(GuidaTourApplication.class);
    }
}
