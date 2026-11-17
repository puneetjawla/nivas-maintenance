package com.nivas.maintenance;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component @Profile("prod")
class ProductionBootstrap implements ApplicationRunner {
    private final UserRepository users;
    private final PasswordEncoder passwords;
    @Value("${nivas.bootstrap.manager-email:}") private String email;
    @Value("${nivas.bootstrap.manager-password:}") private String password;
    @Value("${nivas.bootstrap.manager-name:Property Manager}") private String name;
    ProductionBootstrap(UserRepository users,PasswordEncoder passwords) { this.users=users; this.passwords=passwords; }
    @Override @Transactional public void run(ApplicationArguments args) {
        if(users.count()>0) return;
        if(!email.matches("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$") || password.length()<12 || password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72)
            throw new IllegalStateException("An empty production database requires NIVAS_MANAGER_EMAIL and NIVAS_MANAGER_PASSWORD (12–72 characters).");
        users.save(new AppUser(name,email.trim().toLowerCase(java.util.Locale.ROOT),passwords.encode(password),Role.MANAGER,null,null));
    }
}
