package io.github.dayz316.ji.ai.internal.controller;

import io.github.dayz316.ji.ai.internal.service.AiPointRedemptionService;
import io.github.dayz316.ji.ai.internal.service.AiQuotaService;
import io.github.dayz316.ji.ai.internal.service.AiService;
import io.github.dayz316.ji.ai.internal.service.AiUsageService;
import io.github.dayz316.ji.shared.api.ApiProblem;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

import static io.github.dayz316.ji.ai.internal.service.AiModels.*;

@RestController
@RequestMapping("/api/v1/ai")
public class AiController {
    private final AiService ai;
    private final AiUsageService usage;
    private final AiQuotaService quotas;
    private final AiPointRedemptionService pointCodes;

    public AiController(AiService ai, AiUsageService usage, AiQuotaService quotas,
                        AiPointRedemptionService pointCodes) {
        this.ai = ai;
        this.usage = usage;
        this.quotas = quotas;
        this.pointCodes = pointCodes;
    }

    @GetMapping("/settings")
    public Settings settings(@AuthenticationPrincipal UUID user) {
        return ai.settings(user);
    }

    @GetMapping("/plan")
    public Plan plan(@AuthenticationPrincipal UUID user) {
        return ai.plan(user);
    }

    @PostMapping("/daily-bonus/claim")
    public DailyBonusClaim claimDailyBonus(@AuthenticationPrincipal UUID user) {
        return ai.claimDailyBonus(user);
    }

    @GetMapping("/points")
    public PointsLedger points(@AuthenticationPrincipal UUID user) {
        return ai.pointsLedger(user);
    }

    @PostMapping("/points/redeem")
    public PointRedemptionResult redeemPoints(@AuthenticationPrincipal UUID user,
                                              @Valid @RequestBody RedeemPointsRequest body) {
        return pointCodes.redeem(user, body.code());
    }

    public record RedeemPointsRequest(
        @NotBlank(message = "{validation.required}") @Size(max = 64, message = "{validation.textLength}") String code
    ) {
    }

    @PostMapping("/connections")
    @ResponseStatus(HttpStatus.CREATED)
    public Connection create(@AuthenticationPrincipal UUID user, @Valid @RequestBody Input input) {
        return ai.save(user, null, input);
    }

    @PutMapping("/connections/{id}")
    public Connection update(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @Valid @RequestBody Input input) {
        return ai.save(user, id, input);
    }

    @DeleteMapping("/connections/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal UUID user, @PathVariable UUID id) {
        ai.delete(user, id);
    }

    @PostMapping("/connections/{id}/icon")
    public Icon icon(@AuthenticationPrincipal UUID user, @PathVariable UUID id) {
        return ai.refreshIcon(user, id);
    }

    @PutMapping("/selection")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void select(@AuthenticationPrincipal UUID user, @Valid @RequestBody Selection input) {
        ai.select(user, input);
    }

    @PostMapping("/models")
    public List<String> models(@AuthenticationPrincipal UUID user, @Valid @RequestBody Target target) {
        return ai.models(user, target);
    }

    @PostMapping("/models/preview")
    public ModelPreview preview(@AuthenticationPrincipal UUID user, @Valid @RequestBody PreviewInput input) {
        return ai.preview(user, input);
    }

    @PostMapping("/checks")
    public Check check(@AuthenticationPrincipal UUID user, @Valid @RequestBody Target target) {
        return ai.check(user, target);
    }

    @GetMapping("/usage")
    public List<Usage> usage(@AuthenticationPrincipal UUID user) {
        return ai.usage(user);
    }

    @GetMapping("/usage/summary")
    public UsageSummary usageSummary(@AuthenticationPrincipal UUID user,
                                     @RequestParam(defaultValue = "TODAY") String period) {
        try {
            return usage.summary(user, UsagePeriod.parse(period));
        } catch (IllegalArgumentException e) {
            throw new ApiProblem(400, "AI_INVALID", "problem.ai.AI_INVALID");
        }
    }

    @GetMapping("/connections/{id}/quota")
    public QuotaView quota(@AuthenticationPrincipal UUID user, @PathVariable UUID id,
                           @RequestParam(defaultValue = "false") boolean refresh) {
        return quotas.view(user, id, refresh);
    }
}
