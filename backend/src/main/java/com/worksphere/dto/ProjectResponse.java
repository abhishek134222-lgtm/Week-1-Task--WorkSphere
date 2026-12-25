package com.worksphere.dto;

import java.time.LocalDate;
import com.worksphere.model.ProjectStatus;

public record ProjectResponse(
        Long id,
        String name,
        String description,
        Long teamId,
        String teamName,
        Long managerId,
        String managerName,
        LocalDate dueDate,
        ProjectStatus status,
        long totalTasks,
        long completedTasks) {
}

