package com.worksphere.service;

import java.util.List;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.worksphere.dto.CreateUserRequest;
import com.worksphere.dto.UpdateUserRequest;
import com.worksphere.dto.UserResponse;
import com.worksphere.exception.BadRequestException;
import com.worksphere.exception.ResourceNotFoundException;
import com.worksphere.model.Role;
import com.worksphere.model.RoleName;
import com.worksphere.model.User;
import com.worksphere.repository.RoleRepository;
import com.worksphere.repository.UserRepository;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(
            UserRepository userRepository,
            RoleRepository roleRepository,
            PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.passwordEncoder = passwordEncoder;
    }

    public List<UserResponse> findAll() {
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

    public UserResponse findById(Long id) {
        return AuthService.toUserResponse(getEntityById(id));
    }

    @Transactional
    public UserResponse create(CreateUserRequest request) {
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

    public User getEntityById(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + id));
    }

    private Role getRole(RoleName roleName) {
        return roleRepository.findByName(roleName)
                .orElseThrow(() -> new ResourceNotFoundException("Role not found: " + roleName));
    }
}

