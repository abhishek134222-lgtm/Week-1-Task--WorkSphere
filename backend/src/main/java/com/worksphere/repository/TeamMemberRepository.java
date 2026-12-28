package com.worksphere.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import com.worksphere.model.TeamMember;
import com.worksphere.model.TeamMemberId;

public interface TeamMemberRepository extends JpaRepository<TeamMember, TeamMemberId> {
    List<TeamMember> findByTeam_Id(Long teamId);
    List<TeamMember> findByUser_Id(Long userId);
    boolean existsByUser_Id(Long userId);
    void deleteByTeam_Id(Long teamId);
    void deleteByTeam_IdAndUser_Id(Long teamId, Long userId);
    void deleteByUser_Id(Long userId);
    long countByTeam_Id(Long teamId);
}

