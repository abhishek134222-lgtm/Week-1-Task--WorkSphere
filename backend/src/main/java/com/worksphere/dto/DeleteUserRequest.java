package com.worksphere.dto;

import jakarta.validation.constraints.NotBlank;

public record DeleteUserRequest(
        @NotBlank(message = "Current password is required")
        String currentPassword) {
}

