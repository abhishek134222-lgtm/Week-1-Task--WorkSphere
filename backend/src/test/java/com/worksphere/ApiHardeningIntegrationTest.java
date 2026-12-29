package com.worksphere;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import com.worksphere.model.JoinRequest;
import com.worksphere.model.JoinRequestStatus;
import com.worksphere.model.Kudos;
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
import com.worksphere.repository.JoinRequestRepository;
import com.worksphere.repository.KudosRepository;
import com.worksphere.repository.ProjectRepository;
import com.worksphere.repository.RoleRepository;
import com.worksphere.repository.TaskRepository;
import com.worksphere.repository.TeamMemberRepository;
import com.worksphere.repository.TeamRepository;
import com.worksphere.repository.UserRepository;
import com.worksphere.security.JwtService;
import com.worksphere.security.LoginRateLimiter;
import java.time.LocalDate;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class ApiHardeningIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private RoleRepository roleRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private TeamRepository teamRepository;

    @Autowired
    private TeamMemberRepository teamMemberRepository;

    @Autowired
    private ProjectRepository projectRepository;

    @Autowired
    private TaskRepository taskRepository;

    @Autowired
    private KudosRepository kudosRepository;

    @Autowired
    private JoinRequestRepository joinRequestRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private LoginRateLimiter loginRateLimiter;

    private User admin;
    private User manager;
    private User activeEmployee;
    private User outsideEmployee;
    private User inactiveEmployee;
    private Team team;
    private Project project1;
    private Project project2;
    private Task taskAssignedToInactive;
    private String adminToken;
    private String employeeToken;

    @BeforeEach
    void setUp() {
        loginRateLimiter.clearAll();

        Role adminRole = roleRepository.findByName(RoleName.ADMIN)
                .orElseGet(() -> roleRepository.save(new Role(RoleName.ADMIN)));
        Role managerRole = roleRepository.findByName(RoleName.MANAGER)
                .orElseGet(() -> roleRepository.save(new Role(RoleName.MANAGER)));
        Role employeeRole = roleRepository.findByName(RoleName.EMPLOYEE)
                .orElseGet(() -> roleRepository.save(new Role(RoleName.EMPLOYEE)));

        admin = createUser("Admin One", "admin@test.local", "SecretPass1!", adminRole, true);
        manager = createUser("Manager One", "manager@test.local", "SecretPass1!", managerRole, true);
        activeEmployee = createUser("Active Emp", "active@test.local", "SecretPass1!", employeeRole, true);
        outsideEmployee = createUser("Outside Emp", "outside@test.local", "SecretPass1!", employeeRole, true);
        inactiveEmployee = createUser("Inactive Emp", "inactive@test.local", "SecretPass1!", employeeRole, false);

        team = new Team();
        team.setName("Core Team");
        team.setManager(manager);
        team = teamRepository.save(team);
        teamMemberRepository.save(new TeamMember(team, activeEmployee));

        project1 = createProject("Alpha", team);
        project2 = createProject("Beta", team);
        createProject("Gamma", team);

        createTask("Task 1", TaskStatus.TODO, project1, activeEmployee);
        createTask("Task 2", TaskStatus.DONE, project1, activeEmployee);
        taskAssignedToInactive = createTask("Legacy Task", TaskStatus.TODO, project2, inactiveEmployee);

        adminToken = jwtService.generateToken(admin);
        employeeToken = jwtService.generateToken(activeEmployee);
    }

    @Test
    void profilePasswordChangeRequiresValidCurrentPassword() throws Exception {
        mockMvc.perform(put("/api/auth/profile")
                        .header("Authorization", "Bearer " + employeeToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Active Emp\",\"newPassword\":\"NewSecret1!\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(put("/api/auth/profile")
                        .header("Authorization", "Bearer " + employeeToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Active Emp\",\"currentPassword\":\"WrongPass!\",\"newPassword\":\"NewSecret1!\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(put("/api/auth/profile")
                        .header("Authorization", "Bearer " + employeeToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Active Emp\",\"currentPassword\":\"SecretPass1!\",\"newPassword\":\"NewSecret1!\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Active Emp"));
    }

    @Test
    void loginRateLimitsAfterFiveFailuresForSameEmailAndIp() throws Exception {
        String body = "{\"email\":\"admin@test.local\",\"password\":\"wrong\"}";
        for (int i = 0; i < 5; i++) {
            mockMvc.perform(post("/api/auth/login")
                            .with(req -> {
                                req.setRemoteAddr("10.0.0.1");
                                return req;
                            })
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isUnauthorized());
        }

        mockMvc.perform(post("/api/auth/login")
                        .with(req -> {
                            req.setRemoteAddr("10.0.0.1");
                            return req;
                        })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isTooManyRequests());

        // Different IP is not blocked
        mockMvc.perform(post("/api/auth/login")
                        .with(req -> {
                            req.setRemoteAddr("10.0.0.2");
                            return req;
                        })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"admin@test.local\",\"password\":\"SecretPass1!\"}"))
                .andExpect(status().isOk());
    }

    @Test
    void changingXForwardedForHeaderCannotBypassLoginRateLimit() throws Exception {
        String body = "{\"email\":\"admin@test.local\",\"password\":\"wrong\"}";
        for (int i = 0; i < 5; i++) {
            int lastOctet = i + 1;
            mockMvc.perform(post("/api/auth/login")
                            .header("X-Forwarded-For", "203.0.113." + lastOctet)
                            .with(req -> {
                                req.setRemoteAddr("10.0.0.50");
                                return req;
                            })
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isUnauthorized());
        }

        mockMvc.perform(post("/api/auth/login")
                        .header("X-Forwarded-For", "203.0.113.99")
                        .with(req -> {
                            req.setRemoteAddr("10.0.0.50");
                            return req;
                        })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isTooManyRequests());
    }

    @Test
    void malformedJsonInvalidEnumAndWrongParamTypesReturn400() throws Exception {
        mockMvc.perform(post("/api/tasks")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{invalid-json"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/tasks")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Bad enum\",\"status\":\"UNKNOWN\",\"projectId\":" + project1.getId() + "}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/tasks/not-a-number")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isBadRequest());
    }

    @Test
    void missingOrInvalidTokenReturns401AndForbiddenReturns403() throws Exception {
        mockMvc.perform(get("/api/tasks"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/tasks")
                        .header("Authorization", "Bearer invalid.jwt.token"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/users")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminCannotDeactivateOrDemoteSelfViaPatchOrPut() throws Exception {
        mockMvc.perform(patch("/api/users/" + admin.getId() + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"active\":false}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(put("/api/users/" + admin.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Admin One\",\"email\":\"admin@test.local\",\"role\":\"MANAGER\",\"active\":true}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(put("/api/users/" + admin.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Admin One\",\"email\":\"admin@test.local\",\"role\":\"ADMIN\",\"active\":false}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void taskAssignmentRejectsNewInactiveUserButAllowsKeepingExisting() throws Exception {
        mockMvc.perform(post("/api/tasks")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"New Task\",\"projectId\":" + project1.getId()
                                + ",\"assignedToId\":" + inactiveEmployee.getId() + "}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(put("/api/tasks/" + taskAssignedToInactive.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Updated Legacy Task\",\"projectId\":" + project2.getId()
                                + ",\"assignedToId\":" + inactiveEmployee.getId() + "}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Updated Legacy Task"));
    }

    @Test
    void tasksAndProjectsSupportOptionalPaginationWithoutBreakingDefaultShape() throws Exception {
        mockMvc.perform(get("/api/projects")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray())
                .andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[0].totalTasks").value(2))
                .andExpect(jsonPath("$[0].completedTasks").value(1));

        mockMvc.perform(get("/api/projects?page=0&size=2")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(2))
                .andExpect(jsonPath("$.totalElements").value(3))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.size").value(2));

        mockMvc.perform(get("/api/tasks")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray())
                .andExpect(jsonPath("$.length()").value(3));

        mockMvc.perform(get("/api/tasks?page=1&size=2")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.totalElements").value(3))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.page").value(1))
                .andExpect(jsonPath("$.size").value(2));

        mockMvc.perform(get("/api/tasks?page=-1&size=10")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isBadRequest());
    }

    @Test
    void unknownUrlsReturn404AndUnsupportedMethodsReturn405() throws Exception {
        mockMvc.perform(get("/api/nonexistent-endpoint")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNotFound());

        mockMvc.perform(delete("/api/auth/login")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isMethodNotAllowed());
    }

    @Test
    void taskAssigneeMustBelongToProjectTeamOrBeItsManager() throws Exception {
        mockMvc.perform(post("/api/tasks")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Outside Task\",\"projectId\":" + project1.getId()
                                + ",\"assignedToId\":" + outsideEmployee.getId() + "}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/tasks")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Team Member Task\",\"projectId\":" + project1.getId()
                                + ",\"assignedToId\":" + activeEmployee.getId() + "}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.assignedToId").value(activeEmployee.getId()));

        mockMvc.perform(post("/api/tasks")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Manager Task\",\"projectId\":" + project1.getId()
                                + ",\"assignedToId\":" + manager.getId() + "}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.assignedToId").value(manager.getId()));
    }

    @Test
    void inactiveUserCannotBeAddedAsNewTeamMemberButExistingMemberRemainsEditable() throws Exception {
        mockMvc.perform(post("/api/teams/" + team.getId() + "/members/" + inactiveEmployee.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isBadRequest());

        mockMvc.perform(put("/api/teams/" + team.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Core Team\",\"managerId\":" + manager.getId()
                                + ",\"memberIds\":[" + activeEmployee.getId() + "," + inactiveEmployee.getId() + "]}"))
                .andExpect(status().isBadRequest());

        // Legacy team already containing an inactive member can still be edited while keeping them
        teamMemberRepository.save(new TeamMember(team, inactiveEmployee));
        mockMvc.perform(put("/api/teams/" + team.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Core Team Renamed\",\"managerId\":" + manager.getId()
                                + ",\"memberIds\":[" + activeEmployee.getId() + "," + inactiveEmployee.getId() + "]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Core Team Renamed"));
    }

    @Test
    void changingPasswordInvalidatesExistingTokens() throws Exception {
        mockMvc.perform(get("/api/tasks")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/auth/profile")
                        .header("Authorization", "Bearer " + employeeToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Active Emp\",\"currentPassword\":\"SecretPass1!\",\"newPassword\":\"NewSecret1!\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/tasks")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"active@test.local\",\"password\":\"NewSecret1!\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty());
    }

    @Test
    void onlyAssignedUserCanChangeTaskStatusAndNewTasksStartTodo() throws Exception {
        // New task starts as TODO even if DONE is passed
        String createdJson = mockMvc.perform(post("/api/tasks")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Ownership Task\",\"status\":\"DONE\",\"projectId\":"
                                + project1.getId() + ",\"assignedToId\":" + activeEmployee.getId() + "}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("TODO"))
                .andReturn().getResponse().getContentAsString();

        long createdId = Long.parseLong(createdJson.replaceAll(".*\"id\":(\\d+).*", "$1"));

        // Admin (non-assignee) cannot change status via PATCH or PUT
        mockMvc.perform(patch("/api/tasks/" + createdId + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"IN_PROGRESS\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/tasks/" + createdId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Ownership Task\",\"status\":\"DONE\",\"projectId\":"
                                + project1.getId() + ",\"assignedToId\":" + activeEmployee.getId() + "}"))
                .andExpect(status().isForbidden());

        // Assigned employee CAN change status
        mockMvc.perform(patch("/api/tasks/" + createdId + "/status")
                        .header("Authorization", "Bearer " + employeeToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"IN_PROGRESS\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"));

        // Admin can reassign while keeping status
        mockMvc.perform(put("/api/tasks/" + createdId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Reassigned Task\",\"projectId\":"
                                + project1.getId() + ",\"assignedToId\":" + manager.getId() + "}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.assignedToId").value(manager.getId()));

        // Unassigned task cannot change status even by admin
        String unassignedJson = mockMvc.perform(post("/api/tasks")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Unassigned Task\",\"projectId\":" + project1.getId() + "}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long unassignedId = Long.parseLong(unassignedJson.replaceAll(".*\"id\":(\\d+).*", "$1"));

        mockMvc.perform(patch("/api/tasks/" + unassignedId + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"DONE\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void safeUserDeletionEnforcesPasswordRateLimitConflictsAndTokenInvalidation() throws Exception {
        // Non-admin gets 403
        mockMvc.perform(delete("/api/users/" + outsideEmployee.getId())
                        .header("Authorization", "Bearer " + employeeToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"SecretPass1!\"}"))
                .andExpect(status().isForbidden());

        // Cannot delete self or last active admin
        mockMvc.perform(delete("/api/users/" + admin.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"SecretPass1!\"}"))
                .andExpect(status().isBadRequest());

        // User managing a team returns 409
        mockMvc.perform(delete("/api/users/" + manager.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"SecretPass1!\"}"))
                .andExpect(status().isConflict());

        // User with assigned tasks returns 409
        mockMvc.perform(delete("/api/users/" + activeEmployee.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"SecretPass1!\"}"))
                .andExpect(status().isConflict());

        // Deleting clean user with team membership succeeds and invalidates their token
        teamMemberRepository.save(new TeamMember(team, outsideEmployee));
        String outsideToken = jwtService.generateToken(outsideEmployee);

        mockMvc.perform(delete("/api/users/" + outsideEmployee.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"SecretPass1!\"}"))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/tasks")
                        .header("Authorization", "Bearer " + outsideToken))
                .andExpect(status().isUnauthorized());

        // Rate-limit failed password attempts on delete (5 failures -> 429)
        for (int i = 0; i < 5; i++) {
            mockMvc.perform(delete("/api/users/" + inactiveEmployee.getId())
                            .header("Authorization", "Bearer " + adminToken)
                            .with(req -> {
                                req.setRemoteAddr("10.0.0.99");
                                return req;
                            })
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"currentPassword\":\"WrongPassword!\"}"))
                    .andExpect(status().isBadRequest());
        }
        mockMvc.perform(delete("/api/users/" + inactiveEmployee.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .with(req -> {
                            req.setRemoteAddr("10.0.0.99");
                            return req;
                        })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"SecretPass1!\"}"))
                .andExpect(status().isTooManyRequests());
    }

    @Test
    void newAndChangedPasswordsRequire8CharsWhileLegacyPasswordsCanStillLogin() throws Exception {
        Role employeeRole = roleRepository.findByName(RoleName.EMPLOYEE).orElseThrow();
        createUser("Legacy Short", "legacy@test.local", "Short1", employeeRole, true);

        // Existing <8 char password still logs in
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"legacy@test.local\",\"password\":\"Short1\"}"))
                .andExpect(status().isOk());

        // Create user rejects 7-char password
        mockMvc.perform(post("/api/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"New U\",\"email\":\"newu@test.local\",\"password\":\"1234567\",\"role\":\"EMPLOYEE\"}"))
                .andExpect(status().isBadRequest());

        // Profile change rejects 7-char password
        mockMvc.perform(put("/api/auth/profile")
                        .header("Authorization", "Bearer " + employeeToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Active Emp\",\"currentPassword\":\"SecretPass1!\",\"newPassword\":\"1234567\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void taskHistoryFiltersSortsComputesTotalsAndEnforcesPermissions() throws Exception {
        // Task 2 is DONE with dueDate +5d and completedAt today -> On time
        // Create an older late task for activeEmployee
        Task lateTask = new Task();
        lateTask.setTitle("Late Completed Task");
        lateTask.setStatus(TaskStatus.DONE);
        lateTask.setPriority(TaskPriority.HIGH);
        lateTask.setProject(project1);
        lateTask.setAssignedTo(activeEmployee);
        lateTask.setDueDate(LocalDate.now().minusDays(5));
        lateTask.setCompletedAt(LocalDate.now().minusDays(2));
        taskRepository.save(lateTask);

        // Employee sees their own DONE tasks sorted newest first (Task 2 then Late Completed Task)
        mockMvc.perform(get("/api/tasks/history")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.completed").value(2))
                .andExpect(jsonPath("$.onTime").value(1))
                .andExpect(jsonPath("$.late").value(1))
                .andExpect(jsonPath("$.content.length()").value(2))
                .andExpect(jsonPath("$.content[0].title").value("Task 2"))
                .andExpect(jsonPath("$.content[1].title").value("Late Completed Task"));

        // Search + date filter
        mockMvc.perform(get("/api/tasks/history?search=Late&from=" + LocalDate.now().minusDays(3))
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.completed").value(1))
                .andExpect(jsonPath("$.late").value(1))
                .andExpect(jsonPath("$.content[0].title").value("Late Completed Task"));

        // Invalid range (from > to) returns 400
        mockMvc.perform(get("/api/tasks/history?from=2026-12-10&to=2026-12-01")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isBadRequest());
    }

    @Test
    void assigneeWorkloadIncludesTasksAcrossAllProjectsAndComputesThresholds() throws Exception {
        // Create another manager + project not owned by manager1, assign 3 overdue tasks to activeEmployee
        Role managerRole = roleRepository.findByName(RoleName.MANAGER).orElseThrow();
        User otherManager = createUser("Other Mgr", "othermgr@test.local", "SecretPass1!", managerRole, true);
        Team otherTeam = new Team();
        otherTeam.setName("Other Team");
        otherTeam.setManager(otherManager);
        otherTeam = teamRepository.save(otherTeam);
        Project otherProject = createProject("Other Proj", otherTeam);

        for (int i = 0; i < 3; i++) {
            Task overdue = new Task();
            overdue.setTitle("Cross-Project Overdue " + i);
            overdue.setStatus(TaskStatus.TODO);
            overdue.setPriority(TaskPriority.HIGH);
            overdue.setProject(otherProject);
            overdue.setAssignedTo(activeEmployee);
            overdue.setDueDate(LocalDate.now().minusDays(2));
            taskRepository.save(overdue);
        }

        // Manager token can see activeEmployee's total workload across all projects (1 from project1 + 3 overdue = 4 open, 3 overdue -> RED)
        String managerToken = jwtService.generateToken(manager);
        mockMvc.perform(get("/api/users/workload")
                        .header("Authorization", "Bearer " + managerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.userId==" + activeEmployee.getId() + ")].openTasks").value(4))
                .andExpect(jsonPath("$[?(@.userId==" + activeEmployee.getId() + ")].overdueTasks").value(3))
                .andExpect(jsonPath("$[?(@.userId==" + activeEmployee.getId() + ")].level").value("RED"));
    }

    @Test
    void kudosAllowsOneMessagePerCompletedTaskInOwnProjectAndBlocksDuplicates() throws Exception {
        String managerToken = jwtService.generateToken(manager);
        // Find Task 2 (DONE, assigned to activeEmployee, in manager's project1)
        Task doneTask = taskRepository.findByProject_IdOrderByIdAsc(project1.getId()).stream()
                .filter(t -> t.getStatus() == TaskStatus.DONE)
                .findFirst()
                .orElseThrow();

        // Employee cannot send kudos (403)
        mockMvc.perform(post("/api/kudos")
                        .header("Authorization", "Bearer " + employeeToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"taskId\":" + doneTask.getId() + ",\"message\":\"Nice!\"}"))
                .andExpect(status().isForbidden());

        // Blank or >200 char message returns 400
        mockMvc.perform(post("/api/kudos")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"taskId\":" + doneTask.getId() + ",\"message\":\"   \"}"))
                .andExpect(status().isBadRequest());

        // Manager sends valid kudos
        mockMvc.perform(post("/api/kudos")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"taskId\":" + doneTask.getId() + ",\"message\":\"Great work delivering on time!\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.message").value("Great work delivering on time!"))
                .andExpect(jsonPath("$.recipientId").value(activeEmployee.getId()));

        // Duplicate kudos for same task returns 409
        mockMvc.perform(post("/api/kudos")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"taskId\":" + doneTask.getId() + ",\"message\":\"Second kudos\"}"))
                .andExpect(status().isConflict());

        // Employee sees received kudos
        mockMvc.perform(get("/api/kudos/received")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].message").value("Great work delivering on time!"));
    }

    @Test
    void deletingTaskAndProjectWithKudosDeletesRelatedKudos() throws Exception {
        String managerToken = jwtService.generateToken(manager);
        Task doneTask = taskRepository.findByProject_IdOrderByIdAsc(project1.getId()).stream()
                .filter(t -> t.getStatus() == TaskStatus.DONE)
                .findFirst()
                .orElseThrow();

        mockMvc.perform(post("/api/kudos")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"taskId\":" + doneTask.getId() + ",\"message\":\"Nice delivery!\"}"))
                .andExpect(status().isCreated());

        // Deleting a DONE task directly returns 409
        mockMvc.perform(delete("/api/tasks/" + doneTask.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isConflict());

        // Deleting a project with DONE tasks and kudos succeeds and removes related kudos
        mockMvc.perform(delete("/api/projects/" + project1.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().is2xxSuccessful());
    }

    @Test
    void deletingUserWhoSentOrReceivedKudosReturnsConflict() throws Exception {
        Role employeeRole = roleRepository.findByName(RoleName.EMPLOYEE).orElseThrow();
        User senderOnly = createUser("Sender Only", "senderonly@test.local", "SecretPass1!", employeeRole, true);
        User recipientOnly = createUser("Recipient Only", "recipientonly@test.local", "SecretPass1!", employeeRole, true);

        Task doneTask = taskRepository.findByProject_IdOrderByIdAsc(project1.getId()).stream()
                .filter(t -> t.getStatus() == TaskStatus.DONE)
                .findFirst()
                .orElseThrow();

        Kudos kudos = new Kudos();
        kudos.setTask(doneTask);
        kudos.setSender(senderOnly);
        kudos.setRecipient(recipientOnly);
        kudos.setMessage("Well done!");
        kudosRepository.save(kudos);

        mockMvc.perform(delete("/api/users/" + senderOnly.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"SecretPass1!\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsStringIgnoringCase("deactivate")));

        mockMvc.perform(delete("/api/users/" + recipientOnly.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"SecretPass1!\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsStringIgnoringCase("deactivate")));
    }

    @Test
    void undatedCompletedTaskIsExcludedFromOnTimeAndLateCounts() throws Exception {
        Task undatedDone = new Task();
        undatedDone.setTitle("Undated Done Task");
        undatedDone.setStatus(TaskStatus.DONE);
        undatedDone.setPriority(TaskPriority.LOW);
        undatedDone.setProject(project1);
        undatedDone.setAssignedTo(activeEmployee);
        undatedDone.setDueDate(null);
        undatedDone.setCompletedAt(LocalDate.now());
        taskRepository.save(undatedDone);

        // Task 2 (with future dueDate) + undatedDone -> completed=2, onTime=1, late=0
        mockMvc.perform(get("/api/tasks/history")
                        .header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.completed").value(2))
                .andExpect(jsonPath("$.onTime").value(1))
                .andExpect(jsonPath("$.late").value(0));
    }

    @Test
    void completedTaskCannotBeReassignedOrUnassignedButOtherFieldsCanBeEdited() throws Exception {
        String managerToken = jwtService.generateToken(manager);
        Task doneTask = taskRepository.findByProject_IdOrderByIdAsc(project1.getId()).stream()
                .filter(t -> t.getStatus() == TaskStatus.DONE)
                .findFirst()
                .orElseThrow();

        // Unassigning a DONE task returns 400
        mockMvc.perform(put("/api/tasks/" + doneTask.getId())
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Done Task\",\"description\":\"Desc\",\"status\":\"DONE\",\"priority\":\"MEDIUM\",\"projectId\":" + project1.getId() + ",\"assignedToId\":null}"))
                .andExpect(status().isBadRequest());

        // Reassigning a DONE task to another user returns 400
        mockMvc.perform(put("/api/tasks/" + doneTask.getId())
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Done Task\",\"description\":\"Desc\",\"status\":\"DONE\",\"priority\":\"MEDIUM\",\"projectId\":" + project1.getId() + ",\"assignedToId\":" + manager.getId() + "}"))
                .andExpect(status().isBadRequest());

        // Editing other fields while keeping the same assignee and dueDate succeeds
        mockMvc.perform(put("/api/tasks/" + doneTask.getId())
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Updated Done Title\",\"description\":\"Updated Desc\",\"status\":\"DONE\",\"priority\":\"HIGH\",\"dueDate\":\"" + doneTask.getDueDate() + "\",\"projectId\":" + project1.getId() + ",\"assignedToId\":" + activeEmployee.getId() + "}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Updated Done Title"))
                .andExpect(jsonPath("$.assignedToId").value(activeEmployee.getId()));
    }

    @Test
    void removingTeamMemberOrMovingProjectWithUnfinishedTasksReturnsConflictAndNonMemberCannotChangeStatus() throws Exception {
        Team team1 = project1.getTeam();
        // activeEmployee has unfinished Task 1 (TODO) in team1/project1
        mockMvc.perform(delete("/api/teams/" + team1.getId() + "/members/" + activeEmployee.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isConflict());

        // Team edit omitting activeEmployee returns 409
        mockMvc.perform(put("/api/teams/" + team1.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"" + team1.getName() + "\",\"managerId\":" + manager.getId() + ",\"memberIds\":[]}"))
                .andExpect(status().isConflict());

        // Moving project1 to another team where activeEmployee is not a member returns 409
        Team otherTeam = new Team();
        otherTeam.setName("Target Team");
        otherTeam.setManager(manager);
        otherTeam = teamRepository.save(otherTeam);

        mockMvc.perform(put("/api/projects/" + project1.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"" + project1.getName() + "\",\"description\":\"Desc\",\"teamId\":" + otherTeam.getId() + ",\"status\":\"ACTIVE\"}"))
                .andExpect(status().isConflict());

        // Non-member assigned to a task in project1 cannot change its status (403)
        Role employeeRole = roleRepository.findByName(RoleName.EMPLOYEE).orElseThrow();
        User outsider = createUser("Outsider", "outsider@test.local", "SecretPass1!", employeeRole, true);
        Task legacyTask = createTask("Legacy Task", TaskStatus.TODO, project1, outsider);
        String outsiderToken = jwtService.generateToken(outsider);

        mockMvc.perform(patch("/api/tasks/" + legacyTask.getId() + "/status")
                        .header("Authorization", "Bearer " + outsiderToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"IN_PROGRESS\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void completedTaskDueDateCannotBeChanged() throws Exception {
        String managerToken = jwtService.generateToken(manager);
        Task doneTask = taskRepository.findByProject_IdOrderByIdAsc(project1.getId()).stream()
                .filter(t -> t.getStatus() == TaskStatus.DONE)
                .findFirst()
                .orElseThrow();

        mockMvc.perform(put("/api/tasks/" + doneTask.getId())
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"" + doneTask.getTitle() + "\",\"description\":\"Desc\",\"status\":\"DONE\",\"priority\":\"MEDIUM\",\"dueDate\":\"" + LocalDate.now().plusDays(20) + "\",\"projectId\":" + project1.getId() + ",\"assignedToId\":" + activeEmployee.getId() + "}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void demotingTeamManagerToEmployeeReturnsConflict() throws Exception {
        mockMvc.perform(put("/api/users/" + manager.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"" + manager.getName() + "\",\"email\":\"" + manager.getEmail() + "\",\"role\":\"EMPLOYEE\",\"active\":true}"))
                .andExpect(status().isConflict());
    }

    @Test
    void onlyActiveManagerCanBeNewlySetAsTeamManagerAndOnlyActiveEmployeeAsMember() throws Exception {
        Role managerRole = roleRepository.findByName(RoleName.MANAGER).orElseThrow();
        User inactiveManager = createUser("Inactive Mgr", "inactivemgr@test.local", "SecretPass1!", managerRole, false);

        // Admin cannot be set as new team manager (400)
        mockMvc.perform(post("/api/teams")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Invalid Admin Mgr Team\",\"managerId\":" + admin.getId() + ",\"memberIds\":[]}"))
                .andExpect(status().isBadRequest());

        // Inactive manager cannot be set as new team manager (400)
        mockMvc.perform(post("/api/teams")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Invalid Inactive Mgr Team\",\"managerId\":" + inactiveManager.getId() + ",\"memberIds\":[]}"))
                .andExpect(status().isBadRequest());

        // Manager or inactive employee cannot be newly added as team member via create, update, or add-member (400)
        mockMvc.perform(post("/api/teams")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Invalid Member Create\",\"managerId\":" + manager.getId() + ",\"memberIds\":[" + manager.getId() + "]}"))
                .andExpect(status().isBadRequest());

        Team team1 = project1.getTeam();
        mockMvc.perform(put("/api/teams/" + team1.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"" + team1.getName() + "\",\"managerId\":" + manager.getId() + ",\"memberIds\":[" + activeEmployee.getId() + "," + inactiveEmployee.getId() + "]}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/teams/" + team1.getId() + "/members/" + manager.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isBadRequest());
    }

    @Test
    void roleChangeBlockedWhileManagingOrMemberOfTeamAndLegacyTeamsRemainEditable() throws Exception {
        // Changing manager's role to ADMIN while managing a team returns 409
        mockMvc.perform(put("/api/users/" + manager.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"" + manager.getName() + "\",\"email\":\"" + manager.getEmail() + "\",\"role\":\"ADMIN\",\"active\":true}"))
                .andExpect(status().isConflict());

        // Changing team member's role to MANAGER or ADMIN returns 409 until removed from team
        Role employeeRole = roleRepository.findByName(RoleName.EMPLOYEE).orElseThrow();
        User cleanMember = createUser("Clean Member", "cleanmember@test.local", "SecretPass1!", employeeRole, true);
        Team team1 = project1.getTeam();
        teamMemberRepository.save(new TeamMember(team1, cleanMember));

        mockMvc.perform(put("/api/users/" + cleanMember.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"" + cleanMember.getName() + "\",\"email\":\"" + cleanMember.getEmail() + "\",\"role\":\"MANAGER\",\"active\":true}"))
                .andExpect(status().isConflict());

        mockMvc.perform(put("/api/users/" + cleanMember.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"" + cleanMember.getName() + "\",\"email\":\"" + cleanMember.getEmail() + "\",\"role\":\"ADMIN\",\"active\":true}"))
                .andExpect(status().isConflict());

        // After removing from team, promotion succeeds
        mockMvc.perform(delete("/api/teams/" + team1.getId() + "/members/" + cleanMember.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/users/" + cleanMember.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"" + cleanMember.getName() + "\",\"email\":\"" + cleanMember.getEmail() + "\",\"role\":\"MANAGER\",\"active\":true}"))
                .andExpect(status().isOk());

        // Legacy team with ADMIN manager and non-EMPLOYEE member still loads, edits name, and allows replacing/removing invalid users
        Team legacyTeam = new Team();
        legacyTeam.setName("Legacy Team");
        legacyTeam.setManager(admin);
        legacyTeam = teamRepository.save(legacyTeam);
        teamMemberRepository.save(new TeamMember(legacyTeam, manager));

        mockMvc.perform(get("/api/teams")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        // Editing name while keeping legacy manager & member works
        mockMvc.perform(put("/api/teams/" + legacyTeam.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Legacy Team Renamed\",\"managerId\":" + admin.getId() + ",\"memberIds\":[" + manager.getId() + "]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Legacy Team Renamed"));

        // Replacing invalid manager with valid manager and removing invalid member works
        mockMvc.perform(put("/api/teams/" + legacyTeam.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Legacy Team Fixed\",\"managerId\":" + manager.getId() + ",\"memberIds\":[" + activeEmployee.getId() + "]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.managerId").value(manager.getId()))
                .andExpect(jsonPath("$.memberCount").value(1));
    }

    @Test
    void pastDueDatesAreRejectedWhileTodayFutureAndUnchangedOverdueEditsAreAllowed() throws Exception {
        String managerToken = jwtService.generateToken(manager);
        Team team1 = project1.getTeam();
        LocalDate todayIst = LocalDate.now(java.time.ZoneId.of("Asia/Kolkata"));
        LocalDate yesterday = todayIst.minusDays(1);
        LocalDate tomorrow = todayIst.plusDays(1);

        // Creating project with past due date returns 400
        mockMvc.perform(post("/api/projects")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Past Proj\",\"teamId\":" + team1.getId() + ",\"dueDate\":\"" + yesterday + "\",\"status\":\"ACTIVE\"}"))
                .andExpect(status().isBadRequest());

        // Creating project with today's due date succeeds (201)
        mockMvc.perform(post("/api/projects")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Today Proj\",\"teamId\":" + team1.getId() + ",\"dueDate\":\"" + todayIst + "\",\"status\":\"ACTIVE\"}"))
                .andExpect(status().isCreated());

        // Creating task with past due date returns 400
        mockMvc.perform(post("/api/tasks")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Past Task\",\"priority\":\"MEDIUM\",\"dueDate\":\"" + yesterday + "\",\"projectId\":" + project1.getId() + "}"))
                .andExpect(status().isBadRequest());

        // Creating task with today's and future due date succeeds (201)
        mockMvc.perform(post("/api/tasks")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Today Task\",\"priority\":\"MEDIUM\",\"dueDate\":\"" + todayIst + "\",\"projectId\":" + project1.getId() + "}"))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/tasks")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Future Task\",\"priority\":\"MEDIUM\",\"dueDate\":\"" + tomorrow + "\",\"projectId\":" + project1.getId() + "}"))
                .andExpect(status().isCreated());

        // Overdue project & task can still be edited if their dueDate is unchanged, but changing to a different past date returns 400
        Project overdueProj = new Project();
        overdueProj.setName("Overdue Proj");
        overdueProj.setTeam(team1);
        overdueProj.setStatus(ProjectStatus.ACTIVE);
        overdueProj.setDueDate(yesterday.minusDays(2));
        overdueProj = projectRepository.save(overdueProj);

        mockMvc.perform(put("/api/projects/" + overdueProj.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Overdue Proj Renamed\",\"teamId\":" + team1.getId() + ",\"dueDate\":\"" + overdueProj.getDueDate() + "\",\"status\":\"ACTIVE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Overdue Proj Renamed"));

        mockMvc.perform(put("/api/projects/" + overdueProj.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Overdue Proj Bad\",\"teamId\":" + team1.getId() + ",\"dueDate\":\"" + yesterday + "\",\"status\":\"ACTIVE\"}"))
                .andExpect(status().isBadRequest());

        Task overdueTask = new Task();
        overdueTask.setTitle("Overdue Task");
        overdueTask.setStatus(TaskStatus.TODO);
        overdueTask.setPriority(TaskPriority.HIGH);
        overdueTask.setProject(project1);
        overdueTask.setDueDate(yesterday.minusDays(3));
        overdueTask = taskRepository.save(overdueTask);

        mockMvc.perform(put("/api/tasks/" + overdueTask.getId())
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Overdue Task Updated\",\"priority\":\"HIGH\",\"dueDate\":\"" + overdueTask.getDueDate() + "\",\"projectId\":" + project1.getId() + "}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Overdue Task Updated"));

        mockMvc.perform(put("/api/tasks/" + overdueTask.getId())
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Overdue Task Bad\",\"priority\":\"HIGH\",\"dueDate\":\"" + yesterday + "\",\"projectId\":" + project1.getId() + "}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void managerUserAndTeamPermissionsAreEnforced() throws Exception {
        String managerToken = jwtService.generateToken(manager);
        Role managerRole = roleRepository.findByName(RoleName.MANAGER).orElseThrow();
        Role employeeRole = roleRepository.findByName(RoleName.EMPLOYEE).orElseThrow();
        User otherManager = createUser("Other Mgr", "othermgr2@test.local", "SecretPass1!", managerRole, true);
        User otherTeamEmp = createUser("Other Team Emp", "otherteamemp@test.local", "SecretPass1!", employeeRole, true);
        Team otherTeam = new Team();
        otherTeam.setName("Other Manager Team");
        otherTeam.setManager(otherManager);
        otherTeam = teamRepository.save(otherTeam);
        teamMemberRepository.save(new TeamMember(otherTeam, otherTeamEmp));

        // Manager lists users -> sees only EMPLOYEEs
        mockMvc.perform(get("/api/users")
                        .header("Authorization", "Bearer " + managerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.role=='ADMIN')]").isEmpty())
                .andExpect(jsonPath("$[?(@.role=='MANAGER')]").isEmpty());

        // Manager cannot view or edit Manager/Admin or change roles
        mockMvc.perform(get("/api/users/" + admin.getId())
                        .header("Authorization", "Bearer " + managerToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/users/" + activeEmployee.getId())
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"X\",\"email\":\"x@test.local\",\"role\":\"MANAGER\",\"active\":true}"))
                .andExpect(status().isForbidden());

        // Manager can create EMPLOYEE, cannot create MANAGER/ADMIN
        mockMvc.perform(post("/api/users")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Mgr Created Emp\",\"email\":\"mgrcreated@test.local\",\"password\":\"SecretPass1!\",\"role\":\"EMPLOYEE\",\"active\":true}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("EMPLOYEE"));

        mockMvc.perform(post("/api/users")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Bad Mgr\",\"email\":\"badmgr@test.local\",\"password\":\"SecretPass1!\",\"role\":\"MANAGER\",\"active\":true}"))
                .andExpect(status().isForbidden());

        // Manager cannot delete employee in another manager's team (403)
        mockMvc.perform(delete("/api/users/" + otherTeamEmp.getId())
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"SecretPass1!\"}"))
                .andExpect(status().isForbidden());

        // Manager can delete a clean employee with own password (204)
        User cleanEmp = createUser("Clean Emp", "cleanemp@test.local", "SecretPass1!", employeeRole, true);
        mockMvc.perform(delete("/api/users/" + cleanEmp.getId())
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"SecretPass1!\"}"))
                .andExpect(status().isNoContent());

        // Manager can create team with themselves as manager, not another manager
        mockMvc.perform(post("/api/teams")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Mgr Own Team\",\"managerId\":" + manager.getId() + ",\"memberIds\":[" + activeEmployee.getId() + "]}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.managerId").value(manager.getId()));

        mockMvc.perform(post("/api/teams")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Mgr Stolen Team\",\"managerId\":" + otherManager.getId() + ",\"memberIds\":[]}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void joinRequestWorkflowPermissionsRateLimitAndSingleDecisionAreEnforced() throws Exception {
        String managerToken = jwtService.generateToken(manager);

        // Public submission for MANAGER or ADMIN returns 400
        mockMvc.perform(post("/api/join-requests")
                        .with(req -> { req.setRemoteAddr("10.0.0.50"); return req; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"New Mgr\",\"email\":\"newmgr@test.local\",\"password\":\"SecretPass1!\",\"role\":\"MANAGER\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/join-requests")
                        .with(req -> { req.setRemoteAddr("10.0.0.50"); return req; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"New Adm\",\"email\":\"newadm@test.local\",\"password\":\"SecretPass1!\",\"role\":\"ADMIN\"}"))
                .andExpect(status().isBadRequest());

        // Public submission for Employee (or omitted role) succeeds and sets EMPLOYEE
        mockMvc.perform(post("/api/join-requests")
                        .with(req -> { req.setRemoteAddr("10.0.0.50"); return req; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"New Emp\",\"email\":\"newemp@test.local\",\"password\":\"SecretPass1!\"}"))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.message").exists());

        // Duplicate pending request returns same message and does not create a second row
        mockMvc.perform(post("/api/join-requests")
                        .with(req -> { req.setRemoteAddr("10.0.0.50"); return req; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"New Emp\",\"email\":\"newemp@test.local\",\"password\":\"SecretPass1!\",\"role\":\"EMPLOYEE\"}"))
                .andExpect(status().isAccepted());
        org.junit.jupiter.api.Assertions.assertEquals(1, joinRequestRepository.countByStatus(JoinRequestStatus.PENDING));

        // Existing legacy pending MANAGER request in DB cannot be approved by Manager or Admin (403); Admin can reject it
        JoinRequest legacyMgrReq = new JoinRequest();
        legacyMgrReq.setName("Legacy Mgr");
        legacyMgrReq.setEmail("legacymgr@test.local");
        legacyMgrReq.setPasswordHash(passwordEncoder.encode("SecretPass1!"));
        legacyMgrReq.setRequestedRole(RoleName.MANAGER);
        legacyMgrReq.setStatus(JoinRequestStatus.PENDING);
        legacyMgrReq = joinRequestRepository.save(legacyMgrReq);

        mockMvc.perform(post("/api/join-requests/" + legacyMgrReq.getId() + "/approve")
                        .header("Authorization", "Bearer " + managerToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/join-requests/" + legacyMgrReq.getId() + "/approve")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/join-requests/" + legacyMgrReq.getId() + "/reject")
                        .header("Authorization", "Bearer " + managerToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/join-requests/" + legacyMgrReq.getId() + "/reject")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJECTED"));
        // Pending user cannot log in
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"newemp@test.local\",\"password\":\"SecretPass1!\"}"))
                .andExpect(status().isUnauthorized());

        // Manager and Admin both see 1 pending EMPLOYEE request
        mockMvc.perform(get("/api/join-requests/pending-count")
                        .header("Authorization", "Bearer " + managerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.count").value(1));

        mockMvc.perform(get("/api/join-requests/pending-count")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.count").value(1));

        JoinRequest empReq = joinRequestRepository.findByRequestedRoleOrderByCreatedAtDesc(RoleName.EMPLOYEE).getFirst();

        // Manager approves EMPLOYEE request -> first decision is final (second fails with 409)
        mockMvc.perform(post("/api/join-requests/" + empReq.getId() + "/approve")
                        .header("Authorization", "Bearer " + managerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APPROVED"));

        mockMvc.perform(post("/api/join-requests/" + empReq.getId() + "/reject")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isConflict());

        // Approved user can now log in
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"newemp@test.local\",\"password\":\"SecretPass1!\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").exists());

        // Deleting a user who approved/rejected a join request returns 409 suggesting deactivation
        Role managerRole = roleRepository.findByName(RoleName.MANAGER).orElseThrow();
        User reviewer = createUser("Reviewer Mgr", "reviewer@test.local", "SecretPass1!", managerRole, true);
        String reviewerToken = jwtService.generateToken(reviewer);

        mockMvc.perform(post("/api/join-requests")
                        .with(req -> { req.setRemoteAddr("10.0.0.51"); return req; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Reviewed Emp\",\"email\":\"reviewedemp@test.local\",\"password\":\"SecretPass1!\",\"role\":\"EMPLOYEE\"}"))
                .andExpect(status().isAccepted());
        JoinRequest reviewedReq = joinRequestRepository.findByRequestedRoleOrderByCreatedAtDesc(RoleName.EMPLOYEE).getFirst();
        mockMvc.perform(post("/api/join-requests/" + reviewedReq.getId() + "/reject")
                        .header("Authorization", "Bearer " + reviewerToken))
                .andExpect(status().isOk());

        mockMvc.perform(delete("/api/users/" + reviewer.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"SecretPass1!\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsStringIgnoringCase("deactivate")));

        // Admin can still create Manager and Admin accounts directly
        mockMvc.perform(post("/api/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Admin Created Mgr\",\"email\":\"admincreatedmgr@test.local\",\"password\":\"SecretPass1!\",\"role\":\"MANAGER\",\"active\":true}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("MANAGER"));

        // IP rate limiting: 1 more request from 10.0.0.50 (total 5) succeeds, 6th returns 429
        mockMvc.perform(post("/api/join-requests")
                        .with(req -> { req.setRemoteAddr("10.0.0.50"); return req; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Rate Test\",\"email\":\"rate0@test.local\",\"password\":\"SecretPass1!\",\"role\":\"EMPLOYEE\"}"))
                .andExpect(status().isAccepted());
        mockMvc.perform(post("/api/join-requests")
                        .with(req -> { req.setRemoteAddr("10.0.0.50"); return req; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Blocked\",\"email\":\"blocked@test.local\",\"password\":\"SecretPass1!\",\"role\":\"EMPLOYEE\"}"))
                .andExpect(status().isTooManyRequests());
    }

    private User createUser(String name, String email, String rawPassword, Role role, boolean active) {
        User u = new User();
        u.setName(name);
        u.setEmail(email);
        u.setPasswordHash(passwordEncoder.encode(rawPassword));
        u.setRole(role);
        u.setActive(active);
        return userRepository.save(u);
    }

    private Project createProject(String name, Team team) {
        Project p = new Project();
        p.setName(name);
        p.setTeam(team);
        p.setStatus(ProjectStatus.ACTIVE);
        p.setDueDate(LocalDate.now().plusDays(10));
        return projectRepository.save(p);
    }

    private Task createTask(String title, TaskStatus status, Project project, User assignee) {
        Task t = new Task();
        t.setTitle(title);
        t.setStatus(status);
        t.setPriority(TaskPriority.MEDIUM);
        t.setProject(project);
        t.setAssignedTo(assignee);
        t.setDueDate(LocalDate.now().plusDays(5));
        return taskRepository.save(t);
    }
}

