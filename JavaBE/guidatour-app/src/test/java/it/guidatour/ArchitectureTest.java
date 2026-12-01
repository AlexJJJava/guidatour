package it.guidatour;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.library.dependencies.SlicesRuleDefinition.slices;

import java.util.List;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;

/**
 * Module boundaries that make the phase-2 split possible. If one of these fails, fix the design,
 * do not relax the rule.
 */
@AnalyzeClasses(packages = "it.guidatour", importOptions = ImportOption.DoNotIncludeTests.class)
class ArchitectureTest {

    private static final List<String> MODULES =
        List.of("users", "auth", "tours", "bookings", "assignments", "notifications", "publicsite", "admin");

    /** Other modules may use {@code it.guidatour.<module>.api} only, never {@code .internal}. */
    @ArchTest
    static void internalPackagesArePrivateToTheirModule(JavaClasses classes) {
        for (String module : MODULES) {
            noClasses().that().resideOutsideOfPackage("it.guidatour." + module + "..")
                .should().dependOnClassesThat().resideInAPackage("it.guidatour." + module + ".internal..")
                .allowEmptyShould(true)
                .check(classes);
        }
    }

    /** Dependencies between modules go in one direction only. */
    @ArchTest
    static final ArchRule modulesHaveNoCycles = slices().matching("it.guidatour.(*)..").should().beFreeOfCycles();

    /** The shared kernel knows nothing about business modules. */
    @ArchTest
    static final ArchRule commonDependsOnNoModule = noClasses().that().resideInAPackage("it.guidatour.common..")
        .should().dependOnClassesThat().resideInAnyPackage(MODULES.stream().map(m -> "it.guidatour." + m + "..").toArray(String[]::new));
}
