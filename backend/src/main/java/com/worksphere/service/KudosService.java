package com.worksphere.service;

import java.util.List;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.worksphere.dto.KudosRequest;
import com.worksphere.dto.KudosResponse;
import com.worksphere.exception.BadRequestException;
import com.worksphere.exception.ConflictException;
import com.worksphere.model.Kudos;
import com.worksphere.model.RoleName;
import com.worksphere.model.Task;
import com.worksphere.model.TaskStatus;
import com.worksphere.model.User;
import com.worksphere.repository.KudosRepository;

@Service
public class KudosService {

    private final KudosRepository kudosRepository;
    private final TaskService taskService;

    public KudosService(KudosRepository kudosRepository, TaskService taskService) {
        this.kudosRepository = kudosRepository;
        this.taskService = taskService;
    }

    @Transactional
    public KudosResponse send(KudosRequest request, User sender) {
        RoleName role = sender.getRole().getName();
        if (role != RoleName.MANAGER && role != RoleName.ADMIN) {
            throw new AccessDeniedException("Only managers can send kudos.");
        }

        Task task = taskService.getEntityById(request.taskId());
        if (role == RoleName.MANAGER
                && !task.getProject().getTeam().getManager().getId().equals(sender.getId())) {
            throw new AccessDeniedException("You can only send kudos for tasks in your own projects.");
        }
        if (task.getStatus() != TaskStatus.DONE) {
            throw new BadRequestException("Kudos can only be sent for completed tasks.");
        }
        if (task.getAssignedTo() == null) {
            throw new BadRequestException("Cannot send kudos for an unassigned task.");
        }
        if (task.getAssignedTo().getId().equals(sender.getId())) {
            throw new BadRequestException("You cannot send kudos to yourself.");
        }
        if (kudosRepository.existsByTask_Id(task.getId())) {
            throw new ConflictException("Kudos has already been sent for this task.");
        }

        Kudos kudos = new Kudos();
        kudos.setTask(task);
        kudos.setSender(sender);
        kudos.setRecipient(task.getAssignedTo());
        kudos.setMessage(request.message().trim());

        return toResponse(kudosRepository.save(kudos));
    }

    @Transactional(readOnly = true)
    public List<KudosResponse> getReceived(User user) {
        return kudosRepository.findByRecipient_IdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(KudosService::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<KudosResponse> getSent(User user) {
        return kudosRepository.findBySender_IdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(KudosService::toResponse)
                .toList();
    }

    private static KudosResponse toResponse(Kudos k) {
        return new KudosResponse(
                k.getId(),
                k.getTask().getId(),
                k.getTask().getTitle(),
                k.getTask().getProject().getName(),
                k.getSender().getId(),
                k.getSender().getName(),
                k.getRecipient().getId(),
                k.getRecipient().getName(),
                k.getMessage(),
                k.getCreatedAt());
    }
}

