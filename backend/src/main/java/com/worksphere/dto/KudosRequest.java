package com.worksphere.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record KudosRequest(
        @NotNull(message = "Task ID is required")
        Long taskId,

        @NotBlank(message = "Kudos message is required")
        @Size(max = 200, message = "Kudos message must be 200 characters or less")
        String message) {
}

