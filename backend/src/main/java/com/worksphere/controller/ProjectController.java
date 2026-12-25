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
import com.worksphere.dto.ProjectRequest;
import com.worksphere.dto.ProjectResponse;
import com.worksphere.model.User;
import com.worksphere.service.AuthService;
import com.worksphere.service.ProjectService;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/projects")
public class ProjectController {

    private final ProjectService projectService;
    private final AuthService authService;

    public ProjectController(ProjectService projectService, AuthService authService) {
        this.projectService = projectService;
        this.authService = authService;
    }

    @GetMapping
    public List<ProjectResponse> getAll(@AuthenticationPrincipal UserDetails principal) {
        User currentUser = authService.getUserEntityByEmail(principal.getUsername());
        return projectService.findAllForUser(currentUser);
    }

    @GetMapping("/{id}")
    public ProjectResponse getById(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetails principal) {
        User currentUser = authService.getUserEntityByEmail(principal.getUsername());
        return projectService.findById(id, currentUser);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ProjectResponse create(
            @Valid @RequestBody ProjectRequest request,
            @AuthenticationPrincipal UserDetails principal) {
        User currentUser = authService.getUserEntityByEmail(principal.getUsername());
        return projectService.create(request, currentUser);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ProjectResponse update(
            @PathVariable Long id,
            @Valid @RequestBody ProjectRequest request,
            @AuthenticationPrincipal UserDetails principal) {
        User currentUser = authService.getUserEntityByEmail(principal.getUsername());
        return projectService.update(id, request, currentUser);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public void delete(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetails principal) {
        User currentUser = authService.getUserEntityByEmail(principal.getUsername());
        projectService.delete(id, currentUser);
    }
}

