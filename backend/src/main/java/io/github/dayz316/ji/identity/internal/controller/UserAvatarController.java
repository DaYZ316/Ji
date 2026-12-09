package io.github.dayz316.ji.identity.internal.controller;

import io.github.dayz316.ji.identity.internal.service.UserAvatarService;
import io.github.dayz316.ji.shared.api.ApiProblem;
import org.jspecify.annotations.Nullable;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/users/me/avatar")
public class UserAvatarController {
    private final UserAvatarService avatars;

    public UserAvatarController(UserAvatarService avatars) {
        this.avatars = avatars;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public AvatarResponse upload(@AuthenticationPrincipal UUID user, @RequestParam("file") MultipartFile file) {
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw new ApiProblem(400, "AVATAR_INVALID_IMAGE", "problem.avatarInvalidImage");
        }
        return new AvatarResponse(avatars.upload(user, bytes));
    }

    @DeleteMapping
    public AvatarResponse remove(@AuthenticationPrincipal UUID user) {
        avatars.remove(user);
        return new AvatarResponse(null);
    }

    public record AvatarResponse(@Nullable String avatarUrl) {
    }
}
