package com.worksphere.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import com.worksphere.model.Kudos;

public interface KudosRepository extends JpaRepository<Kudos, Long> {
    boolean existsByTask_Id(Long taskId);
    boolean existsBySender_IdOrRecipient_Id(Long senderId, Long recipientId);
    void deleteByTask_Id(Long taskId);
    void deleteByTask_Project_Id(Long projectId);
    List<Kudos> findByRecipient_IdOrderByCreatedAtDesc(Long recipientId);
    List<Kudos> findBySender_IdOrderByCreatedAtDesc(Long senderId);
}

