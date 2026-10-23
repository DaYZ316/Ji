package io.github.dayz316.ji.administration.internal.controller;

import io.github.dayz316.ji.administration.internal.service.AdminUserSearch;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/users")
public class AdminUsersController {
    private final AdminUserSearch users;

    public AdminUsersController(AdminUserSearch users) {
        this.users = users;
    }

    @GetMapping
    public AdminUserSearch.Result list(@RequestParam(defaultValue = "") String query,
                                      @RequestParam(defaultValue = "0") int page,
                                      @RequestParam(defaultValue = "20") int size) {
        return users.list(query, page, size);
    }
}
