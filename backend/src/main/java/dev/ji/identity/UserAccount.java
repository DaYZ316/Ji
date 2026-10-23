package dev.ji.identity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "app_user")
public class UserAccount {
    @Id public UUID id;
    @Column(nullable = false) public String username;
    @Column(name = "normalized_username", nullable = false, unique = true) public String normalizedUsername;
    @Column(name = "password_hash", nullable = false) public String passwordHash;
    @Column(name = "created_at", nullable = false) public Instant createdAt;
    @Column(name = "failed_attempts", nullable = false) public int failedAttempts;
    @Column(name = "locked_until") public Instant lockedUntil;
}
