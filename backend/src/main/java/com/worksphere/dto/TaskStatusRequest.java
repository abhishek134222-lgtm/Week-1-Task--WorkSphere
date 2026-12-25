package com.worksphere.dto;

import com.worksphere.model.TaskStatus;
import jakarta.validation.constraints.NotNull;

public record TaskStatusRequest(
        @NotNull(message = "Task status is required")
        TaskStatus status) {
}

