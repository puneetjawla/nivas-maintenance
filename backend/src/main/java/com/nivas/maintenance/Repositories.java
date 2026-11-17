package com.nivas.maintenance;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

interface UserRepository extends JpaRepository<AppUser,Long> {
    Optional<AppUser> findByEmailIgnoreCase(String email);
    List<AppUser> findByRoleOrderByName(Role role);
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
