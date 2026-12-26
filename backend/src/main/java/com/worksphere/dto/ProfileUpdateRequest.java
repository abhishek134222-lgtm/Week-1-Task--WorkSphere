package com.worksphere.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ProfileUpdateRequest(
        @NotBlank(message = "Name is required")
        @Size(max = 100)
        String name,

        String currentPassword,

        @Size(min = 6, max = 100, message = "Password must be at least 6 characters")
        String newPassword) {
}
