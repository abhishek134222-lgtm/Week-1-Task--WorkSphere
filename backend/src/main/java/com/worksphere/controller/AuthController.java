package com.worksphere.controller;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import com.worksphere.dto.LoginRequest;
import com.worksphere.dto.LoginResponse;
import com.worksphere.dto.ProfileUpdateRequest;
import com.worksphere.dto.UserResponse;
import com.worksphere.exception.TooManyRequestsException;
import com.worksphere.security.LoginRateLimiter;
import com.worksphere.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.security.core.AuthenticationException;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final LoginRateLimiter loginRateLimiter;

    public AuthController(AuthService authService, LoginRateLimiter loginRateLimiter) {
        this.authService = authService;
        this.loginRateLimiter = loginRateLimiter;
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest request, HttpServletRequest httpRequest) {
        String clientIp = extractClientIp(httpRequest);
        if (loginRateLimiter.isBlocked(request.email(), clientIp)) {
            throw new TooManyRequestsException(
                    "Too many failed login attempts. Please try again in 15 minutes.");
        }
        try {
            LoginResponse response = authService.login(request);
            loginRateLimiter.reset(request.email(), clientIp);
            return response;
        } catch (AuthenticationException ex) {
            loginRateLimiter.recordFailure(request.email(), clientIp);
            throw ex;
        }
    }

    private String extractClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }

    @GetMapping("/me")
    public UserResponse me(@AuthenticationPrincipal UserDetails principal) {
        return authService.getCurrentUser(principal.getUsername());
    }

    @PutMapping("/profile")
    public UserResponse updateProfile(
            @AuthenticationPrincipal UserDetails principal,
            @Valid @RequestBody ProfileUpdateRequest request) {
        return authService.updateProfile(principal.getUsername(), request);
    }
}

