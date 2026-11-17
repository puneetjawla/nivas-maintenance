package com.nivas.maintenance;

import jakarta.persistence.*;
import java.time.Instant;

enum Role { MANAGER, RESIDENT, WORKER }
enum AccountStatus { PENDING, ACTIVE, REJECTED }
enum ApprovalDecision { APPROVE, REJECT }
enum Category { PLUMBING, ELECTRICAL, CLEANING, CARPENTRY, OTHER }
enum Priority { LOW, MEDIUM, HIGH }
enum RequestStatus { OPEN, ASSIGNED, IN_PROGRESS, AWAITING_CONFIRMATION, RESOLVED }
enum RequestAction { ASSIGN, START, COMPLETE, CONFIRM, REOPEN, COMMENT }

@Entity @Table(name="app_users")
class AppUser {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id;
    @Column(nullable=false) String name;
    @Column(nullable=false, unique=true) String email;
    @Column(nullable=false) String password;
    @Enumerated(EnumType.STRING) @Column(nullable=false) Role role;
    @Enumerated(EnumType.STRING) @Column(nullable=false, length=20) AccountStatus accountStatus=AccountStatus.ACTIVE;
    String room;
    String specialty;
    protected AppUser() {}
    AppUser(String name, String email, String password, Role role, String room, String specialty) {
        this.name=name; this.email=email; this.password=password; this.role=role; this.room=room; this.specialty=specialty;
    }
    public Long getId() { return id; }
    public String getName() { return name; }
    public String getEmail() { return email; }
    public String getPassword() { return password; }
    public Role getRole() { return role; }
    public AccountStatus getAccountStatus() { return accountStatus; }
    public String getRoom() { return room; }
    public String getSpecialty() { return specialty; }
}

@Entity @Table(name="maintenance_requests")
class MaintenanceRequest {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id;
    @Version @Column(nullable=false) Long version;
    @Column(nullable=false, length=150) String title;
    @Column(nullable=false, length=4000) String description;
    @Enumerated(EnumType.STRING) @Column(nullable=false) Category category;
    @Enumerated(EnumType.STRING) @Column(nullable=false) Priority priority;
    @Enumerated(EnumType.STRING) @Column(nullable=false) RequestStatus status;
    @Column(nullable=false, length=100) String location;
    @ManyToOne(fetch=FetchType.LAZY, optional=false) @JoinColumn(name="resident_id") AppUser resident;
    @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="assignee_id") AppUser assignee;
    @Column(columnDefinition="text") String photo;
    @Column(nullable=false) Instant createdAt;
    @Column(nullable=false) Instant updatedAt;
    protected MaintenanceRequest() {}
}

@Entity @Table(name="request_events")
class RequestEvent {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id;
    @ManyToOne(fetch=FetchType.LAZY, optional=false) @JoinColumn(name="request_id") MaintenanceRequest request;
    @Column(nullable=false) String actorName;
    @Column(nullable=false) String action;
    @Column(nullable=false, length=2000) String message;
    @Column(nullable=false) Instant createdAt;
    protected RequestEvent() {}
}

@Entity @Table(name="notices")
class Notice {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id;
    @Column(nullable=false, length=150) String title;
    @Column(nullable=false, length=4000) String body;
    @Column(nullable=false) String tag;
    @Column(nullable=false) String author;
    @Column(nullable=false) Instant date;
    protected Notice() {}
}
