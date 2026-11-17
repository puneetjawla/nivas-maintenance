package com.nivas.maintenance;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest @AutoConfigureMockMvc @ActiveProfiles("test") @Transactional
class RegistrationIntegrationTest {
    private static final String PASSWORD="Registration123!";
    private static final String MANAGER="manager@nivas.demo";
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired UserRepository users;
    @Autowired RequestRepository requests;
    @Autowired PasswordEncoder passwords;

    @Test void registrationNormalizesFieldsAndRequiresApprovalWithoutSigningIn() throws Exception {
        MockHttpSession browser=new MockHttpSession();
        Map<String,Object> payload=registration("  New.Resident@Example.COM  ");
        payload.put("name","  New Resident  ");
        payload.put("room","  B-401  ");
        mvc.perform(post("/api/auth/register").session(browser).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(payload)))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.message").value("Registration submitted. Your manager must approve your account before you can sign in."))
            .andExpect(jsonPath("$.accountStatus").value("PENDING"))
            .andExpect(jsonPath("$.password").doesNotExist());

        AppUser person=registered("new.resident@example.com");
        assertThat(person.getName()).isEqualTo("New Resident");
        assertThat(person.getEmail()).isEqualTo("new.resident@example.com");
        assertThat(person.getRoom()).isEqualTo("B-401");
        assertThat(person.getRole()).isEqualTo(Role.RESIDENT);
        assertThat(person.getAccountStatus()).isEqualTo(AccountStatus.PENDING);
        assertThat(person.getPassword()).isNotEqualTo(PASSWORD);
        assertThat(passwords.matches(PASSWORD,person.getPassword())).isTrue();
        mvc.perform(get("/api/me").session(browser)).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/requests").session(browser)).andExpect(status().isUnauthorized());
    }

    @Test void pendingResidentCannotSignInOrAccessProtectedDataAndFailuresStayGeneric() throws Exception {
        register("pending@example.com");
        MockHttpSession browser=new MockHttpSession();
        String pendingError=mvc.perform(post("/api/auth/login").session(browser).with(csrf())
                .param("username","pending@example.com").param("password",PASSWORD))
            .andExpect(status().isUnauthorized()).andReturn().getResponse().getContentAsString();
        String unknownError=mvc.perform(post("/api/auth/login").with(csrf())
                .param("username","unknown@example.com").param("password",PASSWORD))
            .andExpect(status().isUnauthorized()).andReturn().getResponse().getContentAsString();
        String incorrectError=mvc.perform(post("/api/auth/login").with(csrf())
                .param("username",MANAGER).param("password","IncorrectPassword123!"))
            .andExpect(status().isUnauthorized()).andReturn().getResponse().getContentAsString();
        assertThat(pendingError).isEqualTo(unknownError).isEqualTo(incorrectError);
        mvc.perform(get("/api/requests").session(browser)).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/users").session(browser)).andExpect(status().isUnauthorized());
    }

    @Test void forgedRoleAndStatusCannotCreateAnApprovedPrivilegedAccount() throws Exception {
        Map<String,Object> payload=registration("forged@example.com");
        payload.put("role","MANAGER");
        payload.put("accountStatus","ACTIVE");
        payload.put("specialty","Management");
        mvc.perform(post("/api/auth/register").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(payload)))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.accountStatus").value("PENDING"));
        AppUser person=registered("forged@example.com");
        assertThat(person.getRole()).isEqualTo(Role.RESIDENT);
        assertThat(person.getAccountStatus()).isEqualTo(AccountStatus.PENDING);
        mvc.perform(post("/api/auth/login").with(csrf()).param("username",person.getEmail()).param("password",PASSWORD))
            .andExpect(status().isUnauthorized());
    }

    @Test void managerApprovalEnablesLoginAndKeepsResidentOwnershipScope() throws Exception {
        register("approved@example.com");
        long id=registered("approved@example.com").getId();
        approval(id,MANAGER,"APPROVE")
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.role").value("RESIDENT"))
            .andExpect(jsonPath("$.accountStatus").value("ACTIVE"))
            .andExpect(jsonPath("$.password").doesNotExist());
        MockHttpSession browser=login("approved@example.com",PASSWORD);
        mvc.perform(get("/api/me").session(browser)).andExpect(status().isOk())
            .andExpect(jsonPath("$.accountStatus").value("ACTIVE"));
        mvc.perform(get("/api/requests").session(browser)).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));

        String request=json.writeValueAsString(Map.of("title","My kitchen tap is leaking","description","The tap needs a replacement washer.",
            "category","PLUMBING","priority","MEDIUM","location","B-401"));
        mvc.perform(post("/api/requests").session(browser).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(request))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.residentId").value(id));
        JsonNode visible=json.readTree(mvc.perform(get("/api/requests").session(browser))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertThat(visible.size()).isEqualTo(1);
        assertThat(visible.get(0).get("residentId").asLong()).isEqualTo(id);
        long someoneElse=requests.findAll().stream().filter(value -> !value.resident.getId().equals(id)).findFirst().orElseThrow().id;
        mvc.perform(get("/api/requests/"+someoneElse).session(browser)).andExpect(status().isForbidden());
    }

    @Test void residentsAndWorkersCannotApproveAccountsOrReadTheManagerDirectory() throws Exception {
        register("restricted@example.com");
        long target=registered("restricted@example.com").getId();
        long own=registered("resident@nivas.demo").getId();
        approval(target,"resident@nivas.demo","APPROVE").andExpect(status().isForbidden());
        approval(own,"resident@nivas.demo","APPROVE").andExpect(status().isForbidden());
        approval(target,"worker@nivas.demo","APPROVE").andExpect(status().isForbidden());
        mvc.perform(get("/api/users").with(user("resident@nivas.demo"))).andExpect(status().isForbidden());
        mvc.perform(get("/api/users").with(user("worker@nivas.demo"))).andExpect(status().isForbidden());
        assertThat(registered("restricted@example.com").getAccountStatus()).isEqualTo(AccountStatus.PENDING);
    }

    @Test void rejectionBlocksLoginButManagerCanLaterApproveAndInvalidTransitionsConflict() throws Exception {
        register("rejected@example.com");
        long id=registered("rejected@example.com").getId();
        approval(id,MANAGER,"REJECT").andExpect(status().isOk()).andExpect(jsonPath("$.accountStatus").value("REJECTED"));
        mvc.perform(post("/api/auth/login").with(csrf()).param("username","rejected@example.com").param("password",PASSWORD))
            .andExpect(status().isUnauthorized());
        approval(id,MANAGER,"REJECT").andExpect(status().isConflict());
        approval(id,MANAGER,"APPROVE").andExpect(status().isOk()).andExpect(jsonPath("$.accountStatus").value("ACTIVE"));
        login("rejected@example.com",PASSWORD);
        approval(id,MANAGER,"APPROVE").andExpect(status().isConflict());
        approval(id,MANAGER,"REJECT").andExpect(status().isConflict());
    }

    @Test void duplicateEmailsAreRejectedCaseInsensitively() throws Exception {
        register("duplicate@example.com");
        long count=users.count();
        mvc.perform(post("/api/auth/register").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(registration("  DUPLICATE@EXAMPLE.COM  "))))
            .andExpect(status().isConflict());
        mvc.perform(post("/api/auth/register").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(registration("RESIDENT@NIVAS.DEMO"))))
            .andExpect(status().isConflict());
        assertThat(users.count()).isEqualTo(count);
    }

    @Test void registrationValidatesInputsAndRequiresCsrf() throws Exception {
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(registration("no-csrf@example.com"))))
            .andExpect(status().isForbidden());
        assertThat(users.findByEmailIgnoreCase("no-csrf@example.com")).isEmpty();
        for(Map.Entry<String,String> invalid:List.of(
                Map.entry("name","   "),Map.entry("email","not-an-email"),
                Map.entry("password","short"),Map.entry("password","A".repeat(73)),
                Map.entry("password","é".repeat(37)),Map.entry("room","   "))) {
            Map<String,Object> payload=registration("invalid@example.com");
            payload.put(invalid.getKey(),invalid.getValue());
            mvc.perform(post("/api/auth/register").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                    .content(json.writeValueAsString(payload)))
                .andExpect(status().isBadRequest());
        }
        assertThat(users.findByEmailIgnoreCase("invalid@example.com")).isEmpty();
    }

    @Test void approvalRequiresCsrfAndTargetsAnExistingResident() throws Exception {
        register("approval-target@example.com");
        long id=registered("approval-target@example.com").getId();
        mvc.perform(patch("/api/users/"+id+"/approval").with(user(MANAGER)).contentType(MediaType.APPLICATION_JSON)
                .content("{\"decision\":\"APPROVE\"}"))
            .andExpect(status().isForbidden());
        mvc.perform(patch("/api/users/"+id+"/approval").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"decision\":\"APPROVE\"}"))
            .andExpect(status().isUnauthorized());
        approval(registered(MANAGER).getId(),MANAGER,"APPROVE").andExpect(status().isBadRequest());
        approval(registered("worker@nivas.demo").getId(),MANAGER,"REJECT").andExpect(status().isBadRequest());
        approval(Long.MAX_VALUE,MANAGER,"APPROVE").andExpect(status().isNotFound());
        approval(id,MANAGER,"PROMOTE").andExpect(status().isBadRequest());
        assertThat(registered("approval-target@example.com").getAccountStatus()).isEqualTo(AccountStatus.PENDING);
    }

    @Test void existingAccountsAndManagerCreatedAccountsStayActive() throws Exception {
        for(String email:List.of(MANAGER,"resident@nivas.demo","worker@nivas.demo")) {
            assertThat(registered(email).getAccountStatus()).isEqualTo(AccountStatus.ACTIVE);
            MockHttpSession browser=login(email,"NivasDemo123!");
            mvc.perform(get("/api/me").session(browser)).andExpect(status().isOk())
                .andExpect(jsonPath("$.accountStatus").value("ACTIVE"));
        }
        String person=json.writeValueAsString(Map.of("name","New Worker","email","new-worker@example.com",
            "password",PASSWORD,"role","WORKER","specialty","Plumbing"));
        mvc.perform(post("/api/users").with(user(MANAGER)).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(person))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.accountStatus").value("ACTIVE"))
            .andExpect(jsonPath("$.password").doesNotExist());
        login("new-worker@example.com",PASSWORD);
        JsonNode directory=json.readTree(mvc.perform(get("/api/users").with(user(MANAGER)))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertThat(directory.size()).isGreaterThan(0);
        directory.forEach(value -> assertThat(value.hasNonNull("accountStatus")).isTrue());
    }

    private Map<String,Object> registration(String email) {
        Map<String,Object> payload=new LinkedHashMap<>();
        payload.put("name","New Resident"); payload.put("email",email);
        payload.put("password",PASSWORD); payload.put("room","B-401");
        return payload;
    }
    private void register(String email) throws Exception {
        mvc.perform(post("/api/auth/register").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(registration(email))))
            .andExpect(status().isCreated());
    }
    private AppUser registered(String email) { return users.findByEmailIgnoreCase(email).orElseThrow(); }
    private MockHttpSession login(String email,String password) throws Exception {
        MvcResult result=mvc.perform(post("/api/auth/login").with(csrf()).param("username",email).param("password",password))
            .andExpect(status().isOk()).andReturn();
        MockHttpSession browser=(MockHttpSession)result.getRequest().getSession(false);
        assertThat(browser).isNotNull();
        return browser;
    }
    private org.springframework.test.web.servlet.ResultActions approval(long id,String actor,String decision) throws Exception {
        return mvc.perform(patch("/api/users/"+id+"/approval").with(user(actor)).with(csrf())
            .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("decision",decision))));
    }
}
