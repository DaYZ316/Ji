package io.github.dayz316.ji.ai.internal.controller;
import io.github.dayz316.ji.ai.internal.service.AiService;
import static io.github.dayz316.ji.ai.internal.service.AiModels.*;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;
import java.util.*;
@RestController
@RequestMapping("/api/v1/ai")
public class AiController {
    private final AiService ai;
    public AiController(AiService ai) { this.ai=ai; }
    @GetMapping("/settings") public Settings settings(@AuthenticationPrincipal UUID user) { return ai.settings(user); }
    @PostMapping("/connections") @ResponseStatus(HttpStatus.CREATED)
    public Connection create(@AuthenticationPrincipal UUID user,@Valid @RequestBody Input input) { return ai.save(user,null,input); }
    @PutMapping("/connections/{id}")
    public Connection update(@AuthenticationPrincipal UUID user,@PathVariable UUID id,@Valid @RequestBody Input input) { return ai.save(user,id,input); }
    @DeleteMapping("/connections/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal UUID user,@PathVariable UUID id) { ai.delete(user,id); }
    @PostMapping("/connections/{id}/icon") public Icon icon(@AuthenticationPrincipal UUID user,@PathVariable UUID id) { return ai.refreshIcon(user,id); }
    @PutMapping("/selection") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void select(@AuthenticationPrincipal UUID user,@Valid @RequestBody Selection input) { ai.select(user,input); }
    @PostMapping("/models") public List<String> models(@AuthenticationPrincipal UUID user,@Valid @RequestBody Target target) { return ai.models(user,target); }
    @PostMapping("/models/preview") public ModelPreview preview(@AuthenticationPrincipal UUID user,@Valid @RequestBody PreviewInput input) { return ai.preview(user,input); }
    @PostMapping("/checks") public Check check(@AuthenticationPrincipal UUID user,@Valid @RequestBody Target target) { return ai.check(user,target); }
    @GetMapping("/usage") public List<Usage> usage(@AuthenticationPrincipal UUID user) { return ai.usage(user); }
}
