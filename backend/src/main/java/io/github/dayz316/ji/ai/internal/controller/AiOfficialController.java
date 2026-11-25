package io.github.dayz316.ji.ai.internal.controller;

import io.github.dayz316.ji.ai.internal.service.AiOfficialChannels;
import io.github.dayz316.ji.ai.internal.service.AiService;
import io.github.dayz316.ji.ai.internal.service.AiQuotaService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

import static io.github.dayz316.ji.ai.internal.service.AiModels.*;

@RestController
@RequestMapping("/api/v1/admin/ai")
public class AiOfficialController {
    private final AiOfficialChannels channels;
    private final AiService ai;
    private final AiQuotaService quotas;

    public AiOfficialController(AiOfficialChannels channels, AiService ai, AiQuotaService quotas) {
        this.channels = channels;
        this.ai = ai;
        this.quotas = quotas;
    }

    @GetMapping("/settings")
    public OfficialSettings settings() {
        return channels.settings();
    }

    @GetMapping("/connections/{id}/quota")
    public QuotaView quota(@PathVariable UUID id, @RequestParam(defaultValue = "false") boolean refresh) {
        return quotas.viewOfficial(channels, id, refresh);
    }

    @PostMapping("/connections/{id}/icon")
    public Icon icon(@PathVariable UUID id) {
        return channels.icon(id);
    }

    @PostMapping("/icons/preview")
    public Icon previewIcon(@Valid @RequestBody IconInput input) {
        return channels.previewIcon(input.baseUrl());
    }

    @PostMapping("/connections")
    @ResponseStatus(HttpStatus.CREATED)
    public Connection create(@Valid @RequestBody Input input) {
        return channels.save(null, input);
    }

    @PutMapping("/connections/{id}")
    public Connection update(@PathVariable UUID id, @Valid @RequestBody Input input) {
        return channels.save(id, input);
    }

    @DeleteMapping("/connections/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        channels.delete(id);
    }

    @PutMapping("/selection")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void select(@RequestBody OfficialSelection input) {
        channels.select(input.channelId());
    }

    @PutMapping("/fast-selection")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void selectFast(@RequestBody OfficialSelection input) {
        channels.selectFast(input.channelId());
    }

    @PostMapping("/models/preview")
    public ModelPreview preview(@AuthenticationPrincipal UUID user, @Valid @RequestBody PreviewInput input) {
        return ai.preview(user, input, true);
    }

    @PostMapping("/connections/{id}/checks")
    public Check check(@AuthenticationPrincipal UUID user, @PathVariable UUID id) {
        return ai.checkOfficial(user, id);
    }
}
