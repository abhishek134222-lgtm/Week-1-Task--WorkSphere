package com.worksphere.dto;

import java.util.List;
import java.util.Map;

public record DashboardSummaryResponse(
        long totalUsers,
        long activeUsers,
        long totalTeams,
        long totalProjects,
        long openTasks,
        long completedTasks,
        long myTasks,
        long dueSoonTasks,
        Map<String, Long> tasksByStatus,
        Map<String, Long> tasksByPriority,
        List<ProjectResponse> projectProgress) {
}

