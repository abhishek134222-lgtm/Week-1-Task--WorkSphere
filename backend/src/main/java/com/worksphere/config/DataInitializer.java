package com.worksphere.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import com.worksphere.model.Role;
import com.worksphere.model.RoleName;
import com.worksphere.model.User;
import com.worksphere.repository.RoleRepository;
import com.worksphere.repository.UserRepository;

@Component
public class DataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final RoleRepository roleRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final String adminEmail;
    private final String adminPassword;
    private final String adminName;

    public DataInitializer(
            RoleRepository roleRepository,
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            @Value("${app.admin.email:}") String adminEmail,
            @Value("${app.admin.password:}") String adminPassword,
            @Value("${app.admin.name:Administrator}") String adminName) {
        this.roleRepository = roleRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.adminEmail = adminEmail;
        this.adminPassword = adminPassword;
        this.adminName = adminName;
    }

    @Override
    public void run(String... args) {
        Role adminRole = ensureRole(RoleName.ADMIN);
        ensureRole(RoleName.MANAGER);
        ensureRole(RoleName.EMPLOYEE);

        if (userRepository.existsByRole_Name(RoleName.ADMIN)) {
            return;
        }

        String trimmedEmail = adminEmail == null ? "" : adminEmail.trim().toLowerCase();
        if (trimmedEmail.isEmpty() || adminPassword == null || adminPassword.isBlank()) {
            log.warn("No admin user exists and ADMIN_EMAIL/ADMIN_PASSWORD are not configured. Skipping admin bootstrap.");
            return;
        }

        if (userRepository.existsByEmailIgnoreCase(trimmedEmail)) {
            log.warn("Configured ADMIN_EMAIL already belongs to an existing user. Skipping admin bootstrap.");
            return;
        }

        User admin = new User();
        admin.setName(adminName == null || adminName.isBlank() ? "Administrator" : adminName.trim());
        admin.setEmail(trimmedEmail);
        admin.setPasswordHash(passwordEncoder.encode(adminPassword));
        admin.setRole(adminRole);
        admin.setActive(true);
        userRepository.save(admin);
        log.info("Bootstrapped initial admin user.");
    }

    private Role ensureRole(RoleName roleName) {
        return roleRepository.findByName(roleName)
                .orElseGet(() -> roleRepository.save(new Role(roleName)));
    }
}
