package com.nivas.maintenance;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import static com.nivas.maintenance.ApiTypes.*;

@Service @Transactional
class RequestService {
    private final UserRepository users;
    private final RequestRepository requests;
    private final EventRepository events;
    RequestService(UserRepository users, RequestRepository requests, EventRepository events) {
        this.users=users; this.requests=requests; this.events=events;
    }
    AppUser person(String email) { return users.findByEmailIgnoreCase(email).orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Please sign in again.")); }
    void require(boolean condition,String message) { if(!condition) throw new ResponseStatusException(HttpStatus.FORBIDDEN,message); }
    private void state(boolean condition,String message) { if(!condition) throw new ResponseStatusException(HttpStatus.CONFLICT,message); }
    @Transactional(readOnly=true)
    List<RequestView> list(String email) {
        AppUser person=person(email);
        List<MaintenanceRequest> values=switch(person.getRole()) {
            case MANAGER -> requests.findAllByOrderByCreatedAtDesc();
            case RESIDENT -> requests.findByResidentIdOrderByCreatedAtDesc(person.getId());
            case WORKER -> requests.findByAssigneeIdOrderByCreatedAtDesc(person.getId());
        };
        return values.stream().map(this::view).toList();
    }
    @Transactional(readOnly=true)
    RequestView get(Long id,String email) { return view(access(id,person(email))); }
    private MaintenanceRequest access(Long id,AppUser person) {
        MaintenanceRequest request=requests.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,"Request not found."));
        require(person.getRole()==Role.MANAGER || request.resident.getId().equals(person.getId()) ||
            (request.assignee!=null && request.assignee.getId().equals(person.getId())),"You cannot access this request.");
        return request;
    }
    RequestView create(NewRequest input,String email) {
        AppUser person=person(email);
        require(person.getRole()!=Role.WORKER,"Workers cannot submit resident requests.");
        validatePhoto(input.photo());
        MaintenanceRequest request=new MaintenanceRequest();
        request.title=input.title().trim(); request.description=input.description().trim();
        request.category=input.category(); request.priority=input.priority(); request.location=input.location().trim();
        request.photo=input.photo()==null || input.photo().isBlank()?null:input.photo();
        request.resident=person; request.status=RequestStatus.OPEN;
        request.createdAt=Instant.now(); request.updatedAt=request.createdAt;
        requests.save(request);
        event(request,person.getName(),"CREATED","Request submitted.",request.createdAt);
        return view(request);
    }
    RequestView update(Long id,UpdateRequest input,String email) {
        AppUser person=person(email);
        MaintenanceRequest request=access(id,person);
        String message;
        switch(input.action()) {
            case ASSIGN -> {
                require(person.getRole()==Role.MANAGER,"Only a manager can assign workers.");
                state(request.status==RequestStatus.OPEN || request.status==RequestStatus.ASSIGNED,"Only open or assigned requests can be assigned.");
                if(input.assigneeId()==null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Choose a worker.");
                AppUser worker=users.findById(input.assigneeId()).orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,"Worker not found."));
                if(worker.getRole()!=Role.WORKER) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Assign a maintenance worker.");
                request.assignee=worker; request.status=RequestStatus.ASSIGNED; message="Assigned to "+worker.getName()+".";
            }
            case START -> {
                require(person.getRole()==Role.WORKER && request.assignee!=null && request.assignee.getId().equals(person.getId()),"Only the assigned worker can start this request.");
                state(request.status==RequestStatus.ASSIGNED,"Only an assigned request can be started.");
                request.status=RequestStatus.IN_PROGRESS; message="Work started.";
            }
            case COMPLETE -> {
                require(person.getRole()==Role.WORKER && request.assignee!=null && request.assignee.getId().equals(person.getId()),"Only the assigned worker can complete this request.");
                state(request.status==RequestStatus.IN_PROGRESS,"Start the work before marking it complete.");
                request.status=RequestStatus.AWAITING_CONFIRMATION; message="Work completed. Awaiting resident confirmation.";
            }
            case CONFIRM -> {
                require(request.resident.getId().equals(person.getId()),"Only the resident who submitted this request can confirm it.");
                state(request.status==RequestStatus.AWAITING_CONFIRMATION,"Only completed work can be confirmed.");
                request.status=RequestStatus.RESOLVED; message="Resident confirmed the issue is resolved.";
            }
            case REOPEN -> {
                require(request.resident.getId().equals(person.getId()),"Only the resident who submitted this request can reopen it.");
                state(request.status==RequestStatus.RESOLVED || request.status==RequestStatus.AWAITING_CONFIRMATION,"Only completed or resolved requests can be reopened.");
                if(input.comment()==null || input.comment().isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Tell us why the issue needs more work.");
                request.status=RequestStatus.OPEN; request.assignee=null; message=input.comment().trim();
            }
            case COMMENT -> {
                if(input.comment()==null || input.comment().isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Enter a comment.");
                message=input.comment().trim();
            }
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Unknown action.");
        }
        request.updatedAt=Instant.now();
        event(request,person.getName(),input.action().name(),message,request.updatedAt);
        requests.saveAndFlush(request);
        return view(request);
    }
    void event(MaintenanceRequest request,String actor,String action,String message,Instant time) {
        RequestEvent event=new RequestEvent(); event.request=request; event.actorName=actor;
        event.action=action; event.message=message; event.createdAt=time; events.save(event);
    }
    RequestView view(MaintenanceRequest request) {
        return new RequestView(request.id,request.title,request.description,request.category,request.priority,request.status,
            request.location,request.resident.getId(),request.resident.getName(),request.assignee==null?null:request.assignee.getId(),
            request.assignee==null?null:request.assignee.getName(),request.createdAt,request.updatedAt,request.photo,
            events.findByRequestIdOrderByCreatedAtAscIdAsc(request.id).stream().map(EventView::from).toList());
    }
    private void validatePhoto(String photo) {
        if(photo==null || photo.isBlank()) return;
        if(!photo.matches("^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$")) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Attach a PNG, JPEG or WebP image.");
        try {
            int separator=photo.indexOf(',');
            byte[] data=Base64.getDecoder().decode(photo.substring(separator+1));
            boolean png=data.length>=8 && data[0]==(byte)0x89 && data[1]==0x50 && data[2]==0x4e && data[3]==0x47;
            boolean jpg=data.length>=3 && data[0]==(byte)0xff && data[1]==(byte)0xd8 && data[2]==(byte)0xff;
            boolean webp=data.length>=12 && data[0]=='R' && data[1]=='I' && data[2]=='F' && data[3]=='F' && data[8]=='W' && data[9]=='E' && data[10]=='B' && data[11]=='P';
            boolean matches=(photo.startsWith("data:image/png;") && png)||(photo.startsWith("data:image/jpeg;") && jpg)||(photo.startsWith("data:image/webp;") && webp);
            if(data.length>2*1024*1024 || !matches) throw new IllegalArgumentException();
        } catch(IllegalArgumentException error) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Attach a valid image smaller than 2 MB."); }
    }
}
