package io.github.dayz316.ji.membership.internal.service;

import com.baomidou.mybatisplus.core.MybatisConfiguration;
import com.baomidou.mybatisplus.core.metadata.TableInfoHelper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import io.github.dayz316.ji.identity.api.UserDirectory;
import io.github.dayz316.ji.membership.api.MembershipRedemptionAdministration.CreateBatchInput;
import io.github.dayz316.ji.membership.api.MembershipStatus;
import io.github.dayz316.ji.membership.api.MembershipTier;
import io.github.dayz316.ji.membership.api.MembershipView;
import io.github.dayz316.ji.membership.api.RedemptionCodeStatus;
import io.github.dayz316.ji.membership.internal.entity.RedemptionCode;
import io.github.dayz316.ji.membership.internal.mapper.RedemptionCodeMapper;
import io.github.dayz316.ji.shared.api.ApiProblem;
import org.apache.ibatis.builder.MapperBuilderAssistant;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class MembershipRedemptionServiceTests {
    private static final Instant NOW = Instant.parse("2026-12-11T10:00:00Z");
    private static final Clock CLOCK = Clock.fixed(NOW, ZoneOffset.UTC);

    @BeforeAll
    static void initMybatisLambdaCache() {
        TableInfoHelper.initTableInfo(new MapperBuilderAssistant(new MybatisConfiguration(), ""), RedemptionCode.class);
    }

    @Test
    void createBatchGeneratesHashedMaskedCodesAndValidatesDuration() {
        RedemptionCodeMapper codes = mock(RedemptionCodeMapper.class);
        MembershipService memberships = mock(MembershipService.class);
        UserDirectory users = mock(UserDirectory.class);
        var service = new MembershipRedemptionService(codes, memberships, users, CLOCK);

        UUID actor = UUID.randomUUID();
        var badDirect = assertThrows(ApiProblem.class, () ->
            service.createBatch(actor, new CreateBatchInput(MembershipTier.DIRECT, 30, 1, null, null)));
        assertEquals("INVALID_REDEMPTION_DURATION", badDirect.code);

        var badMember = assertThrows(ApiProblem.class, () ->
            service.createBatch(actor, new CreateBatchInput(MembershipTier.MEMBER, null, 1, null, null)));
        assertEquals("INVALID_REDEMPTION_DURATION", badMember.code);

        var batch = service.createBatch(actor, new CreateBatchInput(
            MembershipTier.MEMBER, 30, 3, NOW.plus(30, ChronoUnit.DAYS), "  promo  "));
        assertEquals(3, batch.items().size());
        for (var item : batch.items()) {
            assertTrue(item.code().matches("[2-9A-Z]{4}-[2-9A-Z]{4}-[2-9A-Z]{4}-[2-9A-Z]{4}"));
            assertTrue(item.codeMask().contains("-****-****-"));
            assertEquals("promo", item.batchNote());
        }
        var captor = ArgumentCaptor.forClass(RedemptionCode.class);
        verify(codes, times(3)).insert(captor.capture());
        List<RedemptionCode> saved = captor.getAllValues();
        for (int i = 0; i < batch.items().size(); i++) {
            assertEquals(batch.items().get(i).code(), saved.get(i).codePlain);
        }
    }

    @Test
    void listReturnsStoredPlaintextAndNullForLegacyCodes() {
        RedemptionCodeMapper codes = mock(RedemptionCodeMapper.class);
        MembershipService memberships = mock(MembershipService.class);
        UserDirectory users = mock(UserDirectory.class);
        var service = new MembershipRedemptionService(codes, memberships, users, CLOCK);

        UUID actor = UUID.randomUUID();
        var stored = new RedemptionCode();
        stored.id = UUID.randomUUID();
        stored.codeMask = "ABCD-****-****-WXYZ";
        stored.codePlain = "ABCD-EFGH-JKMN-WXYZ";
        stored.tier = MembershipTier.MEMBER;
        stored.durationDays = 30;
        stored.status = RedemptionCodeStatus.ACTIVE;
        stored.createdBy = actor;
        stored.createdAt = NOW;

        var legacy = new RedemptionCode();
        legacy.id = UUID.randomUUID();
        legacy.codeMask = "LMNP-****-****-2345";
        legacy.codePlain = null;
        legacy.tier = MembershipTier.PREMIUM;
        legacy.durationDays = 30;
        legacy.status = RedemptionCodeStatus.REDEEMED;
        legacy.createdBy = actor;
        legacy.createdAt = NOW.minus(1, ChronoUnit.DAYS);

        Page<RedemptionCode> page = new Page<>(1, 20);
        page.setRecords(List.of(stored, legacy));
        page.setTotal(2);
        page.setPages(1);
        when(codes.selectPage(any(), any())).thenReturn(page);
        when(users.usernamesFor(Set.of(actor))).thenReturn(Map.of(actor, "admin"));

        var result = service.list(null, null, 0, 20);
        assertEquals(2, result.items().size());
        assertEquals("ABCD-EFGH-JKMN-WXYZ", result.items().get(0).code());
        assertEquals("ABCD-****-****-WXYZ", result.items().get(0).codeMask());
        assertNull(result.items().get(1).code());
        assertEquals("LMNP-****-****-2345", result.items().get(1).codeMask());
    }

    @Test
    void sameTierRenewalPreservesStartsAtAnchorAndExtendsExpiry() {
        UUID userId = UUID.randomUUID();
        RedemptionCodeMapper codes = mock(RedemptionCodeMapper.class);
        MembershipService memberships = mock(MembershipService.class);
        UserDirectory users = mock(UserDirectory.class);
        var service = new MembershipRedemptionService(codes, memberships, users, CLOCK);

        Instant originalStart = NOW.minus(10, ChronoUnit.DAYS);
        Instant originalExpiry = NOW.plus(20, ChronoUnit.DAYS);
        var current = new MembershipView(MembershipTier.MEMBER, MembershipStatus.ACTIVE, MembershipTier.MEMBER,
            originalStart, originalExpiry);
        var renewed = new MembershipView(MembershipTier.MEMBER, MembershipStatus.ACTIVE, MembershipTier.MEMBER,
            originalStart, originalExpiry.plus(30, ChronoUnit.DAYS));

        var code = new RedemptionCode();
        code.id = UUID.randomUUID();
        code.codeMask = "ABCD-****-****-WXYZ";
        code.tier = MembershipTier.MEMBER;
        code.durationDays = 30;
        code.status = RedemptionCodeStatus.ACTIVE;

        when(codes.selectOne(any())).thenReturn(code);
        when(memberships.current(userId)).thenReturn(current, renewed);
        when(codes.update(isNull(), any())).thenReturn(1);

        var result = service.redeem(userId, "abcd-efgh-jkmn-wxyz", false);
        assertEquals(originalStart, result.startsAt());
        assertEquals(originalExpiry.plus(30, ChronoUnit.DAYS), result.expiresAt());

        verify(users).lockExisting(userId);
        verify(memberships).grant(eq(userId), eq(MembershipTier.MEMBER),
            eq(originalStart), eq(originalExpiry.plus(30, ChronoUnit.DAYS)), contains("ABCD-****-****-WXYZ"));
    }

    @Test
    void downgradeIsBlockedAndCrossTrackRequiresConfirmSwitchWithoutConsumingCode() {
        UUID userId = UUID.randomUUID();
        RedemptionCodeMapper codes = mock(RedemptionCodeMapper.class);
        MembershipService memberships = mock(MembershipService.class);
        UserDirectory users = mock(UserDirectory.class);
        var service = new MembershipRedemptionService(codes, memberships, users, CLOCK);

        var goCode = new RedemptionCode();
        goCode.id = UUID.randomUUID();
        goCode.codeMask = "GO11-****-****-2222";
        goCode.tier = MembershipTier.MEMBER;
        goCode.durationDays = 30;
        goCode.status = RedemptionCodeStatus.ACTIVE;

        when(codes.selectOne(any())).thenReturn(goCode);
        when(memberships.current(userId)).thenReturn(new MembershipView(
            MembershipTier.PREMIUM, MembershipStatus.ACTIVE, MembershipTier.PREMIUM,
            NOW.minus(2, ChronoUnit.DAYS), NOW.plus(28, ChronoUnit.DAYS)));

        var downgrade = assertThrows(ApiProblem.class,
            () -> service.redeem(userId, "go11-aaaa-bbbb-2222", false));
        assertEquals(409, downgrade.status);
        assertEquals("REDEMPTION_DOWNGRADE_BLOCKED", downgrade.code);
        verify(codes, never()).update(any(), any());

        var directCode = new RedemptionCode();
        directCode.id = UUID.randomUUID();
        directCode.codeMask = "DIR1-****-****-9999";
        directCode.tier = MembershipTier.DIRECT;
        directCode.durationDays = null;
        directCode.status = RedemptionCodeStatus.ACTIVE;

        when(codes.selectOne(any())).thenReturn(directCode);
        when(memberships.current(userId)).thenReturn(new MembershipView(
            MembershipTier.FREE, MembershipStatus.NONE, null, null, null));

        var needConfirm = assertThrows(ApiProblem.class,
            () -> service.redeem(userId, "dir1-aaaa-bbbb-9999", false));
        assertEquals(409, needConfirm.status);
        assertEquals("REDEMPTION_SWITCH_CONFIRM_REQUIRED", needConfirm.code);
        verify(codes, never()).update(any(), any());

        when(memberships.current(userId)).thenReturn(
            new MembershipView(MembershipTier.FREE, MembershipStatus.NONE, null, null, null),
            new MembershipView(MembershipTier.DIRECT, MembershipStatus.ACTIVE, MembershipTier.DIRECT, NOW, null)
        );
        when(codes.update(isNull(), any())).thenReturn(1);

        var switched = service.redeem(userId, "dir1-aaaa-bbbb-9999", true);
        assertEquals(MembershipTier.DIRECT, switched.tier());
        assertNull(switched.expiresAt());
        verify(memberships).grant(eq(userId), eq(MembershipTier.DIRECT), eq(NOW), isNull(), anyString());
    }

    @Test
    void rejectsUsedRevokedAndExpiredCodes() {
        UUID userId = UUID.randomUUID();
        RedemptionCodeMapper codes = mock(RedemptionCodeMapper.class);
        MembershipService memberships = mock(MembershipService.class);
        UserDirectory users = mock(UserDirectory.class);
        var service = new MembershipRedemptionService(codes, memberships, users, CLOCK);

        var row = new RedemptionCode();
        row.id = UUID.randomUUID();
        row.tier = MembershipTier.MEMBER;
        row.durationDays = 30;

        row.status = RedemptionCodeStatus.REDEEMED;
        when(codes.selectOne(any())).thenReturn(row);
        assertEquals("REDEMPTION_CODE_USED",
            assertThrows(ApiProblem.class, () -> service.redeem(userId, "abcd-efgh-jkmn-pqrs", false)).code);

        row.status = RedemptionCodeStatus.REVOKED;
        assertEquals("REDEMPTION_CODE_REVOKED",
            assertThrows(ApiProblem.class, () -> service.redeem(userId, "abcd-efgh-jkmn-pqrs", false)).code);

        row.status = RedemptionCodeStatus.ACTIVE;
        row.expiresAt = NOW;
        assertEquals("REDEMPTION_CODE_EXPIRED",
            assertThrows(ApiProblem.class, () -> service.redeem(userId, "abcd-efgh-jkmn-pqrs", false)).code);
    }
}
