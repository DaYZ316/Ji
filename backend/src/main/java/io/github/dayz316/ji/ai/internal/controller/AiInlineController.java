package io.github.dayz316.ji.ai.internal.controller;

import io.github.dayz316.ji.ai.internal.service.AiInlineModels.MealLogAcceptedResponse;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.MealParseRequest;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.MealParseResponse;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.MealRefineRequest;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.MealRefineResponse;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.PendingMealLogsResponse;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.ProgramDraftRequest;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.ProgramDraftResponse;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.SetAdjustmentRequest;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.SetAdjustmentResponse;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.SubstituteRequest;
import io.github.dayz316.ji.ai.internal.service.AiInlineModels.SubstituteResponse;
import io.github.dayz316.ji.ai.internal.service.AiInlineService;
import io.github.dayz316.ji.ai.internal.service.AiMealLogService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/ai/inline")
public class AiInlineController {
    private final AiInlineService inline;
    private final AiMealLogService mealLogs;

    public AiInlineController(AiInlineService inline, AiMealLogService mealLogs) {
        this.inline = inline;
        this.mealLogs = mealLogs;
    }

    @PostMapping("/exercise-substitutes")
    public SubstituteResponse exerciseSubstitutes(@AuthenticationPrincipal UUID user,
                                                    @Valid @RequestBody SubstituteRequest request) {
        return inline.exerciseSubstitutes(user, request);
    }

    @PostMapping("/set-adjustment")
    public SetAdjustmentResponse setAdjustment(@AuthenticationPrincipal UUID user,
                                               @Valid @RequestBody SetAdjustmentRequest request) {
        return inline.setAdjustment(user, request);
    }

    @PostMapping("/meal-parse")
    public MealParseResponse mealParse(@AuthenticationPrincipal UUID user,
                                       @Valid @RequestBody MealParseRequest request) {
        return inline.mealParse(user, request);
    }

    @PostMapping("/meal-refine")
    public MealRefineResponse mealRefine(@AuthenticationPrincipal UUID user,
                                         @Valid @RequestBody MealRefineRequest request) {
        return inline.mealRefine(user, request);
    }

    @PostMapping("/meal-logs")
    public ResponseEntity<MealLogAcceptedResponse> submitMealLog(@AuthenticationPrincipal UUID user,
                                                                 @Valid @RequestBody MealParseRequest request) {
        return ResponseEntity.accepted().body(mealLogs.submit(user, request));
    }

    @GetMapping("/meal-logs/pending")
    public PendingMealLogsResponse pendingMealLogs(@AuthenticationPrincipal UUID user,
                                                   @RequestParam(required = false) LocalDate date) {
        return mealLogs.pending(user, date);
    }

    @PostMapping("/program-draft")
    public ProgramDraftResponse programDraft(@AuthenticationPrincipal UUID user,
                                             @Valid @RequestBody ProgramDraftRequest request) {
        return inline.programDraft(user, request);
    }
}
