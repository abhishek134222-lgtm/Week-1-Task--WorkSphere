package com.worksphere.repository;

import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import com.worksphere.model.Project;

public interface ProjectRepository extends JpaRepository<Project, Long> {
    List<Project> findAllByOrderByIdAsc();
    Page<Project> findAllByOrderByIdAsc(Pageable pageable);

    List<Project> findByTeam_Manager_IdOrderByIdAsc(Long managerId);
    Page<Project> findByTeam_Manager_IdOrderByIdAsc(Long managerId, Pageable pageable);

    List<Project> findByTeam_IdInOrderByIdAsc(List<Long> teamIds);
    Page<Project> findByTeam_IdInOrderByIdAsc(List<Long> teamIds, Pageable pageable);
}
