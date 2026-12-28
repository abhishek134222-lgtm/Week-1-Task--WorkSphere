package com.worksphere.controller;

import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import com.worksphere.dto.JoinRequestCreateRequest;
import com.worksphere.dto.JoinRequestDecisionRequest;
import com.worksphere.dto.JoinRequestResponse;
import com.worksphere.model.User;
import com.worksphere.service.AuthService;
import com.worksphere.service.JoinRequestService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/join-requests")
public class JoinRequestController {

    private final JoinRequestService joinRequestService;
    private final AuthService authService;

    public JoinRequestController(JoinRequestService joinRequestService, AuthService authService) {
        this.joinRequestService = joinRequestService;
        this.authService = authService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.ACCEPTED)
    public Map<String, String> submit(
            @Valid @RequestBody JoinRequestCreateRequest request,
            HttpServletRequest httpRequest) {
        joinRequestService.submit(request, httpRequest.getRemoteAddr());
        return Map.of("message", JoinRequestService.GENERIC_SUBMIT_MESSAGE);
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public List<JoinRequestResponse> list(@AuthenticationPrincipal UserDetails principal) {
        User currentUser = authService.getUserEntityByEmail(principal.getUsername());
        return joinRequestService.listForUser(currentUser);
    }

    @GetMapping("/pending-count")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public Map<String, Long> pendingCount(@AuthenticationPrincipal UserDetails principal) {
        User currentUser = authService.getUserEntityByEmail(principal.getUsername());
        return Map.of("count", joinRequestService.pendingCountForUser(currentUser));
    }

    @PostMapping("/{id}/approve")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public JoinRequestResponse approve(
            @PathVariable Long id,
            @RequestBody(required = false) JoinRequestDecisionRequest request,
            @AuthenticationPrincipal UserDetails principal,
            HttpServletRequest httpRequest) {
        User decider = authService.getUserEntityByEmail(principal.getUsername());
        String password = request != null ? request.currentPassword() : null;
        return joinRequestService.approve(id, password, decider, httpRequest.getRemoteAddr());
    }

    @PostMapping("/{id}/reject")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public JoinRequestResponse reject(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetails principal) {
        User decider = authService.getUserEntityByEmail(principal.getUsername());
        return joinRequestService.reject(id, decider);
    }
}

