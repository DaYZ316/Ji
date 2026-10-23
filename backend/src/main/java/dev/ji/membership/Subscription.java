package dev.ji.membership;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "membership_subscription")
public class Subscription {
    @Id public UUID id;
    @Column(name="user_id", nullable=false) public UUID userId;
    @Enumerated(EnumType.STRING) @Column(nullable=false) public MembershipTier tier;
    @Column(name="starts_at", nullable=false) public Instant startsAt;
    @Column(name="expires_at") public Instant expiresAt;
    @Column(name="revoked_at") public Instant revokedAt;
    @Column(name="created_at", nullable=false) public Instant createdAt;
    @Column(nullable=false) public String reason;
    @Column(name="revocation_reason") public String revocationReason;
}
