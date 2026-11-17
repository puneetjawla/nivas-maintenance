package com.nivas.maintenance;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

@Component @Profile("(dev | test) & !prod")
class DemoData implements ApplicationRunner {
    private final UserRepository users;
    private final RequestRepository requests;
    private final NoticeRepository notices;
    private final RequestService service;
    private final PasswordEncoder passwords;
    DemoData(UserRepository users,RequestRepository requests,NoticeRepository notices,RequestService service,PasswordEncoder passwords) {
        this.users=users; this.requests=requests; this.notices=notices; this.service=service; this.passwords=passwords;
    }
    @Override @Transactional
    public void run(ApplicationArguments args) {
        if(users.count()>0) return;
        String hash=passwords.encode("NivasDemo123!");
        AppUser manager=users.save(new AppUser("Aarav Sharma","manager@nivas.demo",hash,Role.MANAGER,null,null));
        AppUser priya=users.save(new AppUser("Priya Mehta","resident@nivas.demo",hash,Role.RESIDENT,"B-204",null));
        AppUser rajesh=users.save(new AppUser("Rajesh Kumar","worker@nivas.demo",hash,Role.WORKER,null,"Plumbing"));
        AppUser suresh=users.save(new AppUser("Suresh Patil","suresh@nivas.demo",hash,Role.WORKER,null,"Electrical"));
        AppUser meena=users.save(new AppUser("Meena Devi","meena@nivas.demo",hash,Role.WORKER,null,"Cleaning"));
        AppUser imran=users.save(new AppUser("Imran Ali","imran@nivas.demo",hash,Role.WORKER,null,"Carpentry"));
        AppUser rohan=users.save(new AppUser("Rohan Verma","rohan@nivas.demo",hash,Role.RESIDENT,"A-103",null));
        AppUser ananya=users.save(new AppUser("Ananya Iyer","ananya@nivas.demo",hash,Role.RESIDENT,"B-302",null));
        AppUser kabir=users.save(new AppUser("Kabir Singh","kabir@nivas.demo",hash,Role.RESIDENT,"A-201",null));
        AppUser fatima=users.save(new AppUser("Fatima Sheikh","fatima@nivas.demo",hash,Role.RESIDENT,"B-105",null));
        seed("Kitchen tap keeps dripping","The kitchen sink tap drips even when fully closed. Please inspect the washer.",Category.PLUMBING,Priority.HIGH,RequestStatus.OPEN,"B-204 · Kitchen",priya,null,0,manager);
        seed("Corridor lights are flickering","Two tube lights in the first-floor corridor flicker throughout the evening.",Category.ELECTRICAL,Priority.HIGH,RequestStatus.IN_PROGRESS,"Block A · First floor",rohan,suresh,1,manager);
        seed("Terrace needs a deep clean","Leaves and debris have collected near the terrace drain.",Category.CLEANING,Priority.MEDIUM,RequestStatus.ASSIGNED,"Block B · Terrace",fatima,meena,1,manager);
        seed("Wardrobe door hinge is loose","The left wardrobe door hangs at an angle and is difficult to close.",Category.CARPENTRY,Priority.MEDIUM,RequestStatus.AWAITING_CONFIRMATION,"B-204 · Bedroom",priya,imran,2,manager);
        seed("Bathroom drain is blocked","Water pools in the bathroom after a shower and drains very slowly.",Category.PLUMBING,Priority.HIGH,RequestStatus.IN_PROGRESS,"B-302 · Bathroom",ananya,rajesh,2,manager);
        seed("Common room fan makes a noise","The ceiling fan makes a rattling sound at higher speeds.",Category.ELECTRICAL,Priority.MEDIUM,RequestStatus.OPEN,"Block A · Common room",kabir,null,3,manager);
        seed("Waste bins need cleaning","Please clean the shared waste bins by the entrance.",Category.CLEANING,Priority.LOW,RequestStatus.RESOLVED,"Block B · Entrance",priya,meena,4,manager);
        seed("Window latch does not close","The window latch is stuck and the window will not close fully.",Category.CARPENTRY,Priority.MEDIUM,RequestStatus.ASSIGNED,"A-103 · Bedroom",rohan,imran,4,manager);
        seed("Drinking water dispenser leaking","A small pool of water collects beneath the dispenser.",Category.PLUMBING,Priority.HIGH,RequestStatus.ASSIGNED,"Block B · Dining area",fatima,rajesh,5,manager);
        seed("Replace notice board cover","The acrylic cover on the ground-floor notice board has cracked.",Category.OTHER,Priority.LOW,RequestStatus.RESOLVED,"Block A · Reception",ananya,imran,6,manager);
        notice("Scheduled water tank cleaning","The overhead water tanks will be cleaned this Saturday from 10:00 AM to 12:00 PM. Please store enough water in advance.","Maintenance",manager.getName(),0);
        notice("A cleaner, greener community","Please separate wet and dry waste before leaving it at the collection point. Thank you for keeping Nivas clean.","Community",manager.getName(),1);
        notice("Maintenance hours","Our on-site maintenance team is available Monday to Saturday, 9:00 AM–6:00 PM. Submit a request here so we can track and assign the work.","Update",manager.getName(),3);
    }
    private void seed(String title,String description,Category category,Priority priority,RequestStatus status,String location,AppUser resident,AppUser worker,int days,AppUser manager) {
        Instant start=Instant.now().minus(days,ChronoUnit.DAYS).minus(4,ChronoUnit.HOURS);
        MaintenanceRequest request=new MaintenanceRequest(); request.title=title; request.description=description;
        request.category=category; request.priority=priority; request.status=status; request.location=location;
        request.resident=resident; request.assignee=worker; request.createdAt=start; request.updatedAt=start;
        requests.save(request);
        service.event(request,resident.getName(),"CREATED","Request submitted.",start);
        if(worker!=null) {
            service.event(request,manager.getName(),"ASSIGN","Assigned to "+worker.getName()+".",start.plus(20,ChronoUnit.MINUTES));
            request.updatedAt=start.plus(20,ChronoUnit.MINUTES);
        }
        if(status==RequestStatus.IN_PROGRESS || status==RequestStatus.AWAITING_CONFIRMATION || status==RequestStatus.RESOLVED) {
            service.event(request,worker.getName(),"START","Work started.",start.plus(1,ChronoUnit.HOURS));
            request.updatedAt=start.plus(1,ChronoUnit.HOURS);
        }
        if(status==RequestStatus.AWAITING_CONFIRMATION || status==RequestStatus.RESOLVED) {
            service.event(request,worker.getName(),"COMPLETE","Work completed. Awaiting resident confirmation.",start.plus(2,ChronoUnit.HOURS));
            request.updatedAt=start.plus(2,ChronoUnit.HOURS);
        }
        if(status==RequestStatus.RESOLVED) {
            service.event(request,resident.getName(),"CONFIRM","Resident confirmed the issue is resolved.",start.plus(3,ChronoUnit.HOURS));
            request.updatedAt=start.plus(3,ChronoUnit.HOURS);
        }
    }
    private void notice(String title,String body,String tag,String author,int days) {
        Notice notice=new Notice(); notice.title=title; notice.body=body; notice.tag=tag; notice.author=author;
        notice.date=Instant.now().minus(days,ChronoUnit.DAYS); notices.save(notice);
    }
}
