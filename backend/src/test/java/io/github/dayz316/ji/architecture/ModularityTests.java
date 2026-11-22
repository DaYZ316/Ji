package io.github.dayz316.ji.architecture;

import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import io.github.dayz316.ji.JiApplication;
import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModules;
import org.springframework.modulith.core.Violations;

import java.util.Set;
import java.util.stream.Collectors;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static org.junit.jupiter.api.Assertions.*;

class ModularityTests {
    @Test
    void productionPackagesFollowNamingAndLayerConventions() {
        var types = new ClassFileImporter().withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages(JiApplication.class.getPackageName());
        types.forEach(type -> assertTrue(type.getPackageName().matches("[a-z][a-z0-9]*(\\.[a-z][a-z0-9]*)*"),
            type.getName()));
        classes().that().areAnnotatedWith(org.springframework.web.bind.annotation.RestController.class)
            .should().resideInAPackage("..internal.controller").check(types);
        classes().that().areAnnotatedWith(org.apache.ibatis.annotations.Mapper.class)
            .should().resideInAPackage("..internal.mapper").check(types);
        classes().that().areAnnotatedWith(com.baomidou.mybatisplus.annotation.TableName.class)
            .should().resideInAPackage("..internal.entity").check(types);
        classes().that().areAnnotatedWith(org.springframework.context.annotation.Configuration.class)
            .should().resideInAPackage("..internal.config").check(types);
        noClasses().that().areAnnotatedWith(org.springframework.web.bind.annotation.RestController.class)
            .should().dependOnClassesThat().areAnnotatedWith(org.apache.ibatis.annotations.Mapper.class).check(types);
        noClasses().that().resideInAPackage("..internal.service")
            .should().accessClassesThat().haveFullyQualifiedName("java.util.concurrent.Executors").check(types);
        noClasses().that().resideInAPackage("..internal.service")
            .should().accessClassesThat().haveFullyQualifiedName("org.springframework.core.env.Environment").check(types);
    }

    @Test
    void productionModulesAreClosedAcyclicAndUseOnlyDeclaredApis() {
        var modules = ApplicationModules.of(JiApplication.class);
        assertEquals(Set.of("identity", "membership", "administration", "shared", "training", "nutrition", "ai"),
            modules.stream().map(m -> m.getIdentifier().toString()).collect(Collectors.toSet()));
        modules.forEach(module -> assertFalse(module.isOpen(), module.getIdentifier().toString()));
        modules.verify();
    }

    @Test
    void rejectsAccessToAnotherModulesInternals() {
        var modules = ApplicationModules.of(io.github.dayz316.modularityfixtures.hidden.FixtureApplication.class, (ImportOption) location -> true);
        var failure = assertThrows(Violations.class, modules::verify);
        assertTrue(failure.getMessage().contains("non-exposed type"), failure.getMessage());
    }

    @Test
    void rejectsCyclesBetweenModules() {
        var modules = ApplicationModules.of(io.github.dayz316.modularityfixtures.cycle.FixtureApplication.class, (ImportOption) location -> true);
        var failure = assertThrows(Violations.class, modules::verify);
        assertTrue(failure.getMessage().contains("Cycle detected"), failure.getMessage());
    }

    @Test
    void rejectsUndeclaredDependenciesEvenWhenTheirTypesArePublic() {
        var modules = ApplicationModules.of(io.github.dayz316.modularityfixtures.undeclared.FixtureApplication.class, (ImportOption) location -> true);
        assertThrows(Violations.class, modules::verify);
    }
}
