package com.worksphere.service;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.worksphere.dto.PageResponse;
import com.worksphere.dto.ProjectRequest;
import com.worksphere.dto.ProjectResponse;
import com.worksphere.exception.BadRequestException;
import com.worksphere.exception.ConflictException;
import com.worksphere.exception.ResourceNotFoundException;
import com.worksphere.model.Project;
import com.worksphere.model.ProjectStatus;
import com.worksphere.model.RoleName;
import com.worksphere.model.Task;
import com.worksphere.model.TaskStatus;
import com.worksphere.model.Team;
import com.worksphere.model.TeamMember;
import com.worksphere.model.TeamMemberId;
import com.worksphere.model.User;
import com.worksphere.repository.KudosRepository;
import com.worksphere.repository.ProjectRepository;
import com.worksphere.repository.ProjectTaskCounts;
import com.worksphere.repository.TaskRepository;
import com.worksphere.repository.TeamMemberRepository;

@Service
public class ProjectService {

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");

    private final ProjectRepository projectRepository;
    private final TeamMemberRepository teamMemberRepository;
    private final TaskRepository taskRepository;
    private final KudosRepository kudosRepository;
    private final TeamService teamService;

    public ProjectService(
            ProjectRepository projectRepository,
            TeamMemberRepository teamMemberRepository,
            TaskRepository taskRepository,
            KudosRepository kudosRepository,
            TeamService teamService) {
        this.projectRepository = projectRepository;
        this.teamMemberRepository = teamMemberRepository;
        this.taskRepository = taskRepository;
        this.kudosRepository = kudosRepository;
        this.teamService = teamService;
    }

    @Transactional(readOnly = true)
    public List<ProjectResponse> findAllForUser(User currentUser) {
        return toProjectResponses(getAccessibleProjects(currentUser));
    }

    @Transactional(readOnly = true)
    public PageResponse<ProjectResponse> findPageForUser(User currentUser, int page, int size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<Project> projectPage = switch (currentUser.getRole().getName()) {
            case ADMIN -> projectRepository.findAllByOrderByIdAsc(pageable);
            case MANAGER -> projectRepository.findByTeam_Manager_IdOrderByIdAsc(currentUser.getId(), pageable);
            case EMPLOYEE -> {
                List<Long> teamIds = teamMemberRepository.findByUser_Id(currentUser.getId()).stream()
                        .map(tm -> tm.getTeam().getId())
                        .toList();
                yield teamIds.isEmpty()
                        ? new PageImpl<>(List.of(), pageable, 0)
                        : projectRepository.findByTeam_IdInOrderByIdAsc(teamIds, pageable);
            }
        };
        List<ProjectResponse> content = toProjectResponses(projectPage.getContent());
        return new PageResponse<>(
                content,
                projectPage.getNumber(),
                projectPage.getSize(),
                projectPage.getTotalElements(),
                projectPage.getTotalPages());
    }

    @Transactional(readOnly = true)
    public ProjectResponse findById(Long id, User currentUser) {
        Project project = getEntityById(id);
        verifyProjectReadAccess(project, currentUser);
        return toProjectResponse(project);
    }

    @Transactional
    public ProjectResponse create(ProjectRequest request, User currentUser) {
        Team team = teamService.getEntityById(request.teamId());
        verifyProjectWriteAccess(team, currentUser);

        LocalDate today = LocalDate.now(IST);
        if (request.dueDate() != null && request.dueDate().isBefore(today)) {
            throw new BadRequestException("Due date cannot be in the past.");
        }

        Project project = new Project();
        project.setName(request.name().trim());
        project.setDescription(request.description() == null ? null : request.description().trim());
        project.setTeam(team);
        project.setDueDate(request.dueDate());
        project.setStatus(request.status() == null ? ProjectStatus.ACTIVE : request.status());

        return toProjectResponse(projectRepository.save(project));
    }

    @Transactional
    public ProjectResponse update(Long id, ProjectRequest request, User currentUser) {
        Project project = getEntityById(id);
        Team previousTeam = project.getTeam();
        verifyProjectWriteAccess(previousTeam, currentUser);

        Team team = teamService.getEntityById(request.teamId());
        verifyProjectWriteAccess(team, currentUser);

        if (!previousTeam.getId().equals(team.getId())) {
            List<Task> unfinishedTasks = taskRepository.findByProject_IdAndStatusNot(id, TaskStatus.DONE);
            for (Task unfinished : unfinishedTasks) {
                User assignee = unfinished.getAssignedTo();
                if (assignee == null) {
                    continue;
                }
                boolean inTargetTeam = team.getManager().getId().equals(assignee.getId())
                        || teamMemberRepository.existsById(new TeamMemberId(team.getId(), assignee.getId()));
                if (!inTargetTeam) {
                    throw new ConflictException(
                            "Cannot move project to another team while assignees of unfinished tasks are not members of the target team.");
                }
            }
        }

        if (currentUser.getRole().getName() == RoleName.MANAGER
                && !Objects.equals(request.dueDate(), project.getDueDate())) {
            throw new AccessDeniedException("Only administrators can change a project's due date.");
        }

        LocalDate today = LocalDate.now(IST);
        if (request.dueDate() != null
                && !Objects.equals(request.dueDate(), project.getDueDate())
                && request.dueDate().isBefore(today)) {
            throw new BadRequestException("Due date cannot be in the past.");
        }

        project.setName(request.name().trim());
        project.setDescription(request.description() == null ? null : request.description().trim());
        project.setTeam(team);
        project.setDueDate(request.dueDate());
        if (request.status() != null) {
            project.setStatus(request.status());
        }

        return toProjectResponse(projectRepository.save(project));
    }

    @Transactional
    public void delete(Long id, User currentUser) {
        Project project = getEntityById(id);
        verifyProjectWriteAccess(project.getTeam(), currentUser);
        kudosRepository.deleteByTask_Project_Id(id);
        taskRepository.findByProject_IdOrderByIdAsc(id).forEach(taskRepository::delete);
        projectRepository.delete(project);
    }

    public Project getEntityById(Long id) {
        return projectRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Project not found with id: " + id));
    }

    public List<Project> getAccessibleProjects(User currentUser) {
        return switch (currentUser.getRole().getName()) {
            case ADMIN -> projectRepository.findAllByOrderByIdAsc();
            case MANAGER -> projectRepository.findByTeam_Manager_IdOrderByIdAsc(currentUser.getId());
            case EMPLOYEE -> {
                List<Long> teamIds = teamMemberRepository.findByUser_Id(currentUser.getId()).stream()
                        .map(tm -> tm.getTeam().getId())
                        .toList();
                yield teamIds.isEmpty() ? List.of() : projectRepository.findByTeam_IdInOrderByIdAsc(teamIds);
            }
        };
    }

    public List<ProjectResponse> toProjectResponses(List<Project> projects) {
        if (projects.isEmpty()) {
            return List.of();
        }
        List<Long> projectIds = projects.stream().map(Project::getId).toList();
        Map<Long, ProjectTaskCounts> countsByProject = taskRepository.countTasksByProjectIds(projectIds)
                .stream()
                .collect(Collectors.toMap(ProjectTaskCounts::getProjectId, Function.identity()));

        return projects.stream().map(project -> {
            ProjectTaskCounts counts = countsByProject.get(project.getId());
            long total = counts != null ? counts.getTotalTasks() : 0L;
            long completed = counts != null ? counts.getCompletedTasks() : 0L;
            return new ProjectResponse(
                    project.getId(),
                    project.getName(),
                    project.getDescription(),
                    project.getTeam().getId(),
                    project.getTeam().getName(),
                    project.getTeam().getManager().getId(),
                    project.getTeam().getManager().getName(),
                    project.getDueDate(),
                    project.getStatus(),
                    total,
                    completed);
        }).toList();
    }

    public ProjectResponse toProjectResponse(Project project) {
        return toProjectResponses(List.of(project)).getFirst();
    }

    private void verifyProjectReadAccess(Project project, User currentUser) {
        RoleName role = currentUser.getRole().getName();
        if (role == RoleName.ADMIN) return;
        if (role == RoleName.MANAGER && project.getTeam().getManager().getId().equals(currentUser.getId())) return;
        boolean inTeam = teamMemberRepository.findByUser_Id(currentUser.getId()).stream()
                .map(TeamMember::getTeam)
                .anyMatch(t -> t.getId().equals(project.getTeam().getId()));
        if (!inTeam) {
            throw new AccessDeniedException("You do not have access to this project.");
        }
    }

    private void verifyProjectWriteAccess(Team team, User currentUser) {
        RoleName role = currentUser.getRole().getName();
        if (role == RoleName.ADMIN) return;
        if (role == RoleName.MANAGER && team.getManager().getId().equals(currentUser.getId())) return;
        throw new AccessDeniedException("You do not have permission to modify projects for this team.");
    }
}
