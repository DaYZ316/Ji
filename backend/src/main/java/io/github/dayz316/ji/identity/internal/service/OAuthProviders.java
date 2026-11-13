package io.github.dayz316.ji.identity.internal.service;

import io.github.dayz316.ji.shared.api.ApiProblem;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class OAuthProviders {
    private final Map<String, OAuthProvider> providers = new LinkedHashMap<>();

    public OAuthProviders(List<OAuthProvider> adapters) {
        for (var adapter : adapters) {
            if (!adapter.id().matches("[a-z][a-z0-9_-]{0,63}") || providers.putIfAbsent(adapter.id(), adapter) != null) {
                throw new IllegalStateException("OAuth provider IDs must be valid and unique");
            }
        }
    }

    public OAuthProvider require(String id) {
        var adapter = providers.get(id);
        if (adapter == null || !adapter.configured()) {
            throw new ApiProblem(503, "OAUTH_PROVIDER_UNAVAILABLE", "problem.oauthProviderUnavailable");
        }
        return adapter;
    }

    public String name(String id) {
        return providers.containsKey(id) ? providers.get(id).displayName() : id;
    }

    public List<ProviderView> available() {
        return providers.values().stream().filter(OAuthProvider::configured)
            .map(p -> new ProviderView(p.id(), p.displayName())).toList();
    }

    public record ProviderView(String id, String displayName) {
    }
}
