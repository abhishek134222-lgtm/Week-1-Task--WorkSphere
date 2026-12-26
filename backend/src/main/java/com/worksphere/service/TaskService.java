package com.worksphere.service;

import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.worksphere.dto.PageResponse;
import com.worksphere.dto.TaskRequest;
import com.worksphere.dto.TaskResponse;
import com.worksphere.exception.BadRequestException;
import com.worksphere.exception.ResourceNotFoundException;
import com.worksphere.model.Project;
import com.worksphere.model.RoleName;
import com.worksphere.model.Task;
import com.worksphere.model.TaskPriority;
import com.worksphere.model.TaskStatus;
import com.worksphere.model.TeamMemberId;
import com.worksphere.model.User;
import com.worksphere.repository.ProjectRepository;
import com.worksphere.repository.TaskRepository;
import com.worksphere.repository.TeamMemberRepository;

@Service
public class TaskService {

    private final TaskRepository taskRepository;
    private final ProjectRepository projectRepository;
    private final TeamMemberRepository teamMemberRepository;
    private final ProjectService projectService;
    private final UserService userService;

    public TaskService(
            TaskRepository taskRepository,
            ProjectRepository projectRepository,
            TeamMemberRepository teamMemberRepository,
            ProjectService projectService,
            UserService userService) {
        this.taskRepository = taskRepository;
        this.projectRepository = projectRepository;
        this.teamMemberRepository = teamMemberRepository;
        this.projectService = projectService;
        this.userService = userService;
    }

    @Transactional(readOnly = true)
    public List<TaskResponse> findAllForUser(User currentUser, Long projectId) {
        List<Task> tasks = switch (currentUser.getRole().getName()) {
            case ADMIN -> projectId != null
                    ? taskRepository.findByProject_IdOrderByIdAsc(projectId)
                    : taskRepository.findAllByOrderByIdAsc();
            case MANAGER -> taskRepository.findByProject_Team_Manager_IdOrderByDueDateAscIdAsc(currentUser.getId())
                    .stream()
                    .filter(t -> projectId == null || t.getProject().getId().equals(projectId))
                    .toList();
            case EMPLOYEE -> taskRepository.findByAssignedTo_IdOrderByDueDateAscIdAsc(currentUser.getId())
                    .stream()
                    .filter(t -> projectId == null || t.getProject().getId().equals(projectId))
                    .toList();
        };
        return tasks.stream().map(TaskService::toTaskResponse).toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<TaskResponse> findPageForUser(User currentUser, Long projectId, int page, int size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<Task> taskPage = switch (currentUser.getRole().getName()) {
            case ADMIN -> projectId != null
                    ? taskRepository.findByProject_IdOrderByIdAsc(projectId, pageable)
                    : taskRepository.findAllByOrderByIdAsc(pageable);
            case MANAGER -> projectId != null
                    ? taskRepository.findByProject_Team_Manager_IdAndProject_IdOrderByDueDateAscIdAsc(
                            currentUser.getId(), projectId, pageable)
                    : taskRepository.findByProject_Team_Manager_IdOrderByDueDateAscIdAsc(
                            currentUser.getId(), pageable);
            case EMPLOYEE -> projectId != null
                    ? taskRepository.findByAssignedTo_IdAndProject_IdOrderByDueDateAscIdAsc(
                            currentUser.getId(), projectId, pageable)
                    : taskRepository.findByAssignedTo_IdOrderByDueDateAscIdAsc(
                            currentUser.getId(), pageable);
        };
        return PageResponse.from(taskPage.map(TaskService::toTaskResponse));
    }

    @Transactional(readOnly = true)
    public TaskResponse findById(Long id, User currentUser) {
        Task task = getEntityById(id);
        verifyTaskReadAccess(task, currentUser);
        return toTaskResponse(task);
    }

    @Transactional
    public TaskResponse create(TaskRequest request, User currentUser) {
        if (currentUser.getRole().getName() == RoleName.EMPLOYEE) {
            throw new AccessDeniedException("Employees cannot create tasks.");
        }

        Project project = resolveProject(request.projectId(), currentUser);
        verifyProjectManageAccess(project, currentUser);

        Task task = new Task();
        task.setTitle(request.title().trim());
        task.setDescription(request.description() == null ? null : request.description().trim());
        task.setStatus(request.status() == null ? TaskStatus.TODO : request.status());
        task.setPriority(request.priority() == null ? TaskPriority.MEDIUM : request.priority());
        task.setDueDate(request.dueDate());
        task.setProject(project);

        if (request.assignedToId() != null) {
            User assignee = userService.getEntityById(request.assignedToId());
            if (!assignee.isActive()) {
                throw new BadRequestException("Cannot assign task to an inactive user.");
            }
            verifyAssigneeInProjectTeam(project, assignee);
            task.setAssignedTo(assignee);
        }

        return toTaskResponse(taskRepository.save(task));
    }

    @Transactional
    public TaskResponse update(Long id, TaskRequest request, User currentUser) {
        Task task = getEntityById(id);
        if (currentUser.getRole().getName() == RoleName.EMPLOYEE) {
            throw new AccessDeniedException("Employees can only update task status.");
        }
        verifyProjectManageAccess(task.getProject(), currentUser);

        Long originalProjectId = task.getProject().getId();
        boolean projectChanged = request.projectId() != null && !request.projectId().equals(originalProjectId);
        if (projectChanged) {
            Project project = projectService.getEntityById(request.projectId());
            verifyProjectManageAccess(project, currentUser);
            task.setProject(project);
        }

        task.setTitle(request.title().trim());
        task.setDescription(request.description() == null ? null : request.description().trim());
        if (request.status() != null) {
            task.setStatus(request.status());
        }
        if (request.priority() != null) {
            task.setPriority(request.priority());
        }
        task.setDueDate(request.dueDate());
        Long currentAssigneeId = task.getAssignedTo() != null ? task.getAssignedTo().getId() : null;
        if (request.assignedToId() != null) {
            User assignee = userService.getEntityById(request.assignedToId());
            boolean isExistingAssignment = !projectChanged && request.assignedToId().equals(currentAssigneeId);
            if (!isExistingAssignment) {
                if (!assignee.isActive()) {
                    throw new BadRequestException("Cannot assign task to an inactive user.");
                }
                verifyAssigneeInProjectTeam(task.getProject(), assignee);
            }
            task.setAssignedTo(assignee);
        } else {
            task.setAssignedTo(null);
        }

        return toTaskResponse(taskRepository.save(task));
    }

    @Transactional
    public TaskResponse updateStatus(Long id, TaskStatus status, User currentUser) {
        Task task = getEntityById(id);
        RoleName role = currentUser.getRole().getName();
        if (role == RoleName.EMPLOYEE) {
            if (task.getAssignedTo() == null || !task.getAssignedTo().getId().equals(currentUser.getId())) {
                throw new AccessDeniedException("You can only update tasks assigned to you.");
            }
        } else if (role == RoleName.MANAGER) {
            verifyProjectManageAccess(task.getProject(), currentUser);
        }

        task.setStatus(status);
        return toTaskResponse(taskRepository.save(task));
    }

    @Transactional
    public void delete(Long id, User currentUser) {
        Task task = getEntityById(id);
        if (currentUser.getRole().getName() == RoleName.EMPLOYEE) {
            throw new AccessDeniedException("Employees cannot delete tasks.");
        }
        verifyProjectManageAccess(task.getProject(), currentUser);
        taskRepository.delete(task);
    }

    public Task getEntityById(Long id) {
        return taskRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found with id: " + id));
    }

    public static TaskResponse toTaskResponse(Task task) {
        return new TaskResponse(
                task.getId(),
                task.getTitle(),
                task.getDescription(),
                task.getStatus(),
                task.getPriority(),
                task.getDueDate(),
                task.getCompletedAt(),
                task.getProject().getId(),
                task.getProject().getName(),
                task.getAssignedTo() != null ? task.getAssignedTo().getId() : null,
                task.getAssignedTo() != null ? task.getAssignedTo().getName() : null);
    }

    private Project resolveProject(Long projectId, User currentUser) {
        if (projectId != null) {
            return projectService.getEntityById(projectId);
        }
        List<Project> accessible = projectService.getAccessibleProjects(currentUser);
        if (!accessible.isEmpty()) {
            return accessible.getFirst();
        }
        return projectRepository.findAllByOrderByIdAsc().stream()
                .findFirst()
                .orElseThrow(() -> new BadRequestException("No project exists yet. Create a project first."));
    }

    private void verifyTaskReadAccess(Task task, User currentUser) {
        RoleName role = currentUser.getRole().getName();
        if (role == RoleName.ADMIN) return;
        if (role == RoleName.MANAGER && task.getProject().getTeam().getManager().getId().equals(currentUser.getId())) {
            return;
        }
        if (role == RoleName.EMPLOYEE && task.getAssignedTo() != null
                && task.getAssignedTo().getId().equals(currentUser.getId())) {
            return;
        }
        throw new AccessDeniedException("You do not have access to this task.");
    }

    private void verifyProjectManageAccess(Project project, User currentUser) {
        if (currentUser.getRole().getName() == RoleName.MANAGER
                && !project.getTeam().getManager().getId().equals(currentUser.getId())) {
            throw new AccessDeniedException("You can only manage tasks in your own team's projects.");
        }
    }

    private void verifyAssigneeInProjectTeam(Project project, User assignee) {
        Long teamId = project.getTeam().getId();
        boolean isManager = project.getTeam().getManager().getId().equals(assignee.getId());
        boolean isMember = teamMemberRepository.existsById(new TeamMemberId(teamId, assignee.getId()));
        if (!isManager && !isMember) {
            throw new BadRequestException("Assignee must be a member or manager of the project's team.");
        }
    }
}
