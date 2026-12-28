package com.worksphere.service;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.worksphere.dto.TeamRequest;
import com.worksphere.dto.TeamResponse;
import com.worksphere.dto.UserResponse;
import com.worksphere.exception.BadRequestException;
import com.worksphere.exception.ConflictException;
import com.worksphere.exception.ResourceNotFoundException;
import com.worksphere.model.RoleName;
import com.worksphere.model.TaskStatus;
import com.worksphere.model.Team;
import com.worksphere.model.TeamMember;
import com.worksphere.model.TeamMemberId;
import com.worksphere.model.User;
import com.worksphere.repository.TaskRepository;
import com.worksphere.repository.TeamMemberRepository;
import com.worksphere.repository.TeamRepository;

@Service
public class TeamService {

    private final TeamRepository teamRepository;
    private final TeamMemberRepository teamMemberRepository;
    private final TaskRepository taskRepository;
    private final UserService userService;

    public TeamService(
            TeamRepository teamRepository,
            TeamMemberRepository teamMemberRepository,
            TaskRepository taskRepository,
            UserService userService) {
        this.teamRepository = teamRepository;
        this.teamMemberRepository = teamMemberRepository;
        this.taskRepository = taskRepository;
        this.userService = userService;
    }

    @Transactional(readOnly = true)
    public List<TeamResponse> findAllForUser(User currentUser) {
        List<Team> teams = switch (currentUser.getRole().getName()) {
            case ADMIN -> teamRepository.findAllByOrderByIdAsc();
            case MANAGER -> teamRepository.findByManager_IdOrderByNameAsc(currentUser.getId());
            case EMPLOYEE -> teamMemberRepository.findByUser_Id(currentUser.getId()).stream()
                    .map(TeamMember::getTeam)
                    .toList();
        };
        return teams.stream().map(this::toTeamResponse).toList();
    }

    @Transactional
    public TeamResponse create(TeamRequest request, User currentUser) {
        RoleName role = currentUser.getRole().getName();
        if (role == RoleName.EMPLOYEE) {
            throw new AccessDeniedException("Employees cannot create teams.");
        }
        String name = request.name().trim();
        if (teamRepository.existsByNameIgnoreCase(name)) {
            throw new BadRequestException("A team with this name already exists.");
        }
        User manager;
        if (role == RoleName.MANAGER) {
            if (request.managerId() != null && !request.managerId().equals(currentUser.getId())) {
                throw new AccessDeniedException("Managers can only create teams with themselves as manager.");
            }
            manager = currentUser;
        } else {
            manager = validateNewManager(request.managerId());
        }

        Team team = new Team();
        team.setName(name);
        team.setManager(manager);
        Team saved = teamRepository.save(team);

        syncMembers(saved, request.memberIds(), Set.of());
        return toTeamResponse(saved);
    }

    @Transactional
    public TeamResponse update(Long id, TeamRequest request, User currentUser) {
        Team team = getEntityById(id);
        RoleName role = currentUser.getRole().getName();
        if (role == RoleName.EMPLOYEE) {
            throw new AccessDeniedException("Employees cannot modify teams.");
        }
        if (role == RoleName.MANAGER && !team.getManager().getId().equals(currentUser.getId())) {
            throw new AccessDeniedException("You can only modify teams you manage.");
        }

        String name = request.name().trim();
        if (!team.getName().equalsIgnoreCase(name) && teamRepository.existsByNameIgnoreCase(name)) {
            throw new BadRequestException("A team with this name already exists.");
        }

        User previousManager = team.getManager();
        User nextManager = previousManager;
        if (role == RoleName.ADMIN && !request.managerId().equals(previousManager.getId())) {
            nextManager = validateNewManager(request.managerId());
            team.setManager(nextManager);
        }
        team.setName(name);
        Team saved = teamRepository.save(team);

        if (request.memberIds() != null) {
            Set<Long> existingMemberIds = teamMemberRepository.findByTeam_Id(saved.getId()).stream()
                    .map(tm -> tm.getUser().getId())
                    .collect(Collectors.toSet());
            Set<Long> nextMemberIds = new LinkedHashSet<>(request.memberIds());
            for (Long existingId : existingMemberIds) {
                if (!nextMemberIds.contains(existingId) && !existingId.equals(nextManager.getId())
                        && taskRepository.existsByProject_Team_IdAndAssignedTo_IdAndStatusNot(
                                saved.getId(), existingId, TaskStatus.DONE)) {
                    throw new ConflictException(
                            "Cannot remove team member because they have unfinished tasks in this team's projects.");
                }
            }
            if (!previousManager.getId().equals(nextManager.getId())
                    && !nextMemberIds.contains(previousManager.getId())
                    && taskRepository.existsByProject_Team_IdAndAssignedTo_IdAndStatusNot(
                            saved.getId(), previousManager.getId(), TaskStatus.DONE)) {
                throw new ConflictException(
                        "Cannot remove team manager because they have unfinished tasks in this team's projects.");
            }
            syncMembers(saved, request.memberIds(), existingMemberIds);
        } else if (!previousManager.getId().equals(nextManager.getId())) {
            boolean stillMember = teamMemberRepository.existsById(new TeamMemberId(saved.getId(), previousManager.getId()));
            if (!stillMember && taskRepository.existsByProject_Team_IdAndAssignedTo_IdAndStatusNot(
                    saved.getId(), previousManager.getId(), TaskStatus.DONE)) {
                throw new ConflictException(
                        "Cannot remove team manager because they have unfinished tasks in this team's projects.");
            }
        }
        return toTeamResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<UserResponse> getMembers(Long teamId, User currentUser) {
        Team team = getEntityById(teamId);
        verifyTeamAccess(team, currentUser);
        return teamMemberRepository.findByTeam_Id(teamId).stream()
                .map(tm -> AuthService.toUserResponse(tm.getUser()))
                .toList();
    }

    @Transactional
    public TeamResponse addMember(Long teamId, Long userId, User currentUser) {
        Team team = getEntityById(teamId);
        if (currentUser.getRole().getName() == RoleName.MANAGER
                && !team.getManager().getId().equals(currentUser.getId())) {
            throw new AccessDeniedException("You can only manage members of your own teams.");
        }
        User user = userService.getEntityById(userId);
        TeamMemberId id = new TeamMemberId(teamId, userId);
        if (!teamMemberRepository.existsById(id)) {
            if (!user.isActive() || user.getRole().getName() != RoleName.EMPLOYEE) {
                throw new BadRequestException("Only active Employee users can be added as team members.");
            }
            teamMemberRepository.save(new TeamMember(team, user));
        }
        return toTeamResponse(team);
    }

    @Transactional
    public TeamResponse removeMember(Long teamId, Long userId, User currentUser) {
        Team team = getEntityById(teamId);
        if (currentUser.getRole().getName() == RoleName.MANAGER
                && !team.getManager().getId().equals(currentUser.getId())) {
            throw new AccessDeniedException("You can only manage members of your own teams.");
        }
        if (!team.getManager().getId().equals(userId)
                && taskRepository.existsByProject_Team_IdAndAssignedTo_IdAndStatusNot(
                        teamId, userId, TaskStatus.DONE)) {
            throw new ConflictException(
                    "Cannot remove team member because they have unfinished tasks in this team's projects.");
        }
        teamMemberRepository.deleteByTeam_IdAndUser_Id(teamId, userId);
        return toTeamResponse(team);
    }

    public Team getEntityById(Long id) {
        return teamRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Team not found with id: " + id));
    }

    public TeamResponse toTeamResponse(Team team) {
        List<UserResponse> members = teamMemberRepository.findByTeam_Id(team.getId()).stream()
                .map(tm -> AuthService.toUserResponse(tm.getUser()))
                .toList();
        return new TeamResponse(
                team.getId(),
                team.getName(),
                team.getManager().getId(),
                team.getManager().getName(),
                members,
                members.size());
    }

    private User validateNewManager(Long managerId) {
        User manager = userService.getEntityById(managerId);
        if (!manager.isActive() || manager.getRole().getName() != RoleName.MANAGER) {
            throw new BadRequestException("Selected team manager must be an active user with the MANAGER role.");
        }
        return manager;
    }

    private void syncMembers(Team team, List<Long> memberIds, Set<Long> existingMemberIds) {
        if (memberIds == null) {
            return;
        }
        Set<Long> uniqueIds = new LinkedHashSet<>(memberIds);
        for (Long userId : uniqueIds) {
            User user = userService.getEntityById(userId);
            if (!existingMemberIds.contains(userId)
                    && (!user.isActive() || user.getRole().getName() != RoleName.EMPLOYEE)) {
                throw new BadRequestException("Only active Employee users can be added as team members.");
            }
        }
        teamMemberRepository.deleteByTeam_Id(team.getId());
        for (Long userId : uniqueIds) {
            User user = userService.getEntityById(userId);
            teamMemberRepository.save(new TeamMember(team, user));
        }
    }

    private void verifyTeamAccess(Team team, User currentUser) {
        RoleName role = currentUser.getRole().getName();
        if (role == RoleName.ADMIN) return;
        if (role == RoleName.MANAGER && team.getManager().getId().equals(currentUser.getId())) return;
        boolean isMember = teamMemberRepository.existsById(new TeamMemberId(team.getId(), currentUser.getId()));
        if (!isMember) {
            throw new AccessDeniedException("You do not have access to this team.");
        }
    }
}

