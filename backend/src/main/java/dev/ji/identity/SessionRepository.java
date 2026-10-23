package dev.ji.identity;

import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;
import java.util.*;

public interface SessionRepository extends JpaRepository<LoginSession, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from LoginSession s where s.refreshHash = :hash or s.previousRefreshHash = :hash")
    Optional<LoginSession> lockByRefresh(@Param("hash") String hash);
    List<LoginSession> findByUserIdAndRevokedAtIsNull(UUID userId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from LoginSession s where s.userId = :userId and s.revokedAt is null")
    List<LoginSession> lockActiveByUser(@Param("userId") UUID userId);
}
