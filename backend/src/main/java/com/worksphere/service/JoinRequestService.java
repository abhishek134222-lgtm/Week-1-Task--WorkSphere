package com.worksphere.service;

import java.time.Instant;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.worksphere.dto.JoinRequestCreateRequest;
import com.worksphere.dto.JoinRequestResponse;
import com.worksphere.exception.BadRequestException;
import com.worksphere.exception.ConflictException;
import com.worksphere.exception.ResourceNotFoundException;
import com.worksphere.exception.TooManyRequestsException;
import com.worksphere.model.JoinRequest;
import com.worksphere.model.JoinRequestStatus;
import com.worksphere.model.Role;
import com.worksphere.model.RoleName;
import com.worksphere.model.User;
import com.worksphere.repository.JoinRequestRepository;
import com.worksphere.repository.RoleRepository;
import com.worksphere.repository.UserRepository;
import com.worksphere.security.LoginRateLimiter;

@Service
public class JoinRequestService {

    private static final Logger log = LoggerFactory.getLogger(JoinRequestService.class);
    public static final String GENERIC_SUBMIT_MESSAGE =
            "If your account request is eligible, it has been submitted for review.";

    private final JoinRequestRepository joinRequestRepository;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final LoginRateLimiter loginRateLimiter;

    public JoinRequestService(
            JoinRequestRepository joinRequestRepository,
            UserRepository userRepository,
            RoleRepository roleRepository,
            PasswordEncoder passwordEncoder,
            LoginRateLimiter loginRateLimiter) {
        this.joinRequestRepository = joinRequestRepository;
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.passwordEncoder = passwordEncoder;
        this.loginRateLimiter = loginRateLimiter;
    }

    @Transactional
    public void submit(JoinRequestCreateRequest request, String clientIp) {
        String rateKey = "join-request";
        if (loginRateLimiter.isBlocked(rateKey, clientIp)) {
            throw new TooManyRequestsException(
                    "Too many account requests from this IP. Please try again in 15 minutes.");
        }
        loginRateLimiter.recordFailure(rateKey, clientIp);

        if (request.role() != RoleName.EMPLOYEE) {
            throw new BadRequestException(
                    "Only Employee accounts can be requested. Manager and Admin accounts can only be created by an administrator.");
        }

        String email = request.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(email)
                || joinRequestRepository.existsByEmailIgnoreCaseAndStatus(email, JoinRequestStatus.PENDING)) {
            return;
        }

        JoinRequest jr = new JoinRequest();
        jr.setName(request.name().trim());
        jr.setEmail(email);
        jr.setPasswordHash(passwordEncoder.encode(request.password()));
        jr.setRequestedRole(request.role());
        jr.setStatus(JoinRequestStatus.PENDING);
        joinRequestRepository.save(jr);
    }

    @Transactional(readOnly = true)
    public List<JoinRequestResponse> listForUser(User currentUser) {
        List<JoinRequest> list = currentUser.getRole().getName() == RoleName.ADMIN
                ? joinRequestRepository.findAllByOrderByCreatedAtDesc()
                : joinRequestRepository.findByRequestedRoleOrderByCreatedAtDesc(RoleName.EMPLOYEE);
        return list.stream().map(JoinRequestService::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public long pendingCountForUser(User currentUser) {
        return currentUser.getRole().getName() == RoleName.ADMIN
                ? joinRequestRepository.countByStatus(JoinRequestStatus.PENDING)
                : joinRequestRepository.countByStatusAndRequestedRole(
                        JoinRequestStatus.PENDING, RoleName.EMPLOYEE);
    }

    @Transactional
    public JoinRequestResponse approve(Long id, String currentPassword, User decider, String clientIp) {
        JoinRequest jr = getEntityById(id);
        verifyDecisionPermission(jr, decider);

        if (jr.getRequestedRole() == RoleName.MANAGER || jr.getRequestedRole() == RoleName.ADMIN) {
            String rateKey = "approve-elevated:" + decider.getEmail().toLowerCase();
            if (loginRateLimiter.isBlocked(rateKey, clientIp)) {
                throw new TooManyRequestsException(
                        "Too many failed password attempts. Please try again in 15 minutes.");
            }
            if (currentPassword == null || !passwordEncoder.matches(currentPassword, decider.getPasswordHash())) {
                loginRateLimiter.recordFailure(rateKey, clientIp);
                throw new BadRequestException("Admin password is incorrect.");
            }
            loginRateLimiter.reset(rateKey, clientIp);
        }

        if (jr.getStatus() != JoinRequestStatus.PENDING) {
            throw new ConflictException("This request has already been decided.");
        }
        if (userRepository.existsByEmailIgnoreCase(jr.getEmail())) {
            throw new ConflictException("A user with this email already exists.");
        }

        Role role = roleRepository.findByName(jr.getRequestedRole())
                .orElseThrow(() -> new ResourceNotFoundException("Role not found: " + jr.getRequestedRole()));

        User user = new User();
        user.setName(jr.getName());
        user.setEmail(jr.getEmail());
        user.setPasswordHash(jr.getPasswordHash());
        user.setRole(role);
        user.setActive(true);
        userRepository.save(user);

        jr.setStatus(JoinRequestStatus.APPROVED);
        jr.setDecidedBy(decider);
        jr.setDecidedAt(Instant.now());
        JoinRequest saved = joinRequestRepository.save(jr);

        log.info("User {} (id={}, role={}) APPROVED join request id={} for {} ({})",
                decider.getEmail(), decider.getId(), decider.getRole().getName(),
                saved.getId(), saved.getEmail(), saved.getRequestedRole());
        return toResponse(saved);
    }

    @Transactional
    public JoinRequestResponse reject(Long id, User decider) {
        JoinRequest jr = getEntityById(id);
        verifyDecisionPermission(jr, decider);

        if (jr.getStatus() != JoinRequestStatus.PENDING) {
            throw new ConflictException("This request has already been decided.");
        }

        jr.setStatus(JoinRequestStatus.REJECTED);
        jr.setDecidedBy(decider);
        jr.setDecidedAt(Instant.now());
        JoinRequest saved = joinRequestRepository.save(jr);

        log.info("User {} (id={}, role={}) REJECTED join request id={} for {} ({})",
                decider.getEmail(), decider.getId(), decider.getRole().getName(),
                saved.getId(), saved.getEmail(), saved.getRequestedRole());
        return toResponse(saved);
    }

    private void verifyDecisionPermission(JoinRequest jr, User decider) {
        RoleName deciderRole = decider.getRole().getName();
        if (deciderRole == RoleName.EMPLOYEE) {
            throw new AccessDeniedException("Employees cannot review account requests.");
        }
        if (deciderRole == RoleName.MANAGER && jr.getRequestedRole() != RoleName.EMPLOYEE) {
            throw new AccessDeniedException("Managers can only review Employee account requests.");
        }
    }

    private JoinRequest getEntityById(Long id) {
        return joinRequestRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Join request not found with id: " + id));
    }

    public static JoinRequestResponse toResponse(JoinRequest jr) {
        return new JoinRequestResponse(
                jr.getId(),
                jr.getName(),
                jr.getEmail(),
                jr.getRequestedRole(),
                jr.getStatus(),
                jr.getDecidedBy() != null ? jr.getDecidedBy().getId() : null,
                jr.getDecidedBy() != null ? jr.getDecidedBy().getName() : null,
                jr.getDecidedAt(),
                jr.getCreatedAt());
    }
}

