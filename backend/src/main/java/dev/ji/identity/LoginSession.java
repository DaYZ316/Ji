package dev.ji.identity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "login_session")
public class LoginSession {
    @Id public UUID id;
    @Column(name = "user_id", nullable = false) public UUID userId;
    @Column(name = "refresh_hash", nullable = false, unique = true) public String refreshHash;
    @Column(name = "previous_refresh_hash", unique = true) public String previousRefreshHash;
    @Column(name = "created_at", nullable = false) public Instant createdAt;
    @Column(name = "expires_at", nullable = false) public Instant expiresAt;
    @Column(name = "revoked_at") public Instant revokedAt;
    @Version public long version;
}
