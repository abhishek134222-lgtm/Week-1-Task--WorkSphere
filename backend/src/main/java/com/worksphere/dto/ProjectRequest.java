package com.worksphere.dto;

import java.time.LocalDate;
import com.worksphere.model.ProjectStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ProjectRequest(
        @NotBlank(message = "Project name is required")
        @Size(max = 150)
        String name,

        String description,

        @NotNull(message = "Team is required")
        Long teamId,

        LocalDate dueDate,

        ProjectStatus status) {
}

