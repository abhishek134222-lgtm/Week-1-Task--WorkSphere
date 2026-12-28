package com.worksphere.controller;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import com.worksphere.dto.KudosRequest;
import com.worksphere.dto.KudosResponse;
import com.worksphere.model.User;
import com.worksphere.service.AuthService;
import com.worksphere.service.KudosService;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/kudos")
public class KudosController {

    private final KudosService kudosService;
    private final AuthService authService;

    public KudosController(KudosService kudosService, AuthService authService) {
        this.kudosService = kudosService;
        this.authService = authService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public KudosResponse send(
            @Valid @RequestBody KudosRequest request,
            @AuthenticationPrincipal UserDetails principal) {
        User sender = authService.getUserEntityByEmail(principal.getUsername());
        return kudosService.send(request, sender);
    }

    @GetMapping("/received")
    public List<KudosResponse> getReceived(@AuthenticationPrincipal UserDetails principal) {
        User user = authService.getUserEntityByEmail(principal.getUsername());
        return kudosService.getReceived(user);
    }

    @GetMapping("/sent")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public List<KudosResponse> getSent(@AuthenticationPrincipal UserDetails principal) {
        User user = authService.getUserEntityByEmail(principal.getUsername());
        return kudosService.getSent(user);
    }
}

