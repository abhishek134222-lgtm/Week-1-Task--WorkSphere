package com.worksphere.controller;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import com.worksphere.dto.AssigneeWorkloadResponse;
import com.worksphere.dto.CreateUserRequest;
import com.worksphere.dto.DeleteUserRequest;
import com.worksphere.dto.UpdateUserRequest;
import com.worksphere.dto.UserResponse;
import com.worksphere.dto.UserStatusRequest;
import com.worksphere.service.UserService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public List<UserResponse> getAll(@AuthenticationPrincipal UserDetails principal) {
        return userService.findAllForUser(principal.getUsername());
    }

    @GetMapping("/assignees")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public List<UserResponse> getAssignees() {
        return userService.findAssignees();
    }

    @GetMapping("/workload")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public List<AssigneeWorkloadResponse> getWorkload() {
        return userService.findAssigneeWorkloads();
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public UserResponse getById(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetails principal) {
        return userService.findByIdForUser(id, principal.getUsername());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public UserResponse create(
            @Valid @RequestBody CreateUserRequest request,
            @AuthenticationPrincipal UserDetails principal) {
        return userService.create(request, principal.getUsername());
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public UserResponse update(
            @PathVariable Long id,
            @Valid @RequestBody UpdateUserRequest request,
            @AuthenticationPrincipal UserDetails principal) {
        return userService.update(id, request, principal.getUsername());
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasRole('ADMIN')")
    public UserResponse updateStatus(
            @PathVariable Long id,
            @Valid @RequestBody UserStatusRequest request,
            @AuthenticationPrincipal UserDetails principal) {
        return userService.updateStatus(id, request.active(), principal.getUsername());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public void delete(
            @PathVariable Long id,
            @Valid @RequestBody DeleteUserRequest request,
            @AuthenticationPrincipal UserDetails principal,
            HttpServletRequest httpRequest) {
        userService.delete(id, request.currentPassword(), principal.getUsername(), httpRequest.getRemoteAddr());
    }
}

