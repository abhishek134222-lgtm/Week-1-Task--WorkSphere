package com.worksphere.repository;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import com.worksphere.model.Team;

public interface TeamRepository extends JpaRepository<Team, Long> {
    List<Team> findByManager_IdOrderByNameAsc(Long managerId);
    List<Team> findAllByOrderByIdAsc();
    Optional<Team> findByNameIgnoreCase(String name);
    boolean existsByNameIgnoreCase(String name);
    boolean existsByManager_Id(Long managerId);
}

