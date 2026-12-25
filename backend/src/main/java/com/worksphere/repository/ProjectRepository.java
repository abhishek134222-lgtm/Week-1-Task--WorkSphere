package com.worksphere.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import com.worksphere.model.Project;

public interface ProjectRepository extends JpaRepository<Project, Long> {
    List<Project> findAllByOrderByIdAsc();
    List<Project> findByTeam_Manager_IdOrderByIdAsc(Long managerId);
    List<Project> findByTeam_IdInOrderByIdAsc(List<Long> teamIds);
}

