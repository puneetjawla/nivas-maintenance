package com.nivas.maintenance;

import jakarta.validation.Valid;
import org.springframework.boot.availability.ApplicationAvailability;
import org.springframework.boot.availability.ReadinessState;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import static com.nivas.maintenance.ApiTypes.*;

@RestController @RequestMapping("/api")
class ApiController {
    private final RequestService service;
    private final UserRepository users;
    private final NoticeRepository notices;
    private final PasswordEncoder passwords;
    private final Environment environment;
    private final ApplicationAvailability availability;
    ApiController(RequestService service,UserRepository users,NoticeRepository notices,PasswordEncoder passwords,Environment environment,ApplicationAvailability availability) {
        this.service=service; this.users=users; this.notices=notices; this.passwords=passwords; this.environment=environment; this.availability=availability;
    }
    @GetMapping("/health") ResponseEntity<Map<String,Object>> health() {
        boolean demo=environment.acceptsProfiles(Profiles.of("(dev | test) & !prod"));
        boolean ready=availability.getReadinessState()==ReadinessState.ACCEPTING_TRAFFIC;
        return ResponseEntity.status(ready?HttpStatus.OK:HttpStatus.SERVICE_UNAVAILABLE)
            .body(Map.of("application","nivas","status",ready?"UP":"NOT_READY","demoAccounts",demo));
    }
    @GetMapping("/csrf") Map<String,String> csrf(CsrfToken token) { return Map.of("token",token.getToken(),"headerName",token.getHeaderName()); }
    @GetMapping("/me") UserView me(Authentication auth) { return UserView.from(service.person(auth.getName())); }
    @PostMapping("/auth/register") @ResponseStatus(HttpStatus.CREATED) @Transactional
    Map<String,String> register(@Valid @RequestBody RegisterResident input) {
        validatePasswordBytes(input.password());
        if(users.findByEmailIgnoreCase(input.email()).isPresent()) throw new ResponseStatusException(HttpStatus.CONFLICT,"An account already uses this email.");
        AppUser resident=new AppUser(input.name(),input.email(),passwords.encode(input.password()),Role.RESIDENT,input.room(),null);
        resident.accountStatus=AccountStatus.PENDING;
        users.saveAndFlush(resident);
        return Map.of("message","Registration submitted. Your manager must approve your account before you can sign in.","accountStatus","PENDING");
    }
    @GetMapping("/requests") List<RequestView> requests(Authentication auth) { return service.list(auth.getName()); }
    @GetMapping("/requests/{id}") RequestView request(@PathVariable Long id,Authentication auth) { return service.get(id,auth.getName()); }
    @PostMapping("/requests") @ResponseStatus(HttpStatus.CREATED)
    RequestView create(@Valid @RequestBody NewRequest input,Authentication auth) { return service.create(input,auth.getName()); }
    @PatchMapping("/requests/{id}") RequestView update(@PathVariable Long id,@Valid @RequestBody UpdateRequest input,Authentication auth) { return service.update(id,input,auth.getName()); }
    @GetMapping("/workers") List<UserView> workers() { return users.findByRoleOrderByName(Role.WORKER).stream().map(UserView::from).toList(); }
    @GetMapping("/users") List<UserView> people(Authentication auth) {
        service.require(service.person(auth.getName()).getRole()==Role.MANAGER,"Only managers can view all residents.");
        return users.findAll().stream().map(UserView::from).toList();
    }
    @PostMapping("/users") @ResponseStatus(HttpStatus.CREATED) @Transactional
    UserView addPerson(@Valid @RequestBody NewUser input,Authentication auth) {
        service.require(service.person(auth.getName()).getRole()==Role.MANAGER,"Only managers can add people.");
        validatePasswordBytes(input.password());
        if(users.findByEmailIgnoreCase(input.email()).isPresent()) throw new ResponseStatusException(HttpStatus.CONFLICT,"An account already uses this email.");
        return UserView.from(users.saveAndFlush(new AppUser(input.name(),input.email(),passwords.encode(input.password()),input.role(),input.room(),input.specialty())));
    }
    @PatchMapping("/users/{id}/approval") @Transactional
    UserView approvePerson(@PathVariable Long id,@Valid @RequestBody Approval input,Authentication auth) {
        service.require(service.person(auth.getName()).getRole()==Role.MANAGER,"Only managers can approve resident accounts.");
        AppUser resident=users.findByIdForApproval(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,"Resident account not found."));
        if(resident.getRole()!=Role.RESIDENT) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Only resident accounts can be reviewed.");
        if(input.decision()==ApprovalDecision.APPROVE) {
            if(resident.getAccountStatus()==AccountStatus.ACTIVE) throw new ResponseStatusException(HttpStatus.CONFLICT,"This resident account is already active.");
            resident.accountStatus=AccountStatus.ACTIVE;
        } else {
            if(resident.getAccountStatus()!=AccountStatus.PENDING) throw new ResponseStatusException(HttpStatus.CONFLICT,"Only pending resident accounts can be rejected.");
            resident.accountStatus=AccountStatus.REJECTED;
        }
        return UserView.from(users.saveAndFlush(resident));
    }
    @GetMapping("/notices") List<NoticeView> notices() { return notices.findAllByOrderByDateDesc().stream().map(NoticeView::from).toList(); }
    @PostMapping("/notices") @ResponseStatus(HttpStatus.CREATED)
    NoticeView addNotice(@Valid @RequestBody NewNotice input,Authentication auth) {
        AppUser person=service.person(auth.getName());
        service.require(person.getRole()==Role.MANAGER,"Only managers can post notices.");
        Notice notice=new Notice(); notice.title=input.title().trim(); notice.body=input.body().trim();
        notice.tag=input.tag().trim(); notice.author=person.getName(); notice.date=Instant.now();
        return NoticeView.from(notices.save(notice));
    }
    private void validatePasswordBytes(String password) {
        if(password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Password must fit within 72 UTF-8 bytes.");
    }
}
