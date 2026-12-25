package com.worksphere.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import com.worksphere.model.Task;
import com.worksphere.model.TaskStatus;

public interface TaskRepository extends JpaRepository<Task, Long> {
    List<Task> findAllByOrderByIdAsc();
    List<Task> findByAssignedTo_IdOrderByDueDateAscIdAsc(Long userId);
    List<Task> findByProject_IdOrderByIdAsc(Long projectId);
    List<Task> findByProject_Team_Manager_IdOrderByDueDateAscIdAsc(Long managerId);
    long countByProject_Id(Long projectId);
    long countByProject_IdAndStatus(Long projectId, TaskStatus status);
}

