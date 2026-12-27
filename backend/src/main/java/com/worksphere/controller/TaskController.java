package com.worksphere.controller;

import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import com.worksphere.dto.TaskHistoryResponse;
import com.worksphere.dto.TaskRequest;
import com.worksphere.dto.TaskResponse;
import com.worksphere.dto.TaskStatusRequest;
import com.worksphere.exception.BadRequestException;
import com.worksphere.model.User;
import com.worksphere.service.AuthService;
import com.worksphere.service.TaskService;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/tasks")
public class TaskController {

    private final TaskService taskService;
    private final AuthService authService;

    public TaskController(TaskService taskService, AuthService authService) {
        this.taskService = taskService;
        this.authService = authService;
    }

    @GetMapping
    public ResponseEntity<?> getAll(
            @RequestParam(required = false) Long projectId,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @AuthenticationPrincipal UserDetails principal) {
        User currentUser = authService.getUserEntityByEmail(principal.getUsername());
        if (page == null && size == null) {
            return ResponseEntity.ok(taskService.findAllForUser(currentUser, projectId));
        }
        int resolvedPage = page != null ? page : 0;
        int resolvedSize = size != null ? size : 20;
        if (resolvedPage < 0) {
            throw new BadRequestException("Query parameter 'page' must be >= 0.");
        }
        if (resolvedSize < 1 || resolvedSize > 100) {
            throw new BadRequestException("Query parameter 'size' must be between 1 and 100.");
        }
        return ResponseEntity.ok(taskService.findPageForUser(currentUser, projectId, resolvedPage, resolvedSize));
    }

    @GetMapping("/history")
    public TaskHistoryResponse getHistory(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Long projectId,
            @RequestParam(required = false) Long assigneeId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @AuthenticationPrincipal UserDetails principal) {
        User currentUser = authService.getUserEntityByEmail(principal.getUsername());
        return taskService.findHistoryForUser(currentUser, page, size, search, projectId, assigneeId, from, to);
    }

    @GetMapping("/{id}")
    public TaskResponse getById(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetails principal) {
        User currentUser = authService.getUserEntityByEmail(principal.getUsername());
        return taskService.findById(id, currentUser);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public TaskResponse create(
            @Valid @RequestBody TaskRequest request,
            @AuthenticationPrincipal UserDetails principal) {
        User currentUser = authService.getUserEntityByEmail(principal.getUsername());
        return taskService.create(request, currentUser);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public TaskResponse update(
            @PathVariable Long id,
            @Valid @RequestBody TaskRequest request,
            @AuthenticationPrincipal UserDetails principal) {
        User currentUser = authService.getUserEntityByEmail(principal.getUsername());
        return taskService.update(id, request, currentUser);
    }

    @PatchMapping("/{id}/status")
    public TaskResponse updateStatus(
            @PathVariable Long id,
            @Valid @RequestBody TaskStatusRequest request,
            @AuthenticationPrincipal UserDetails principal) {
        User currentUser = authService.getUserEntityByEmail(principal.getUsername());
        return taskService.updateStatus(id, request.status(), currentUser);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public void delete(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetails principal) {
        User currentUser = authService.getUserEntityByEmail(principal.getUsername());
        taskService.delete(id, currentUser);
    }
}
