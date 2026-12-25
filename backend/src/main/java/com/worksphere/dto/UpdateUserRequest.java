package com.worksphere.dto;

import com.worksphere.model.RoleName;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpdateUserRequest(
        @NotBlank(message = "Name is required")
        @Size(max = 100)
        String name,

        @NotBlank(message = "Email is required")
        @Email(message = "Invalid email format")
        @Size(max = 150)
        String email,

        @NotNull(message = "Role is required")
        RoleName role,

        Boolean active,

        @Size(min = 6, max = 100, message = "Password must be at least 6 characters")
        String password) {
}

