package com.taskly.backend.security;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.List;

@Configuration
public class PathsConfig {

    @Bean(name = "publicPaths")
    public List<String> publicPaths(){
        return List.of(
                "/api/auth/register",
                "/api/auth/login",
                "/api/swagger-ui.html",
                "/swagger-ui/**",
                "/api/v3/api-docs/**",
                "/swagger-resources/**",
                "/swagger-ui.html",
                "/webjars/**"
        );
    }

    @Bean(name = "securedPaths")
    public List<String> securedPaths(){
        return List.of(
                "/api/organisation/register",
                "/api/organisation/join"
        );
    }

    @Bean(name = "managerPaths")
    public List<String> managerPaths() {
        return List.of(
                "/api/project/create",
                "/api/project/*/members/*/role"
        );
    }

    @Bean(name = "employeePaths")
    public List<String> employeePaths(){
        return List.of(
                "/api/project/*/join"
        );
    }

    @Bean(name = "orgMemberPaths")
    public List<String> orgMemberPaths() {
        return List.of(
                "/api/organisation",
                "/api/organisation/members",
                "/api/organisation/leave",
                "/api/project",
                "/api/project/*",
                "/api/project/*/leave",
                "/api/project/*/task/*/cancel",
                "/api/project/*/task/*/reopen",
                "/api/project/*/members",
                "/api/project/*/task/create",
                "/api/project/*/tasks/*/assignees/options",
                "/api/project/*/tasks/*/assignees",
                "/api/project/*/tasks/*/assignee",
                "/api/project/*/tasks",
                "/api/project/*/task/*",
                "/api/project/*/task/*/assignees/me/status",
                "/api/project/*/task/*/assignees/me",
                "/api/project/*/task/*/assignees/*"
        );
    }
}
