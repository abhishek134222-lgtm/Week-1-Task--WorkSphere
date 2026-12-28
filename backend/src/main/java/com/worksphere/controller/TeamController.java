package com.worksphere.controller;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import com.worksphere.dto.TeamRequest;
import com.worksphere.dto.TeamResponse;
import com.worksphere.dto.UserResponse;
import com.worksphere.model.User;
import com.worksphere.service.AuthService;
import com.worksphere.service.TeamService;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/teams")
public class TeamController {

    private final TeamService teamService;
    private final AuthService authService;

    public TeamController(TeamService teamService, AuthService authService) {
        this.teamService = teamService;
        this.authService = authService;
    }

    @GetMapping
    public List<TeamResponse> getAll(@AuthenticationPrincipal UserDetails principal) {
        User currentUser = authService.getUserEntityByEmail(principal.getUsername());
        return teamService.findAllForUser(currentUser);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public TeamResponse create(
            @Valid @RequestBody TeamRequest request,
            @AuthenticationPrincipal UserDetails principal) {
        User currentUser = authService.getUserEntityByEmail(principal.getUsername());
        return teamService.create(request, currentUser);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public TeamResponse update(
            @PathVariable Long id,
            @Valid @RequestBody TeamRequest request,
            @AuthenticationPrincipal UserDetails principal) {
        User currentUser = authService.getUserEntityByEmail(principal.getUsername());
        return teamService.update(id, request, currentUser);
    }

    @GetMapping("/{id}/members")
    public List<UserResponse> getMembers(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetails principal) {
        User currentUser = authService.getUserEntityByEmail(principal.getUsername());
        return teamService.getMembers(id, currentUser);
    }

    @PostMapping("/{id}/members/{userId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public TeamResponse addMember(
            @PathVariable Long id,
            @PathVariable Long userId,
            @AuthenticationPrincipal UserDetails principal) {
        User currentUser = authService.getUserEntityByEmail(principal.getUsername());
        return teamService.addMember(id, userId, currentUser);
    }

    @DeleteMapping("/{id}/members/{userId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public TeamResponse removeMember(
            @PathVariable Long id,
            @PathVariable Long userId,
            @AuthenticationPrincipal UserDetails principal) {
        User currentUser = authService.getUserEntityByEmail(principal.getUsername());
        return teamService.removeMember(id, userId, currentUser);
    }
}

