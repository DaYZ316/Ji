package io.github.dayz316.ji.membership.internal.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.membership.api.MembershipRedemptionAdministration;
import io.github.dayz316.ji.membership.api.MembershipStatus;
import io.github.dayz316.ji.membership.api.MembershipTier;
import io.github.dayz316.ji.membership.api.MembershipView;
import io.github.dayz316.ji.membership.api.RedemptionCodeStatus;
import io.github.dayz316.ji.membership.internal.entity.RedemptionCode;
import io.github.dayz316.ji.membership.internal.mapper.RedemptionCodeMapper;
import io.github.dayz316.ji.shared.api.ApiProblem;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Generates, lists, revokes, and redeems single-use membership redemption codes.
 */
@Service
@Transactional
public class MembershipRedemptionService implements MembershipRedemptionAdministration {
    private static final String ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
    private static final int CODE_LENGTH = 16;
    private static final int MAX_BATCH_COUNT = 50;
    private static final int MAX_DURATION_DAYS = 3650;

    private final RedemptionCodeMapper codes;
    private final MembershipService memberships;
    private final UserDirectory users;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();

    public MembershipRedemptionService(RedemptionCodeMapper codes,
                                       MembershipService memberships,
                                       UserDirectory users,
                                       Clock clock) {
        this.codes = codes;
        this.memberships = memberships;
        this.users = users;
        this.clock = clock;
    }

    @Override
    public CreateBatchResult createBatch(UUID actorId, CreateBatchInput input) {
        if (input == null || input.tier() == null || input.tier() == MembershipTier.FREE) {
            throw new ApiProblem(400, "INVALID_SUBSCRIPTION", "problem.invalidSubscription");
        }
        if (input.count() < 1 || input.count() > MAX_BATCH_COUNT) {
            throw new ApiProblem(400, "VALIDATION_ERROR", "problem.validation");
        }
        if (input.tier() == MembershipTier.DIRECT) {
            if (input.durationDays() != null) {
                throw new ApiProblem(400, "INVALID_REDEMPTION_DURATION", "problem.invalidRedemptionDuration");
            }
        } else if (input.durationDays() == null || input.durationDays() < 1 || input.durationDays() > MAX_DURATION_DAYS) {
            throw new ApiProblem(400, "INVALID_REDEMPTION_DURATION", "problem.invalidRedemptionDuration");
        }
        Instant now = clock.instant();
        if (input.expiresAt() != null && !input.expiresAt().isAfter(now)) {
            throw new ApiProblem(400, "INVALID_SUBSCRIPTION", "problem.invalidSubscription");
        }
        String note = normalizeNote(input.batchNote());
        if (note != null && note.length() > 200) {
            throw new ApiProblem(400, "VALIDATION_ERROR", "problem.validation");
        }

        List<CreatedCode> created = new ArrayList<>(input.count());
        for (int i = 0; i < input.count(); i++) {
            String raw = generateCode();
            String formatted = formatCode(raw);
            String mask = maskCode(raw);
            String hash = sha256Hex(raw);

            var row = new RedemptionCode();
            row.id = UUID.randomUUID();
            row.codeHash = hash;
            row.codeMask = mask;
            row.codePlain = formatted;
            row.tier = input.tier();
            row.durationDays = input.durationDays();
            row.status = RedemptionCodeStatus.ACTIVE;
            row.batchNote = note;
            row.expiresAt = input.expiresAt();
            row.createdBy = actorId;
            row.createdAt = now;
            codes.insert(row);

            created.add(new CreatedCode(row.id, formatted, mask, row.tier, row.durationDays,
                row.expiresAt, row.batchNote, row.createdAt));
        }
        return new CreateBatchResult(List.copyOf(created));
    }

    @Override
    @Transactional(readOnly = true)
    public CodePage list(RedemptionCodeStatus status, MembershipTier tier, int page, int size) {
        if (page < 0 || size < 1 || size > 100 || (long) page * size > Integer.MAX_VALUE) {
            throw new ApiProblem(400, "INVALID_PAGINATION", "problem.invalidPagination");
        }
        var filter = Wrappers.lambdaQuery(RedemptionCode.class)
            .eq(status != null, RedemptionCode::getStatus, status)
            .eq(tier != null, RedemptionCode::getTier, tier)
            .orderByDesc(RedemptionCode::getCreatedAt, RedemptionCode::getId);
        var found = codes.selectPage(new Page<>((long) page + 1, size), filter);
        Set<UUID> userIds = new HashSet<>();
        for (RedemptionCode row : found.getRecords()) {
            if (row.createdBy != null) {
                userIds.add(row.createdBy);
            }
            if (row.redeemedBy != null) {
                userIds.add(row.redeemedBy);
            }
        }
        Map<UUID, String> usernames = users.usernamesFor(userIds);
        List<CodeView> items = found.getRecords().stream()
            .map(row -> new CodeView(
                row.id,
                row.codePlain,
                row.codeMask,
                row.tier,
                row.durationDays,
                row.status,
                row.batchNote,
                row.expiresAt,
                row.createdBy,
                row.createdBy == null ? null : usernames.get(row.createdBy),
                row.createdAt,
                row.redeemedBy,
                row.redeemedBy == null ? null : usernames.get(row.redeemedBy),
                row.redeemedAt,
                row.revokedAt
            ))
            .toList();
        return new CodePage(items, page, size, found.getTotal(), Math.toIntExact(found.getPages()));
    }

    @Override
    public void revoke(UUID codeId) {
        RedemptionCode row = codes.selectOne(Wrappers.lambdaQuery(RedemptionCode.class)
            .eq(RedemptionCode::getId, codeId)
            .last("FOR UPDATE"));
        if (row == null) {
            throw new ApiProblem(404, "REDEMPTION_CODE_NOT_FOUND", "problem.redemptionCodeNotFound");
        }
        if (row.status == RedemptionCodeStatus.REDEEMED) {
            throw new ApiProblem(409, "REDEMPTION_CODE_USED", "problem.redemptionCodeUsed");
        }
        if (row.status == RedemptionCodeStatus.REVOKED) {
            return;
        }
        Instant now = clock.instant();
        codes.update(null, Wrappers.lambdaUpdate(RedemptionCode.class)
            .eq(RedemptionCode::getId, row.id)
            .eq(RedemptionCode::getStatus, RedemptionCodeStatus.ACTIVE)
            .set(RedemptionCode::getStatus, RedemptionCodeStatus.REVOKED)
            .set(RedemptionCode::getRevokedAt, now));
    }

    public MembershipView redeem(UUID userId, String rawCode, boolean confirmSwitch) {
        String normalized = normalizeCode(rawCode);
        String hash = sha256Hex(normalized);
        // Fixed lock order: user row first, then redemption code row.
        users.lockExisting(userId);
        RedemptionCode code = codes.selectOne(Wrappers.lambdaQuery(RedemptionCode.class)
            .eq(RedemptionCode::getCodeHash, hash)
            .last("FOR UPDATE"));
        if (code == null) {
            throw new ApiProblem(400, "REDEMPTION_CODE_INVALID", "problem.redemptionCodeInvalid");
        }
        if (code.status == RedemptionCodeStatus.REDEEMED) {
            throw new ApiProblem(409, "REDEMPTION_CODE_USED", "problem.redemptionCodeUsed");
        }
        if (code.status == RedemptionCodeStatus.REVOKED) {
            throw new ApiProblem(409, "REDEMPTION_CODE_REVOKED", "problem.redemptionCodeRevoked");
        }
        Instant now = clock.instant();
        if (code.expiresAt != null && !now.isBefore(code.expiresAt)) {
            throw new ApiProblem(409, "REDEMPTION_CODE_EXPIRED", "problem.redemptionCodeExpired");
        }

        MembershipView current = memberships.current(userId);
        boolean activeOrScheduled = current.status() == MembershipStatus.ACTIVE
            || current.status() == MembershipStatus.SCHEDULED;
        Instant nextStartsAt;
        Instant nextExpiresAt;

        if (activeOrScheduled && current.subscriptionTier() == code.tier) {
            if (code.tier == MembershipTier.DIRECT) {
                throw new ApiProblem(409, "MEMBERSHIP_ALREADY_DIRECT", "problem.membershipAlreadyDirect");
            }
            if (current.expiresAt() == null) {
                throw new ApiProblem(409, "MEMBERSHIP_ALREADY_PERMANENT", "problem.membershipAlreadyPermanent");
            }
            // Preserve the current startsAt anchor so AiQuotaLedger does not double-grant monthly points.
            nextStartsAt = current.startsAt();
            nextExpiresAt = current.expiresAt().plus(code.durationDays, ChronoUnit.DAYS);
        } else if (activeOrScheduled && current.subscriptionTier() == MembershipTier.PREMIUM
            && code.tier == MembershipTier.MEMBER) {
            throw new ApiProblem(409, "REDEMPTION_DOWNGRADE_BLOCKED", "problem.redemptionDowngradeBlocked");
        } else {
            boolean crossingDirectTrack = (code.tier == MembershipTier.DIRECT && current.tier() != MembershipTier.DIRECT)
                || (current.tier() == MembershipTier.DIRECT && code.tier != MembershipTier.DIRECT);
            if (crossingDirectTrack && !confirmSwitch) {
                throw new ApiProblem(409, "REDEMPTION_SWITCH_CONFIRM_REQUIRED", "problem.redemptionSwitchConfirmRequired");
            }
            nextStartsAt = now;
            nextExpiresAt = code.tier == MembershipTier.DIRECT
                ? null
                : now.plus(code.durationDays, ChronoUnit.DAYS);
        }

        memberships.grant(userId, code.tier, nextStartsAt, nextExpiresAt, "兑换码开通（" + code.codeMask + "）");
        int updated = codes.update(null, Wrappers.lambdaUpdate(RedemptionCode.class)
            .eq(RedemptionCode::getId, code.id)
            .eq(RedemptionCode::getStatus, RedemptionCodeStatus.ACTIVE)
            .set(RedemptionCode::getStatus, RedemptionCodeStatus.REDEEMED)
            .set(RedemptionCode::getRedeemedBy, userId)
            .set(RedemptionCode::getRedeemedAt, now));
        if (updated != 1) {
            throw new ApiProblem(409, "REDEMPTION_CODE_USED", "problem.redemptionCodeUsed");
        }
        return memberships.current(userId);
    }

    static String normalizeCode(String rawCode) {
        if (rawCode == null) {
            throw new ApiProblem(400, "REDEMPTION_CODE_INVALID", "problem.redemptionCodeInvalid");
        }
        String stripped = rawCode.replaceAll("[\\s-]+", "").toUpperCase(Locale.ROOT);
        if (stripped.length() != CODE_LENGTH) {
            throw new ApiProblem(400, "REDEMPTION_CODE_INVALID", "problem.redemptionCodeInvalid");
        }
        for (int i = 0; i < stripped.length(); i++) {
            char ch = stripped.charAt(i);
            boolean alnum = (ch >= 'A' && ch <= 'Z') || (ch >= '0' && ch <= '9');
            if (!alnum) {
                throw new ApiProblem(400, "REDEMPTION_CODE_INVALID", "problem.redemptionCodeInvalid");
            }
        }
        return stripped;
    }

    static String formatCode(String raw16) {
        return raw16.substring(0, 4) + "-" + raw16.substring(4, 8) + "-"
            + raw16.substring(8, 12) + "-" + raw16.substring(12, 16);
    }

    static String maskCode(String raw16) {
        return raw16.substring(0, 4) + "-****-****-" + raw16.substring(12, 16);
    }

    static String sha256Hex(String value) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                .digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }

    private String generateCode() {
        var sb = new StringBuilder(CODE_LENGTH);
        for (int i = 0; i < CODE_LENGTH; i++) {
            sb.append(ALPHABET.charAt(random.nextInt(ALPHABET.length())));
        }
        return sb.toString();
    }

    private static String normalizeNote(String note) {
        if (note == null) {
            return null;
        }
        String trimmed = note.strip();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
