package com.nivas.maintenance;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.availability.ApplicationAvailability;
import org.springframework.boot.availability.AvailabilityChangeEvent;
import org.springframework.boot.availability.ReadinessState;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import java.util.Map;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest @AutoConfigureMockMvc @ActiveProfiles("test") @Transactional
class MaintenanceIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired UserRepository users;
    @Autowired RequestRepository requests;
    @Autowired ApplicationContext applicationContext;
    @Autowired ApplicationAvailability availability;

    @Test void healthOnlySucceedsWhenApplicationIsReady() throws Exception {
        ReadinessState original=availability.getReadinessState();
        try {
            AvailabilityChangeEvent.publish(applicationContext,ReadinessState.REFUSING_TRAFFIC);
            mvc.perform(get("/api/health"))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.application").value("nivas"))
                .andExpect(jsonPath("$.status").value("NOT_READY"))
                .andExpect(jsonPath("$.demoAccounts").value(true));

            AvailabilityChangeEvent.publish(applicationContext,ReadinessState.ACCEPTING_TRAFFIC);
            mvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.application").value("nivas"))
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.demoAccounts").value(true));
        } finally {
            AvailabilityChangeEvent.publish(applicationContext,original);
        }
    }

    @Test void authenticationAndCsrfAreRequired() throws Exception {
        mvc.perform(get("/api/health")).andExpect(status().isOk()).andExpect(jsonPath("$.application").value("nivas"));
        mvc.perform(get("/api/requests")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/requests").with(user("resident@nivas.demo")).contentType(MediaType.APPLICATION_JSON).content(newRequest()))
            .andExpect(status().isForbidden());
        mvc.perform(post("/api/auth/login").with(csrf()).param("username","manager@nivas.demo").param("password","wrong-password"))
            .andExpect(status().isUnauthorized());
    }
    @Test void loginCreatesSessionAndDoesNotExposePassword() throws Exception {
        var result=mvc.perform(post("/api/auth/login").with(csrf()).param("username","manager@nivas.demo").param("password","NivasDemo123!"))
            .andExpect(status().isOk()).andReturn();
        MockHttpSession session=(MockHttpSession)result.getRequest().getSession(false);
        mvc.perform(get("/api/me").session(session)).andExpect(status().isOk()).andExpect(jsonPath("$.role").value("MANAGER"))
            .andExpect(jsonPath("$.password").doesNotExist());
    }
    @Test void residentOnlySeesTheirRequests() throws Exception {
        String response=mvc.perform(get("/api/requests").with(user("resident@nivas.demo")))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        long resident=users.findByEmailIgnoreCase("resident@nivas.demo").orElseThrow().getId();
        JsonNode values=json.readTree(response); assertThat(values.size()).isGreaterThan(0);
        values.forEach(value -> assertThat(value.get("residentId").asLong()).isEqualTo(resident));
        var other=requests.findAll().stream().filter(value -> !value.resident.getId().equals(resident)).findFirst().orElseThrow();
        mvc.perform(get("/api/requests/"+other.id).with(user("resident@nivas.demo"))).andExpect(status().isForbidden());
    }
    @Test void completeWorkflowRequiresCorrectRolesAndTransitions() throws Exception {
        long id=createRequest();
        long worker=users.findByEmailIgnoreCase("worker@nivas.demo").orElseThrow().getId();
        action(id,"resident@nivas.demo",Map.of("action","ASSIGN","assigneeId",worker),403);
        action(id,"manager@nivas.demo",Map.of("action","ASSIGN","assigneeId",worker),200);
        action(id,"worker@nivas.demo",Map.of("action","COMPLETE"),409);
        action(id,"manager@nivas.demo",Map.of("action","START"),403);
        action(id,"worker@nivas.demo",Map.of("action","START"),200);
        action(id,"worker@nivas.demo",Map.of("action","COMPLETE"),200);
        action(id,"manager@nivas.demo",Map.of("action","CONFIRM"),403);
        action(id,"resident@nivas.demo",Map.of("action","CONFIRM"),200);
        mvc.perform(get("/api/requests/"+id).with(user("resident@nivas.demo")))
            .andExpect(jsonPath("$.status").value("RESOLVED")).andExpect(jsonPath("$.history.length()").value(5));
        action(id,"resident@nivas.demo",Map.of("action","REOPEN","comment","Still dripping after the repair."),200);
        mvc.perform(get("/api/requests/"+id).with(user("resident@nivas.demo")))
            .andExpect(jsonPath("$.status").value("OPEN")).andExpect(jsonPath("$.assigneeId").isEmpty());
        mvc.perform(get("/api/requests/"+id).with(user("worker@nivas.demo"))).andExpect(status().isForbidden());
    }
    @Test void workerOnlySeesAssignedRequestsWithCorrectWorkerIdentity() throws Exception {
        long worker=users.findByEmailIgnoreCase("worker@nivas.demo").orElseThrow().getId();
        String response=mvc.perform(get("/api/requests").with(user("worker@nivas.demo")))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        JsonNode values=json.readTree(response); assertThat(values.size()).isGreaterThan(0);
        values.forEach(value -> {
            assertThat(value.get("assigneeId").asLong()).isEqualTo(worker);
            assertThat(value.get("assigneeName").asText()).isEqualTo("Rajesh Kumar");
        });
        var other=requests.findAll().stream().filter(value -> value.assignee==null).findFirst().orElseThrow();
        mvc.perform(get("/api/requests/"+other.id).with(user("worker@nivas.demo"))).andExpect(status().isForbidden());
    }
    @Test void validatesInputAndRejectsFakeImage() throws Exception {
        mvc.perform(post("/api/requests").with(user("resident@nivas.demo")).with(csrf())
            .contentType(MediaType.APPLICATION_JSON).content("{}"))
            .andExpect(status().isBadRequest());
        String payload=json.writeValueAsString(Map.of("title","Broken tap","description","Please repair it","category","PLUMBING","priority","HIGH","location","B-204","photo","data:image/png;base64,aGVsbG8="));
        mvc.perform(post("/api/requests").with(user("resident@nivas.demo")).with(csrf())
            .contentType(MediaType.APPLICATION_JSON).content(payload)).andExpect(status().isBadRequest());
    }
    @Test void onlyManagersCanPublishNoticesOrReadDirectory() throws Exception {
        String notice=json.writeValueAsString(Map.of("title","Water update","body","Tank cleaning tomorrow","tag","Maintenance"));
        mvc.perform(post("/api/notices").with(user("resident@nivas.demo")).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(notice)).andExpect(status().isForbidden());
        mvc.perform(get("/api/users").with(user("resident@nivas.demo"))).andExpect(status().isForbidden());
        mvc.perform(post("/api/notices").with(user("manager@nivas.demo")).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(notice)).andExpect(status().isCreated());
        mvc.perform(get("/api/notices").with(user("resident@nivas.demo"))).andExpect(status().isOk());
    }
    @Test void managerCanCreatePeopleWithHashedPasswords() throws Exception {
        String payload=json.writeValueAsString(Map.of("name","New Resident","email","new@example.com","password","LongPassword123!","role","RESIDENT","room","A-104"));
        mvc.perform(post("/api/users").with(user("manager@nivas.demo")).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(payload))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.password").doesNotExist());
        assertThat(users.findByEmailIgnoreCase("new@example.com").orElseThrow().getPassword()).startsWith("$2a$");
    }
    private String newRequest() throws Exception {
        return json.writeValueAsString(Map.of("title","A new leaking tap","description","The tap needs a new washer.","category","PLUMBING","priority","HIGH","location","B-204"));
    }
    private long createRequest() throws Exception {
        var result=mvc.perform(post("/api/requests").with(user("resident@nivas.demo")).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(newRequest()))
            .andExpect(status().isCreated()).andReturn();
        return json.readTree(result.getResponse().getContentAsString()).get("id").asLong();
    }
    private void action(long id,String email,Map<String,Object> payload,int status) throws Exception {
        mvc.perform(patch("/api/requests/"+id).with(user(email)).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(payload)))
            .andExpect(status().is(status));
    }
}
