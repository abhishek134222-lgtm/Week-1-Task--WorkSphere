package com.worksphere.service;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.worksphere.dto.AssigneeWorkloadResponse;
import com.worksphere.dto.CreateUserRequest;
import com.worksphere.dto.UpdateUserRequest;
import com.worksphere.dto.UserResponse;
import com.worksphere.exception.BadRequestException;
import com.worksphere.exception.ConflictException;
import com.worksphere.exception.ResourceNotFoundException;
import com.worksphere.exception.TooManyRequestsException;
import com.worksphere.model.Role;
import com.worksphere.model.RoleName;
import com.worksphere.model.User;
import com.worksphere.repository.JoinRequestRepository;
import com.worksphere.repository.KudosRepository;
import com.worksphere.repository.RoleRepository;
import com.worksphere.repository.TaskRepository;
import com.worksphere.repository.TeamMemberRepository;
import com.worksphere.repository.TeamRepository;
import com.worksphere.repository.UserRepository;
import com.worksphere.repository.UserWorkloadCounts;
import com.worksphere.security.LoginRateLimiter;

@Service
public class UserService {

    private static final Logger log = LoggerFactory.getLogger(UserService.class);

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final TeamRepository teamRepository;
    private final TeamMemberRepository teamMemberRepository;
    private final TaskRepository taskRepository;
    private final KudosRepository kudosRepository;
    private final JoinRequestRepository joinRequestRepository;
    private final PasswordEncoder passwordEncoder;
    private final LoginRateLimiter loginRateLimiter;

    public UserService(
            UserRepository userRepository,
            RoleRepository roleRepository,
            TeamRepository teamRepository,
            TeamMemberRepository teamMemberRepository,
            TaskRepository taskRepository,
            KudosRepository kudosRepository,
            JoinRequestRepository joinRequestRepository,
            PasswordEncoder passwordEncoder,
            LoginRateLimiter loginRateLimiter) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.teamRepository = teamRepository;
        this.teamMemberRepository = teamMemberRepository;
        this.taskRepository = taskRepository;
        this.kudosRepository = kudosRepository;
        this.joinRequestRepository = joinRequestRepository;
        this.passwordEncoder = passwordEncoder;
        this.loginRateLimiter = loginRateLimiter;
    }

    public List<UserResponse> findAllForUser(String currentUserEmail) {
        User actor = userRepository.findByEmailIgnoreCase(currentUserEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Current user not found."));
        if (actor.getRole().getName() == RoleName.MANAGER) {
            return userRepository.findAllByOrderByIdAsc().stream()
                    .filter(u -> u.getRole().getName() == RoleName.EMPLOYEE)
                    .map(AuthService::toUserResponse)
                    .toList();
        }
        return userRepository.findAllByOrderByIdAsc().stream()
                .map(AuthService::toUserResponse)
                .toList();
    }

    public List<UserResponse> findAssignees() {
        return userRepository.findAllByOrderByIdAsc().stream()
                .filter(User::isActive)
                .map(AuthService::toUserResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<AssigneeWorkloadResponse> findAssigneeWorkloads() {
        Map<Long, UserWorkloadCounts> countsByUser = taskRepository
                .countWorkloadByAssignee(LocalDate.now())
                .stream()
                .collect(Collectors.toMap(UserWorkloadCounts::getUserId, Function.identity()));

        return userRepository.findAllByOrderByIdAsc().stream()
                .filter(User::isActive)
                .map(u -> {
                    UserWorkloadCounts counts = countsByUser.get(u.getId());
                    long open = counts != null ? counts.getOpenTasks() : 0L;
                    long overdue = counts != null ? counts.getOverdueTasks() : 0L;
                    String level;
                    if (open >= 7 || overdue >= 3) {
                        level = "RED";
                    } else if (open <= 3 && overdue == 0) {
                        level = "GREEN";
                    } else {
                        level = "YELLOW";
                    }
                    return new AssigneeWorkloadResponse(u.getId(), u.getName(), open, overdue, level);
                })
                .toList();
    }

    public UserResponse findByIdForUser(Long id, String currentUserEmail) {
        User actor = userRepository.findByEmailIgnoreCase(currentUserEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Current user not found."));
        User target = getEntityById(id);
        if (actor.getRole().getName() == RoleName.MANAGER
                && target.getRole().getName() != RoleName.EMPLOYEE) {
            throw new AccessDeniedException("Managers can only view Employee accounts.");
        }
        return AuthService.toUserResponse(target);
    }

    @Transactional
    public UserResponse create(CreateUserRequest request, String currentUserEmail) {
        User actor = userRepository.findByEmailIgnoreCase(currentUserEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Current user not found."));
        if (actor.getRole().getName() == RoleName.MANAGER && request.role() != RoleName.EMPLOYEE) {
            throw new AccessDeniedException("Managers can only create Employee accounts.");
        }
        String email = request.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new BadRequestException("A user with this email already exists.");
        }

        Role role = getRole(request.role());
        User user = new User();
        user.setName(request.name().trim());
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setRole(role);
        user.setActive(request.active() == null || request.active());

        return AuthService.toUserResponse(userRepository.save(user));
    }

    @Transactional
    public UserResponse update(Long id, UpdateUserRequest request, String currentUserEmail) {
        User user = getEntityById(id);
        boolean isSelf = user.getEmail().equalsIgnoreCase(currentUserEmail);
        if (isSelf) {
            if (request.role() != RoleName.ADMIN) {
                throw new BadRequestException("You cannot demote your own admin account.");
            }
            if (Boolean.FALSE.equals(request.active())) {
                throw new BadRequestException("You cannot deactivate your own account.");
            }
        }

        boolean roleChanged = request.role() != user.getRole().getName();
        if (roleChanged && request.role() != RoleName.MANAGER && teamRepository.existsByManager_Id(id)) {
            throw new ConflictException("Cannot change role from Manager while user manages one or more teams.");
        }
        if (roleChanged
                && (request.role() == RoleName.MANAGER || request.role() == RoleName.ADMIN)
                && teamMemberRepository.existsByUser_Id(id)) {
            throw new ConflictException("Cannot change role to Manager or Admin while user is a member of a team. Remove them from the team first.");
        }

        String email = request.email().trim().toLowerCase();
        if (!user.getEmail().equalsIgnoreCase(email) && userRepository.existsByEmailIgnoreCase(email)) {
            throw new BadRequestException("A user with this email already exists.");
        }

        user.setName(request.name().trim());
        user.setEmail(email);
        user.setRole(getRole(request.role()));
        if (request.active() != null) {
            user.setActive(request.active());
        }
        if (request.password() != null && !request.password().isBlank()) {
            user.setPasswordHash(passwordEncoder.encode(request.password()));
        }

        return AuthService.toUserResponse(userRepository.save(user));
    }

    @Transactional
    public UserResponse updateStatus(Long id, boolean active, String currentUserEmail) {
        User user = getEntityById(id);
        if (!active && user.getEmail().equalsIgnoreCase(currentUserEmail)) {
            throw new BadRequestException("You cannot deactivate your own account.");
        }
        user.setActive(active);
        return AuthService.toUserResponse(userRepository.save(user));
    }

    @Transactional
    public void delete(Long id, String currentPassword, String currentUserEmail, String clientIp) {
        User admin = userRepository.findByEmailIgnoreCase(currentUserEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Current user not found."));

        String rateKey = "delete-user:" + admin.getEmail().toLowerCase();
        if (loginRateLimiter.isBlocked(rateKey, clientIp)) {
            throw new TooManyRequestsException(
                    "Too many failed password attempts. Please try again in 15 minutes.");
        }
        if (currentPassword == null || !passwordEncoder.matches(currentPassword, admin.getPasswordHash())) {
            loginRateLimiter.recordFailure(rateKey, clientIp);
            throw new BadRequestException("Current password is incorrect.");
        }
        loginRateLimiter.reset(rateKey, clientIp);

        User target = getEntityById(id);
        if (target.getId().equals(admin.getId())) {
            throw new BadRequestException("You cannot delete your own account.");
        }
        if (admin.getRole().getName() == RoleName.MANAGER) {
            if (target.getRole().getName() != RoleName.EMPLOYEE) {
                throw new AccessDeniedException("Managers can only delete Employee accounts.");
            }
            boolean inAnotherManagersTeam = teamMemberRepository.findByUser_Id(id).stream()
                    .anyMatch(tm -> !tm.getTeam().getManager().getId().equals(admin.getId()));
            if (inAnotherManagersTeam) {
                throw new AccessDeniedException(
                        "You cannot delete an employee who belongs to another manager's team.");
            }
        }
        if (target.getRole().getName() == RoleName.ADMIN
                && target.isActive()
                && userRepository.countByRole_NameAndActiveTrue(RoleName.ADMIN) <= 1) {
            throw new BadRequestException("Cannot delete the last active administrator.");
        }
        if (teamRepository.existsByManager_Id(id)) {
            throw new ConflictException("Cannot delete user because they manage one or more teams.");
        }
        if (taskRepository.existsByAssignedTo_Id(id)) {
            throw new ConflictException("Cannot delete user because they have assigned tasks.");
        }
        if (kudosRepository.existsBySender_IdOrRecipient_Id(id, id)) {
            throw new ConflictException("Cannot delete user because they have sent or received kudos. Deactivate the account instead.");
        }
        if (joinRequestRepository.existsByDecidedBy_Id(id)) {
            throw new ConflictException("Cannot delete user because they have reviewed account requests. Deactivate the account instead.");
        }

        teamMemberRepository.deleteByUser_Id(id);
        userRepository.delete(target);
        log.info("Admin {} (id={}) deleted user {} (id={})",
                admin.getEmail(), admin.getId(), target.getEmail(), target.getId());
    }

    public User getEntityById(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + id));
    }

    private Role getRole(RoleName roleName) {
        return roleRepository.findByName(roleName)
                .orElseThrow(() -> new ResourceNotFoundException("Role not found: " + roleName));
    }
}

