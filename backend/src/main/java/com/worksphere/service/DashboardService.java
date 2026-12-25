package com.worksphere.service;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.worksphere.dto.DashboardSummaryResponse;
import com.worksphere.dto.ProjectResponse;
import com.worksphere.dto.TaskResponse;
import com.worksphere.model.TaskPriority;
import com.worksphere.model.TaskStatus;
import com.worksphere.model.User;
import com.worksphere.repository.TeamRepository;
import com.worksphere.repository.UserRepository;

@Service
public class DashboardService {

    private final UserRepository userRepository;
    private final TeamRepository teamRepository;
    private final ProjectService projectService;
    private final TaskService taskService;

    public DashboardService(
            UserRepository userRepository,
            TeamRepository teamRepository,
            ProjectService projectService,
            TaskService taskService) {
        this.userRepository = userRepository;
        this.teamRepository = teamRepository;
        this.projectService = projectService;
        this.taskService = taskService;
    }

    @Transactional(readOnly = true)
    public DashboardSummaryResponse getSummary(User currentUser) {
        long totalUsers = userRepository.count();
        long activeUsers = userRepository.countByActiveTrue();
        long totalTeams = teamRepository.count();

        List<ProjectResponse> projects = projectService.findAllForUser(currentUser);
        List<TaskResponse> tasks = taskService.findAllForUser(currentUser, null);

        long completedTasks = tasks.stream().filter(t -> t.status() == TaskStatus.DONE).count();
        long openTasks = tasks.size() - completedTasks;

        LocalDate today = LocalDate.now();
        LocalDate dueSoonLimit = today.plusDays(7);
        long dueSoonTasks = tasks.stream()
                .filter(t -> t.status() != TaskStatus.DONE)
                .filter(t -> t.dueDate() != null && !t.dueDate().isAfter(dueSoonLimit))
                .count();

        Map<String, Long> byStatus = new LinkedHashMap<>();
        for (TaskStatus status : TaskStatus.values()) {
            byStatus.put(status.name(), tasks.stream().filter(t -> t.status() == status).count());
        }

        Map<String, Long> byPriority = new LinkedHashMap<>();
        for (TaskPriority priority : TaskPriority.values()) {
            byPriority.put(priority.name(), tasks.stream().filter(t -> t.priority() == priority).count());
        }

        return new DashboardSummaryResponse(
                totalUsers,
                activeUsers,
                totalTeams,
                projects.size(),
                openTasks,
                completedTasks,
                tasks.size(),
                dueSoonTasks,
                byStatus,
                byPriority,
                projects);
    }
}

