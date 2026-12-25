package com.worksphere.config;

import java.time.LocalDate;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import com.worksphere.model.Project;
import com.worksphere.model.ProjectStatus;
import com.worksphere.model.Role;
import com.worksphere.model.RoleName;
import com.worksphere.model.Task;
import com.worksphere.model.TaskPriority;
import com.worksphere.model.TaskStatus;
import com.worksphere.model.Team;
import com.worksphere.model.TeamMember;
import com.worksphere.model.User;
import com.worksphere.repository.ProjectRepository;
import com.worksphere.repository.RoleRepository;
import com.worksphere.repository.TaskRepository;
import com.worksphere.repository.TeamMemberRepository;
import com.worksphere.repository.TeamRepository;
import com.worksphere.repository.UserRepository;

@Component
public class DataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final RoleRepository roleRepository;
    private final UserRepository userRepository;
    private final TeamRepository teamRepository;
    private final TeamMemberRepository teamMemberRepository;
    private final ProjectRepository projectRepository;
    private final TaskRepository taskRepository;
    private final PasswordEncoder passwordEncoder;

    public DataInitializer(
            RoleRepository roleRepository,
            UserRepository userRepository,
            TeamRepository teamRepository,
            TeamMemberRepository teamMemberRepository,
            ProjectRepository projectRepository,
            TaskRepository taskRepository,
            PasswordEncoder passwordEncoder) {
        this.roleRepository = roleRepository;
        this.userRepository = userRepository;
        this.teamRepository = teamRepository;
        this.teamMemberRepository = teamMemberRepository;
        this.projectRepository = projectRepository;
        this.taskRepository = taskRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(String... args) {
        Role adminRole = ensureRole(RoleName.ADMIN);
        Role managerRole = ensureRole(RoleName.MANAGER);
        Role employeeRole = ensureRole(RoleName.EMPLOYEE);

        ensureUser("Aarav Sharma", "aarav.sharma@worksphere.com", "Admin@123", adminRole, true);
        User manager = ensureUser("Priya Verma", "priya.verma@worksphere.com", "Manager@123", managerRole, true);
        User rohan = ensureUser("Rohan Gupta", "rohan.gupta@worksphere.com", "Employee@123", employeeRole, true);
        User simran = ensureUser("Simran Kaur", "simran.kaur@worksphere.com", "Employee@123", employeeRole, true);
        ensureUser("Arjun Mehta", "arjun.mehta@worksphere.com", "Employee@123", employeeRole, false);
        log.info("WorkSphere users in DB: {}, projects: {}, tasks: {}",
                userRepository.count(), projectRepository.count(), taskRepository.count());

        if (projectRepository.count() > 0 || taskRepository.count() > 0) {
            return;
        }

        Team deliveryTeam = ensureTeam("Product Delivery", manager);
        Team experienceTeam = ensureTeam("Customer Experience", manager);

        ensureMember(deliveryTeam, rohan);
        ensureMember(deliveryTeam, simran);
        ensureMember(experienceTeam, rohan);

        Project onboarding = createProject(
                "Client Onboarding",
                "Streamline enterprise customer onboarding workflows and checklists.",
                deliveryTeam,
                LocalDate.now().plusDays(14),
                ProjectStatus.ACTIVE);
        Project knowledgeBase = createProject(
                "Knowledge Base",
                "Revamp help center documentation and internal SOPs.",
                experienceTeam,
                LocalDate.now().plusDays(21),
                ProjectStatus.ACTIVE);
        Project opsPortal = createProject(
                "Operations Portal",
                "Internal operations dashboard and permissions rollout.",
                deliveryTeam,
                LocalDate.now().plusDays(30),
                ProjectStatus.ACTIVE);
        Project websiteRefresh = createProject(
                "Website Refresh",
                "Update navigation structure and landing page copy.",
                experienceTeam,
                LocalDate.now().plusDays(10),
                ProjectStatus.COMPLETED);

        createTask("Review onboarding copy", "Verify enterprise welcome email templates and checklists.",
                TaskStatus.TODO, TaskPriority.HIGH, LocalDate.now().plusDays(3), null, onboarding, rohan);
        createTask("Draft help center outline", "Structure FAQ categories for new workspace admins.",
                TaskStatus.TODO, TaskPriority.MEDIUM, LocalDate.now().plusDays(5), null, knowledgeBase, rohan);
        createTask("Confirm rollout checklist", "Align QA sign-off criteria with operations leads.",
                TaskStatus.TODO, TaskPriority.LOW, LocalDate.now().plusDays(8), null, opsPortal, simran);

        createTask("Map account setup flow", "Document step-by-step workspace provisioning.",
                TaskStatus.IN_PROGRESS, TaskPriority.HIGH, LocalDate.now().plusDays(4), null, onboarding, rohan);
        createTask("Build settings page", "Implement team notification preferences UI.",
                TaskStatus.IN_PROGRESS, TaskPriority.MEDIUM, LocalDate.now().plusDays(6), null, opsPortal, simran);
        createTask("Write survey questions", "Prepare post-onboarding customer feedback survey.",
                TaskStatus.IN_PROGRESS, TaskPriority.LOW, LocalDate.now().plusDays(7), null, knowledgeBase, manager);

        createTask("Audit current help articles", "Identify outdated screenshots and broken links.",
                TaskStatus.DONE, TaskPriority.MEDIUM, LocalDate.now().minusDays(2), LocalDate.now().minusDays(2), knowledgeBase, rohan);
        createTask("Review navigation labels", "Finalize top-level menu labels across marketing pages.",
                TaskStatus.DONE, TaskPriority.LOW, LocalDate.now().minusDays(4), LocalDate.now().minusDays(3), websiteRefresh, rohan);
        createTask("Collect kickoff notes", "Consolidate stakeholder requirements from kickoff call.",
                TaskStatus.DONE, TaskPriority.HIGH, LocalDate.now().minusDays(6), LocalDate.now().minusDays(6), onboarding, rohan);
    }

    private Role ensureRole(RoleName roleName) {
        return roleRepository.findByName(roleName)
                .orElseGet(() -> roleRepository.save(new Role(roleName)));
    }

    private User ensureUser(String name, String email, String rawPassword, Role role, boolean active) {
        return userRepository.findByEmailIgnoreCase(email)
                .orElseGet(() -> {
                    User user = new User();
                    user.setName(name);
                    user.setEmail(email);
                    user.setPasswordHash(passwordEncoder.encode(rawPassword));
                    user.setRole(role);
                    user.setActive(active);
                    return userRepository.save(user);
                });
    }

    private Team ensureTeam(String name, User manager) {
        return teamRepository.findByNameIgnoreCase(name)
                .orElseGet(() -> {
                    Team team = new Team();
                    team.setName(name);
                    team.setManager(manager);
                    return teamRepository.save(team);
                });
    }

    private void ensureMember(Team team, User user) {
        com.worksphere.model.TeamMemberId id = new com.worksphere.model.TeamMemberId(team.getId(), user.getId());
        if (!teamMemberRepository.existsById(id)) {
            teamMemberRepository.save(new TeamMember(team, user));
        }
    }

    private Project createProject(String name, String description, Team team, LocalDate dueDate, ProjectStatus status) {
        Project project = new Project();
        project.setName(name);
        project.setDescription(description);
        project.setTeam(team);
        project.setDueDate(dueDate);
        project.setStatus(status);
        return projectRepository.save(project);
    }

    private void createTask(
            String title,
            String description,
            TaskStatus status,
            TaskPriority priority,
            LocalDate dueDate,
            LocalDate completedAt,
            Project project,
            User assignedTo) {
        Task task = new Task();
        task.setTitle(title);
        task.setDescription(description);
        task.setStatus(status);
        task.setPriority(priority);
        task.setDueDate(dueDate);
        task.setCompletedAt(completedAt);
        task.setProject(project);
        task.setAssignedTo(assignedTo);
        taskRepository.save(task);
    }
}

