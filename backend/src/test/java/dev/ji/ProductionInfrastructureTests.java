package dev.ji;

import org.junit.jupiter.api.Test;
import org.springframework.test.context.ActiveProfiles;

import static org.junit.jupiter.api.Assertions.assertEquals;

@ActiveProfiles("prod")
class ProductionInfrastructureTests extends InfrastructureTestSupport {

    @Test
    void productionKeepsDocumentationAndOtherActuatorEndpointsPrivate() throws Exception {
        for (String path : new String[]{"/v3/api-docs", "/swagger-ui/index.html",
                "/swagger-ui.html", "/actuator/env", "/actuator/health/readiness"}) {
            assertEquals(401, get(path).statusCode(), path);
        }
        assertEquals(200, get("/actuator/health").statusCode());
        assertEquals(200, get("/actuator/health/liveness").statusCode());
    }
}
