package com.worksphere.dto;

import java.time.LocalDate;
import com.worksphere.model.TaskPriority;
import com.worksphere.model.TaskStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record TaskRequest(
        @NotBlank(message = "Task title is required")
        @Size(max = 150)
        String title,

        String description,
        TaskStatus status,
        TaskPriority priority,
        LocalDate dueDate,
        Long projectId,
        Long assignedToId) {
}
