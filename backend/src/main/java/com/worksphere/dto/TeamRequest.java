package com.worksphere.dto;

import java.util.List;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record TeamRequest(
        @NotBlank(message = "Team name is required")
        @Size(max = 100)
        String name,

        @NotNull(message = "Manager is required")
        Long managerId,

        List<Long> memberIds) {
}

