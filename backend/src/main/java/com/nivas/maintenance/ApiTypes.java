package com.nivas.maintenance;

import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.List;
import java.util.Locale;

final class ApiTypes {
    private ApiTypes() {}
    record UserView(Long id, String name, String email, Role role, String room, String specialty, String initials, AccountStatus accountStatus) {
        static UserView from(AppUser user) {
            String initials=java.util.Arrays.stream(user.getName().trim().split("\\s+"))
                .filter(part -> !part.isEmpty()).limit(2).map(part -> part.substring(0,1)).reduce("",String::concat).toUpperCase();
            return new UserView(user.getId(),user.getName(),user.getEmail(),user.getRole(),user.getRoom(),user.getSpecialty(),initials,user.getAccountStatus());
        }
    }
    record EventView(Long id, String actorName, String action, String message, Instant createdAt) {
        static EventView from(RequestEvent event) { return new EventView(event.id,event.actorName,event.action,event.message,event.createdAt); }
    }
    record RequestView(Long id,String title,String description,Category category,Priority priority,RequestStatus status,
                       String location,Long residentId,String residentName,Long assigneeId,String assigneeName,
                       Instant createdAt,Instant updatedAt,String photo,List<EventView> history) {}
    record NewRequest(@NotBlank @Size(max=150) String title,
                      @NotBlank @Size(max=4000) String description,
                      @NotNull Category category,@NotNull Priority priority,
                      @NotBlank @Size(max=100) String location,
                      @Size(max=2800000) String photo) {}
    record UpdateRequest(@NotNull RequestAction action,Long assigneeId,@Size(max=2000) String comment) {}
    record NewNotice(@NotBlank @Size(max=150) String title,@NotBlank @Size(max=4000) String body,
                     @NotBlank @Size(max=100) String tag) {}
    record NoticeView(Long id,String title,String body,Instant date,String tag,String author) {
        static NoticeView from(Notice notice) { return new NoticeView(notice.id,notice.title,notice.body,notice.date,notice.tag,notice.author); }
    }
    record NewUser(@NotBlank @Size(max=100) String name,@NotBlank @Email @Size(max=255) String email,
                   @NotBlank @Size(min=12,max=72) String password,@NotNull Role role,
                   @Size(max=100) String room,@Size(max=100) String specialty) {
        NewUser {
            name=name==null?null:name.trim();
            email=email==null?null:email.trim().toLowerCase(Locale.ROOT);
            room=room==null?null:room.trim();
            specialty=specialty==null?null:specialty.trim();
        }
    }
    record RegisterResident(@NotBlank @Size(max=100) String name,@NotBlank @Email @Size(max=255) String email,
                            @NotBlank @Size(min=12,max=72) String password,@NotBlank @Size(max=100) String room) {
        RegisterResident {
            name=name==null?null:name.trim();
            email=email==null?null:email.trim().toLowerCase(Locale.ROOT);
            room=room==null?null:room.trim();
        }
    }
    record Approval(@NotNull ApprovalDecision decision) {}
}
