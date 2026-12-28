package com.worksphere.repository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import com.worksphere.model.Task;
import com.worksphere.model.TaskStatus;

public interface TaskRepository extends JpaRepository<Task, Long> {
    List<Task> findAllByOrderByIdAsc();
    Page<Task> findAllByOrderByIdAsc(Pageable pageable);

    List<Task> findByProject_IdOrderByIdAsc(Long projectId);
    Page<Task> findByProject_IdOrderByIdAsc(Long projectId, Pageable pageable);

    List<Task> findByAssignedTo_IdOrderByDueDateAscIdAsc(Long userId);
    Page<Task> findByAssignedTo_IdOrderByDueDateAscIdAsc(Long userId, Pageable pageable);
    Page<Task> findByAssignedTo_IdAndProject_IdOrderByDueDateAscIdAsc(Long userId, Long projectId, Pageable pageable);

    List<Task> findByProject_Team_Manager_IdOrderByDueDateAscIdAsc(Long managerId);
    Page<Task> findByProject_Team_Manager_IdOrderByDueDateAscIdAsc(Long managerId, Pageable pageable);
    Page<Task> findByProject_Team_Manager_IdAndProject_IdOrderByDueDateAscIdAsc(Long managerId, Long projectId, Pageable pageable);

    long countByProject_Id(Long projectId);
    long countByProject_IdAndStatus(Long projectId, TaskStatus status);
    boolean existsByAssignedTo_Id(Long userId);
    boolean existsByProject_Team_IdAndAssignedTo_IdAndStatusNot(Long teamId, Long userId, TaskStatus status);
    List<Task> findByProject_IdAndStatusNot(Long projectId, TaskStatus status);

    @Query("""
            SELECT t.project.id AS projectId,
                   COUNT(t) AS totalTasks,
                   SUM(CASE WHEN t.status = com.worksphere.model.TaskStatus.DONE THEN 1 ELSE 0 END) AS completedTasks
            FROM Task t
            WHERE t.project.id IN :projectIds
            GROUP BY t.project.id
            """)
    List<ProjectTaskCounts> countTasksByProjectIds(@Param("projectIds") Collection<Long> projectIds);

    @Query("""
            SELECT t.assignedTo.id AS userId,
                   COUNT(t) AS openTasks,
                   SUM(CASE WHEN t.dueDate IS NOT NULL AND t.dueDate < :today THEN 1 ELSE 0 END) AS overdueTasks
            FROM Task t
            WHERE t.assignedTo IS NOT NULL AND t.status <> com.worksphere.model.TaskStatus.DONE
            GROUP BY t.assignedTo.id
            """)
    List<UserWorkloadCounts> countWorkloadByAssignee(@Param("today") LocalDate today);
}
