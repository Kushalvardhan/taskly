package com.taskly.backend.user;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.scheduling.config.Task;

import java.util.List;
import java.util.Optional;

public interface TasklyUserRepository extends JpaRepository<TasklyUser, Long> {
    Optional<TasklyUser> findUserByEmail(String username);

    List<TasklyUser> findByOrganisation_IdOrderByNameAsc(Long organisationId);

    long countByOrganisation_Id(Long organisationId);
}
