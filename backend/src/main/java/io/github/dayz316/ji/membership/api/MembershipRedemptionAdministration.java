package io.github.dayz316.ji.membership.api;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Administrative management of membership redemption codes.
 */
public interface MembershipRedemptionAdministration {
    CreateBatchResult createBatch(UUID actorId, CreateBatchInput input);

    CodePage list(RedemptionCodeStatus status, MembershipTier tier, int page, int size);

    void revoke(UUID codeId);

    record CreateBatchInput(MembershipTier tier, Integer durationDays, int count, Instant expiresAt, String batchNote) {
    }

    record CreatedCode(UUID id, String code, String codeMask, MembershipTier tier, Integer durationDays,
                       Instant expiresAt, String batchNote, Instant createdAt) {
    }

    record CreateBatchResult(List<CreatedCode> items) {
    }

    record CodeView(UUID id, String code, String codeMask, MembershipTier tier, Integer durationDays,
                    RedemptionCodeStatus status, String batchNote, Instant expiresAt,
                    UUID createdBy, String createdByUsername, Instant createdAt,
                    UUID redeemedBy, String redeemedByUsername, Instant redeemedAt, Instant revokedAt) {
    }

    record CodePage(List<CodeView> items, int page, int size, long totalElements, int totalPages) {
    }
}
