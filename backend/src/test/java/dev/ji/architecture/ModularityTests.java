package dev.ji.architecture;

import dev.ji.JiApplication;
import com.tngtech.archunit.core.importer.ImportOption;
import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModules;
import org.springframework.modulith.core.Violations;

import java.util.Set;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.*;

class ModularityTests {
    @Test
    void productionModulesAreClosedAcyclicAndUseOnlyDeclaredApis() {
        var modules = ApplicationModules.of(JiApplication.class);
        assertEquals(Set.of("identity", "membership", "administration", "shared"),
            modules.stream().map(m -> m.getIdentifier().toString()).collect(Collectors.toSet()));
        modules.forEach(module -> assertFalse(module.isOpen(), module.getIdentifier().toString()));
        modules.verify();
    }

    @Test
    void rejectsAccessToAnotherModulesInternals() {
        var modules = ApplicationModules.of(modularityfixtures.hidden.FixtureApplication.class, (ImportOption) location -> true);
        var failure = assertThrows(Violations.class, modules::verify);
        assertTrue(failure.getMessage().contains("non-exposed type"), failure.getMessage());
    }

    @Test
    void rejectsCyclesBetweenModules() {
        var modules = ApplicationModules.of(modularityfixtures.cycle.FixtureApplication.class, (ImportOption) location -> true);
        var failure = assertThrows(Violations.class, modules::verify);
        assertTrue(failure.getMessage().contains("Cycle detected"), failure.getMessage());
    }

    @Test
    void rejectsUndeclaredDependenciesEvenWhenTheirTypesArePublic() {
        var modules = ApplicationModules.of(modularityfixtures.undeclared.FixtureApplication.class, (ImportOption) location -> true);
        assertThrows(Violations.class, modules::verify);
    }
}
