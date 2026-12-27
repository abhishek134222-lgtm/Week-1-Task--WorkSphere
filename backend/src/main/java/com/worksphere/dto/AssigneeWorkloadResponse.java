package com.worksphere.dto;

public record AssigneeWorkloadResponse(
        Long userId,
        String name,
        long openTasks,
        long overdueTasks,
        String level) {
}

