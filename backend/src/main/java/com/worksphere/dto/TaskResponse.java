package com.worksphere.dto;

import java.time.LocalDate;
import com.worksphere.model.TaskPriority;
import com.worksphere.model.TaskStatus;

public record TaskResponse(
        Long id,
        String title,
        String description,
        TaskStatus status,
        TaskPriority priority,
        LocalDate dueDate,
        LocalDate completedAt,
        Long projectId,
        String projectName,
        Long assignedToId,
        String assignedToName) {
}

