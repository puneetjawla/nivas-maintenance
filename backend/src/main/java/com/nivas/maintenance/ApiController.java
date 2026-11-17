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
        if(input.password().getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Password must fit within 72 UTF-8 bytes.");
        if(users.findByEmailIgnoreCase(input.email().trim()).isPresent()) throw new ResponseStatusException(HttpStatus.CONFLICT,"An account already uses this email.");
        return UserView.from(users.save(new AppUser(input.name().trim(),input.email().trim().toLowerCase(),passwords.encode(input.password()),input.role(),input.room(),input.specialty())));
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
}
