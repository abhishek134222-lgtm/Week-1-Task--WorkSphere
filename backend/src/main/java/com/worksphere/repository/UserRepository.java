package com.worksphere.repository;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import com.worksphere.model.RoleName;
import com.worksphere.model.User;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCase(String email);
    boolean existsByRole_Name(RoleName roleName);
    long countByRole_NameAndActiveTrue(RoleName roleName);
    List<User> findByRole_NameOrderByNameAsc(RoleName roleName);
    List<User> findAllByOrderByIdAsc();
    long countByActiveTrue();
}

