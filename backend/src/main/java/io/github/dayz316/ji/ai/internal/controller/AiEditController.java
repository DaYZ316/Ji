package io.github.dayz316.ji.ai.internal.controller;

import io.github.dayz316.ji.ai.internal.service.AiEditModels.ConfirmEditResponse;
import io.github.dayz316.ji.ai.internal.service.AiEditModels.CreateEditRequest;
import io.github.dayz316.ji.ai.internal.service.AiEditModels.EditProposalView;
import io.github.dayz316.ji.ai.internal.service.AiEditModels.RefineEditRequest;
import io.github.dayz316.ji.ai.internal.service.AiEditModels.StopEditResponse;
import io.github.dayz316.ji.ai.internal.service.AiEditService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/ai/edits")
public class AiEditController {
    private final AiEditService edits;

    public AiEditController(AiEditService edits) {
        this.edits = edits;
    }

    @GetMapping("/pending")
    public List<EditProposalView> pending(@AuthenticationPrincipal UUID user) {
        return edits.listPending(user);
    }

    @GetMapping("/{id}")
    public EditProposalView get(@AuthenticationPrincipal UUID user, @PathVariable UUID id) {
        return edits.get(user, id);
    }

    @PostMapping
    public ResponseEntity<EditProposalView> create(@AuthenticationPrincipal UUID user,
                                                   @Valid @RequestBody CreateEditRequest request) {
        return ResponseEntity.accepted().body(edits.submit(user, request));
    }

    @PostMapping("/{id}/refine")
    public ResponseEntity<EditProposalView> refine(@AuthenticationPrincipal UUID user,
                                                   @PathVariable UUID id,
                                                   @Valid @RequestBody RefineEditRequest request) {
        return ResponseEntity.accepted().body(edits.refine(user, id, request));
    }

    @PostMapping("/{id}/rebase")
    public ResponseEntity<EditProposalView> rebase(@AuthenticationPrincipal UUID user,
                                                   @PathVariable UUID id) {
        return ResponseEntity.accepted().body(edits.rebase(user, id));
    }

    @PostMapping("/{id}/confirm")
    public ConfirmEditResponse confirm(@AuthenticationPrincipal UUID user, @PathVariable UUID id) {
        return edits.confirm(user, id);
    }

    @PostMapping("/{id}/stop")
    public StopEditResponse stop(@AuthenticationPrincipal UUID user, @PathVariable UUID id) {
        return edits.stop(user, id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void discard(@AuthenticationPrincipal UUID user, @PathVariable UUID id) {
        edits.discard(user, id);
    }
}
