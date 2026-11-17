package com.nivas.maintenance;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
class SecurityConfiguration {
    @Bean PasswordEncoder passwordEncoder() { return new BCryptPasswordEncoder(); }

    @Bean UserDetailsService users(UserRepository repository) {
        return email -> {
            AppUser person=repository.findByEmailIgnoreCase(email).orElseThrow(() -> new UsernameNotFoundException("Invalid credentials"));
            return User.withUsername(person.getEmail()).password(person.getPassword()).roles(person.getRole().name())
                .disabled(person.getAccountStatus()!=AccountStatus.ACTIVE).build();
        };
    }

    @Bean SecurityFilterChain security(HttpSecurity http) throws Exception {
        return http.authorizeHttpRequests(auth -> auth
                .requestMatchers("/api/health", "/api/csrf", "/api/auth/login", "/api/auth/register").permitAll()
                .requestMatchers(HttpMethod.GET, "/", "/index.html", "/styles.css", "/app.js", "/favicon.svg", "/assets/**").permitAll()
                .requestMatchers("/api/**").authenticated()
                .anyRequest().permitAll())
            .formLogin(login -> login.loginProcessingUrl("/api/auth/login")
                .successHandler((req,res,authentication) -> {
                    res.setContentType("application/json"); res.getWriter().write("{\"authenticated\":true}");
                })
                .failureHandler((req,res,error) -> {
                    res.setStatus(401); res.setContentType("application/json"); res.getWriter().write("{\"message\":\"Email or password is incorrect, or your account is not approved yet.\"}");
                }))
            .logout(logout -> logout.logoutUrl("/api/auth/logout")
                .logoutSuccessHandler((req,res,authentication) -> {
                    res.setContentType("application/json"); res.getWriter().write("{\"authenticated\":false}");
                }))
            .exceptionHandling(errors -> errors
                .authenticationEntryPoint((req,res,error) -> {
                    res.setStatus(401); res.setContentType("application/json"); res.getWriter().write("{\"message\":\"Please sign in to continue.\"}");
                })
                .accessDeniedHandler((req,res,error) -> {
                    res.setStatus(403); res.setContentType("application/json"); res.getWriter().write("{\"message\":\"Action not allowed. Refresh and try again.\"}");
                }))
            .build();
    }
}
