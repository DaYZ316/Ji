package dev.ji.membership;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;

public interface SubscriptionRepository extends JpaRepository<Subscription, UUID> {
    Optional<Subscription> findByUserIdAndRevokedAtIsNull(UUID userId);
    Optional<Subscription> findFirstByUserIdOrderByCreatedAtDesc(UUID userId);
}
