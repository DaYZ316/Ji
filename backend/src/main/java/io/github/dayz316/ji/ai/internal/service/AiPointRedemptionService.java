package io.github.dayz316.ji.ai.internal.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import io.github.dayz316.ji.ai.internal.entity.AiPointRedemptionCode;
import io.github.dayz316.ji.ai.internal.mapper.AiPointRedemptionCodeMapper;
import io.github.dayz316.ji.ai.internal.service.AiModels.CreatePointCodeBatchInput;
import io.github.dayz316.ji.ai.internal.service.AiModels.CreatePointCodeBatchResult;
import io.github.dayz316.ji.ai.internal.service.AiModels.CreatedPointCode;
import io.github.dayz316.ji.ai.internal.service.AiModels.PointCodePage;
import io.github.dayz316.ji.ai.internal.service.AiModels.PointCodeStatus;
import io.github.dayz316.ji.ai.internal.service.AiModels.PointCodeView;
import io.github.dayz316.ji.ai.internal.service.AiModels.PointRedemptionResult;
import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.shared.api.ApiProblem;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Generates, lists, revokes, and redeems single-use AI credit top-up codes.
 */
@Service
@Transactional
public class AiPointRedemptionService {
    private static final String ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
    private static final int CODE_LENGTH = 16;
    private static final int MAX_BATCH_COUNT = 50;
    private static final long MIN_POINTS = 100L;
    private static final long MAX_POINTS = 1_000_000L;

    private final AiPointRedemptionCodeMapper codes;
    private final AiQuotaLedger ledger;
    private final AiAccess access;
    private final UserDirectory users;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();

    public AiPointRedemptionService(AiPointRedemptionCodeMapper codes,
                                    AiQuotaLedger ledger,
                                    AiAccess access,
                                    UserDirectory users,
                                    Clock clock) {
        this.codes = codes;
        this.ledger = ledger;
        this.access = access;
        this.users = users;
        this.clock = clock;
    }

    public CreatePointCodeBatchResult createBatch(UUID actorId, CreatePointCodeBatchInput input) {
        if (input == null || input.points() < MIN_POINTS || input.points() > MAX_POINTS) {
            throw new ApiProblem(400, "INVALID_POINT_PACK_AMOUNT", "problem.invalidPointPackAmount");
        }
        if (input.count() < 1 || input.count() > MAX_BATCH_COUNT) {
            throw new ApiProblem(400, "VALIDATION_ERROR", "problem.validation");
        }
        Instant now = clock.instant();
        if (input.expiresAt() != null && !input.expiresAt().isAfter(now)) {
            throw new ApiProblem(400, "VALIDATION_ERROR", "problem.validation");
        }
        String note = normalizeNote(input.batchNote());
        if (note != null && note.length() > 200) {
            throw new ApiProblem(400, "VALIDATION_ERROR", "problem.validation");
        }

        List<CreatedPointCode> created = new ArrayList<>(input.count());
        for (int i = 0; i < input.count(); i++) {
            String raw = generateCode();
            String formatted = formatCode(raw);
            String mask = maskCode(raw);
            String hash = sha256Hex(raw);

            var row = new AiPointRedemptionCode();
            row.id = UUID.randomUUID();
            row.codeHash = hash;
            row.codeMask = mask;
            row.codePlain = formatted;
            row.points = input.points();
            row.status = PointCodeStatus.ACTIVE;
            row.batchNote = note;
            row.expiresAt = input.expiresAt();
            row.createdBy = actorId;
            row.createdAt = now;
            codes.insert(row);

            created.add(new CreatedPointCode(row.id, formatted, mask, row.points,
                row.expiresAt, row.batchNote, row.createdAt));
        }
        return new CreatePointCodeBatchResult(List.copyOf(created));
    }

    @Transactional(readOnly = true)
    public PointCodePage list(PointCodeStatus status, int page, int size) {
        if (page < 0 || size < 1 || size > 100 || (long) page * size > Integer.MAX_VALUE) {
            throw new ApiProblem(400, "INVALID_PAGINATION", "problem.invalidPagination");
        }
        var filter = Wrappers.lambdaQuery(AiPointRedemptionCode.class)
            .eq(status != null, AiPointRedemptionCode::getStatus, status)
            .orderByDesc(AiPointRedemptionCode::getCreatedAt, AiPointRedemptionCode::getId);
        var found = codes.selectPage(new Page<>((long) page + 1, size), filter);
        Set<UUID> userIds = new HashSet<>();
        for (AiPointRedemptionCode row : found.getRecords()) {
            if (row.createdBy != null) {
                userIds.add(row.createdBy);
            }
            if (row.redeemedBy != null) {
                userIds.add(row.redeemedBy);
            }
        }
        Map<UUID, String> usernames = users.usernamesFor(userIds);
        List<PointCodeView> items = found.getRecords().stream()
            .map(row -> new PointCodeView(
                row.id,
                row.codePlain,
                row.codeMask,
                row.points,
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
        return new PointCodePage(items, page, size, found.getTotal(), Math.toIntExact(found.getPages()));
    }

    public void revoke(UUID codeId) {
        AiPointRedemptionCode row = codes.selectOne(Wrappers.lambdaQuery(AiPointRedemptionCode.class)
            .eq(AiPointRedemptionCode::getId, codeId)
            .last("FOR UPDATE"));
        if (row == null) {
            throw new ApiProblem(404, "REDEMPTION_CODE_NOT_FOUND", "problem.redemptionCodeNotFound");
        }
        if (row.status == PointCodeStatus.REDEEMED) {
            throw new ApiProblem(409, "REDEMPTION_CODE_USED", "problem.redemptionCodeUsed");
        }
        if (row.status == PointCodeStatus.REVOKED) {
            return;
        }
        Instant now = clock.instant();
        codes.update(null, Wrappers.lambdaUpdate(AiPointRedemptionCode.class)
            .eq(AiPointRedemptionCode::getId, row.id)
            .eq(AiPointRedemptionCode::getStatus, PointCodeStatus.ACTIVE)
            .set(AiPointRedemptionCode::getStatus, PointCodeStatus.REVOKED)
            .set(AiPointRedemptionCode::getRevokedAt, now));
    }

    public PointRedemptionResult redeem(UUID userId, String rawCode) {
        String normalized = normalizeCode(rawCode);
        String hash = sha256Hex(normalized);
        // Fixed lock order: user row first, then redemption code row.
        users.lockExisting(userId);
        if (access.admin(userId)) {
            throw new ApiProblem(403, "AI_POINTS_REDEEM_UNAVAILABLE", "problem.ai.AI_POINTS_REDEEM_UNAVAILABLE");
        }
        AiPointRedemptionCode code = codes.selectOne(Wrappers.lambdaQuery(AiPointRedemptionCode.class)
            .eq(AiPointRedemptionCode::getCodeHash, hash)
            .last("FOR UPDATE"));
        if (code == null) {
            throw new ApiProblem(400, "REDEMPTION_CODE_INVALID", "problem.redemptionCodeInvalid");
        }
        if (code.status == PointCodeStatus.REDEEMED) {
            throw new ApiProblem(409, "REDEMPTION_CODE_USED", "problem.redemptionCodeUsed");
        }
        if (code.status == PointCodeStatus.REVOKED) {
            throw new ApiProblem(409, "REDEMPTION_CODE_REVOKED", "problem.redemptionCodeRevoked");
        }
        Instant now = clock.instant();
        if (code.expiresAt != null && !now.isBefore(code.expiresAt)) {
            throw new ApiProblem(409, "REDEMPTION_CODE_EXPIRED", "problem.redemptionCodeExpired");
        }

        int updated = codes.update(null, Wrappers.lambdaUpdate(AiPointRedemptionCode.class)
            .eq(AiPointRedemptionCode::getId, code.id)
            .eq(AiPointRedemptionCode::getStatus, PointCodeStatus.ACTIVE)
            .set(AiPointRedemptionCode::getStatus, PointCodeStatus.REDEEMED)
            .set(AiPointRedemptionCode::getRedeemedBy, userId)
            .set(AiPointRedemptionCode::getRedeemedAt, now));
        if (updated != 1) {
            throw new ApiProblem(409, "REDEMPTION_CODE_USED", "problem.redemptionCodeUsed");
        }

        ledger.grantTopupPackLocked(userId, code.id, code.codeMask, code.points, now);
        return new PointRedemptionResult(code.points, code.codeMask, ledger.planLocked(userId));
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
