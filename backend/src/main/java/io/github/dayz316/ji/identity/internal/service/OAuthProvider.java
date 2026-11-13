package io.github.dayz316.ji.identity.internal.service;

public interface OAuthProvider {
    String id();

    String displayName();

    boolean configured();

    default boolean supportsLocalCallback() {
        return false;
    }

    String authorizationUrl(String state, String verifier);

    ExternalIdentity exchange(String code, String verifier);

    default String authorizationUrl(String state, String verifier, boolean localCallback) {
        return authorizationUrl(state, verifier);
    }

    default ExternalIdentity exchange(String code, String verifier, boolean localCallback) {
        return exchange(code, verifier);
    }

    record ExternalIdentity(String subject, String displayName, String profileName, String avatarUrl, String profileUrl,
                            String email) {
        public ExternalIdentity(String subject, String displayName, String profileName, String avatarUrl, String profileUrl) {
            this(subject, displayName, profileName, avatarUrl, profileUrl, null);
        }

        public ExternalIdentity(String subject, String displayName) {
            this(subject, displayName, null, null, null, null);
        }

        public ExternalIdentity {
            if (subject == null || subject.isBlank() || subject.length() > 512
                || displayName == null || displayName.isBlank() || displayName.length() > 128) {
                throw new io.github.dayz316.ji.shared.api.ApiProblem(502, "OAUTH_PROVIDER_FAILED", "problem.oauthProviderFailed");
            }
        }
    }
}
