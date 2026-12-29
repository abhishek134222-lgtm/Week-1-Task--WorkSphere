package com.worksphere.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import com.worksphere.model.JoinRequest;
import com.worksphere.model.JoinRequestStatus;
import com.worksphere.model.RoleName;

public interface JoinRequestRepository extends JpaRepository<JoinRequest, Long> {
    boolean existsByEmailIgnoreCaseAndStatus(String email, JoinRequestStatus status);
    boolean existsByDecidedBy_Id(Long userId);
    List<JoinRequest> findAllByOrderByCreatedAtDesc();
    List<JoinRequest> findByRequestedRoleOrderByCreatedAtDesc(RoleName requestedRole);
    long countByStatus(JoinRequestStatus status);
    long countByStatusAndRequestedRole(JoinRequestStatus status, RoleName requestedRole);
}

