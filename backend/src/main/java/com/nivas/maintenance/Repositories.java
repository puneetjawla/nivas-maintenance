package com.nivas.maintenance;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;

interface UserRepository extends JpaRepository<AppUser,Long> {
    Optional<AppUser> findByEmailIgnoreCase(String email);
    List<AppUser> findByRoleOrderByName(Role role);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select person from AppUser person where person.id = :id")
    Optional<AppUser> findByIdForApproval(@Param("id") Long id);
}
interface RequestRepository extends JpaRepository<MaintenanceRequest,Long> {
    List<MaintenanceRequest> findAllByOrderByCreatedAtDesc();
    List<MaintenanceRequest> findByResidentIdOrderByCreatedAtDesc(Long id);
    List<MaintenanceRequest> findByAssigneeIdOrderByCreatedAtDesc(Long id);
}
interface EventRepository extends JpaRepository<RequestEvent,Long> {
    List<RequestEvent> findByRequestIdOrderByCreatedAtAscIdAsc(Long requestId);
}
interface NoticeRepository extends JpaRepository<Notice,Long> {
    List<Notice> findAllByOrderByDateDesc();
}
