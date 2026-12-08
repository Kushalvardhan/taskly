package com.taskly.backend.project;

import com.taskly.backend.access.OrgAccessService;
import com.taskly.backend.access.ProjectAccessService;
import com.taskly.backend.access.UserAccessService;
import com.taskly.backend.exception.BadRequestException;
import com.taskly.backend.exception.ResourceNotFoundException;
import com.taskly.backend.organisation.Organisation;
import com.taskly.backend.organisation.OrganisationRole;
import com.taskly.backend.task.TaskService;
import com.taskly.backend.project.dto.*;
import com.taskly.backend.user.TasklyUser;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@RequiredArgsConstructor
public class ProjectService {

    private final ProjectRepository projectRepository;
    private final ProjectMemberRepository projectMemberRepository;

    private final ProjectAccessService projectAccessService;
    private final UserAccessService userAccessService;
    private final OrgAccessService orgAccessService;
    private final TaskService taskService;

    @Transactional(readOnly = true)
    public List<ProjectListDto> getAllProjects(String email) {
        TasklyUser user = userAccessService.getUserByEmail(email);

        Organisation organisation =
                orgAccessService.getUserOrganisation(user);

        return projectRepository.findProjectSummaries(
                organisation.getId(),
                user.getId()
        );
    }

    //Create Project (Organisation Manager)
    @Transactional
    public OrgProject createProject(CreateProjReqDto request, String email) {

        TasklyUser user = userAccessService.getUserByEmail(email);

        orgAccessService.verifyOrganisationManager(user);

        Organisation organisation =
                orgAccessService.getUserOrganisation(user);

        OrgProject project = new OrgProject();

        project.setName(request.name());
        project.setDescription(request.description());
        project.setOrganisation(organisation);

        OrgProject savedProject = projectRepository.save(project);

        // Add creator as project manager
        ProjectMember member = new ProjectMember();

        member.setProject(savedProject);
        member.setUser(user);
        member.setProjectRole(ProjectRole.PROJECT_MANAGER);

        projectMemberRepository.save(member);

        return savedProject;
    }

    //Join Project
    @Transactional
    public ProjectMemberDto joinProject(String email, Long projectId) {
        TasklyUser user = userAccessService.getUserByEmail(email);

        OrgProject project =
                projectAccessService.getProjectForUser(projectId, user);

        boolean alreadyJoined =
                projectMemberRepository.existsByProjectAndUser(project, user);

        if (alreadyJoined) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "You have already joined this project"
            );
        }

        ProjectMember projectMember = new ProjectMember();

        projectMember.setProject(project);
        projectMember.setUser(user);
        projectMember.setProjectRole(ProjectRole.MEMBER);

        ProjectMember savedMember =
                projectMemberRepository.save(projectMember);

        return new ProjectMemberDto(
                savedMember.getId(),
                savedMember.getProject().getId(),
                savedMember.getUser().getId(),
                savedMember.getProjectRole(),
                savedMember.getJoinedAt()
        );
    }

    @Transactional(readOnly = true)
    public ViewProjectDto getProject(String email, Long projectId) {

        TasklyUser user = userAccessService.getUserByEmail(email);

        OrgProject project =
                projectAccessService.getProjectForUser(projectId, user);

        return new ViewProjectDto(
                project.getId(),
                project.getName(),
                project.getDescription(),
                project.getOrganisation().getName(),
                project.getOrganisation().getCreatedBy().getName(),
                project.getCreatedAt()
        );
    }

    @Transactional
    public List<ProjectMemberListDto> getMembers(String email, Long projectId){
        TasklyUser user = userAccessService.getUserByEmail(email);

        projectAccessService.getProjectForUser(projectId, user);

        return projectMemberRepository.findProjectMembers(projectId);
    }

    @Transactional
    public UpdateProjectRoleDto projectRoleUpdate(
            String email,
            Long projectId,
            Long userId,
            UpdateProjectRoleRequestDto request) {

        TasklyUser currentUser =
                userAccessService.getUserByEmail(email);

        projectAccessService.getProjectForUser(projectId, currentUser);

        orgAccessService.verifyOrganisationManager(currentUser);

        ProjectMember targetMembership =
                projectMemberRepository.findByProject_IdAndUser_Id(
                        projectId,
                        userId
                ).orElseThrow(() ->
                        new ResourceNotFoundException(
                                "The specified user is not a member of this project"
                        )
                );

        ProjectRole currentRole = targetMembership.getProjectRole();
        ProjectRole requestedRole = request.role();

        if (currentRole == requestedRole) {
            return new UpdateProjectRoleDto(
                    projectId,
                    userId,
                    currentRole
            );
        }

        targetMembership.setProjectRole(requestedRole);

        return new UpdateProjectRoleDto(
                projectId,
                userId,
                requestedRole
        );
    }

    /**
     * Leaves a project. The organisation manager can't leave (they couldn't
     * rejoin, since joining is employee-only), and neither can the last
     * project manager. The user's assignments in the project are removed.
     */
    @Transactional
    public void leaveProject(String email, Long projectId) {
        TasklyUser user = userAccessService.getUserByEmail(email);
        projectAccessService.getProjectForUser(projectId, user);

        ProjectMember membership =
                projectAccessService.getProjectMembership(projectId, user.getId());

        if (user.getOrganisationRole() == OrganisationRole.ORGANISATION_MANAGER) {
            throw new BadRequestException(
                    "The organisation manager can't leave projects"
            );
        }

        if (membership.getProjectRole() == ProjectRole.PROJECT_MANAGER
                && projectMemberRepository.countByProject_IdAndProjectRole(
                        projectId, ProjectRole.PROJECT_MANAGER) <= 1) {
            throw new BadRequestException(
                    "You are the only project manager of this project. "
                            + "Ask the organisation manager to promote someone else before leaving."
            );
        }

        taskService.removeUserFromProjectTasks(user.getId(), List.of(projectId));
        projectMemberRepository.delete(membership);
    }
}
