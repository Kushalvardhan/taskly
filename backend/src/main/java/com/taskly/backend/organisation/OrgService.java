package com.taskly.backend.organisation;

import com.taskly.backend.access.OrgAccessService;
import com.taskly.backend.access.UserAccessService;
import com.taskly.backend.exception.BadRequestException;
import com.taskly.backend.exception.FieldValidationException;
import com.taskly.backend.organisation.dto.*;
import com.taskly.backend.project.ProjectMember;
import com.taskly.backend.project.ProjectMemberRepository;
import com.taskly.backend.project.ProjectRole;
import com.taskly.backend.security.util.JwtUtil;
import com.taskly.backend.task.TaskService;
import com.taskly.backend.user.TasklyUser;
import com.taskly.backend.user.TasklyUserRepository;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.Comparator;
import java.util.List;

@Service
@RequiredArgsConstructor
public class OrgService {

    private final OrgRepository orgRepository;
    private final TasklyUserRepository tasklyUserRepository;
    private final JwtUtil jwtUtil;

    private final UserAccessService userAccessService;
    private final OrgAccessService orgAccessService;
    private final ProjectMemberRepository projectMemberRepository;
    private final TaskService taskService;

    @Transactional
    public OrgAuthDataDto registerOrg(
            CreateOrgRequestDto orgDto,
            String email
    ) {
        TasklyUser user = userAccessService.getUserByEmail(email);

        orgAccessService.verifyUserHasNoOrganisation(user);

        // Codes are unique; reject duplicates with a field error instead of
        // letting the database constraint fail with a 500.
        if (orgRepository.findByCode(orgDto.getCode()).isPresent()) {
            throw new FieldValidationException(
                    "code",
                    "This code is already in use"
            );
        }

        Organisation org = new Organisation();

        org.setName(orgDto.getName());
        org.setCode(orgDto.getCode());
        org.setCreatedBy(user);

        Organisation savedOrg = orgRepository.save(org);

        user.setOrganisation(savedOrg);
        user.setOrganisationRole(OrganisationRole.ORGANISATION_MANAGER);

        TasklyUser updatedUser = tasklyUserRepository.save(user);

        // Organisation DTO
        OrganisationResponseDto organisationData =
                new OrganisationResponseDto(
                        savedOrg.getId(),
                        savedOrg.getName(),
                        savedOrg.getCode(),
                        savedOrg.getCreatedBy().getId(),
                        savedOrg.getCreatedAt(),
                        savedOrg.getUpdatedAt()
                );

        // Updated user DTO
        OrganisationUserDto userData =
                new OrganisationUserDto(
                        updatedUser.getId(),
                        updatedUser.getName(),
                        updatedUser.getEmail(),
                        updatedUser.getOrganisationRole().name()
                );

        // Generate JWT with updated role
        String newJwtToken = jwtUtil.generateJwtToken(updatedUser);

        return new OrgAuthDataDto(
                organisationData,
                userData,
                newJwtToken
        );
    }

    @Transactional
    public OrgAuthDataDto joinOrg(
            JoinOrgRequestDto request,
            String email
    ) {

        // 1. Find authenticated user
        TasklyUser user = userAccessService.getUserByEmail(email);

        // 2. Verify user has no existing organisation
        orgAccessService.verifyUserHasNoOrganisation(user);

        // 3. Find organisation
        Organisation org =
                orgAccessService.getOrganisationByCode(
                        request.getOrganisationCode()
                );

        // 4. Update user's organisation and role
        user.setOrganisation(org);
        user.setOrganisationRole(OrganisationRole.EMPLOYEE);


        TasklyUser updatedUser = tasklyUserRepository.save(user);

        // Organisation DTO
        OrganisationResponseDto organisationData =
                new OrganisationResponseDto(
                        org.getId(),
                        org.getName(),
                        org.getCode(),
                        org.getCreatedBy().getId(),
                        org.getCreatedAt(),
                        org.getUpdatedAt()
                );

        // Updated user DTO
        OrganisationUserDto userData =
                new OrganisationUserDto(
                        updatedUser.getId(),
                        updatedUser.getName(),
                        updatedUser.getEmail(),
                        updatedUser.getOrganisationRole().name()
                );

        // Generate JWT with updated role
        String newJwtToken = jwtUtil.generateJwtToken(updatedUser);

        return new OrgAuthDataDto(
                organisationData,
                userData,
                newJwtToken
        );
    }

    /** The caller's organisation. */
    @Transactional
    public OrganisationDetailsDto getOrganisation(String email) {
        TasklyUser user = userAccessService.getUserByEmail(email);
        Organisation org = orgAccessService.getUserOrganisation(user);

        return new OrganisationDetailsDto(
                org.getId(),
                org.getName(),
                org.getCode(),
                org.getCreatedBy().getId(),
                org.getCreatedBy().getName(),
                tasklyUserRepository.countByOrganisation_Id(org.getId()),
                org.getCreatedAt()
        );
    }

    /** Everyone in the caller's organisation: the manager first, then by name. */
    @Transactional
    public List<OrganisationMemberDto> getMembers(String email) {
        TasklyUser user = userAccessService.getUserByEmail(email);
        Organisation org = orgAccessService.getUserOrganisation(user);

        return tasklyUserRepository.findByOrganisation_IdOrderByNameAsc(org.getId())
                .stream()
                .sorted(Comparator.comparing(
                        (TasklyUser member) -> member.getOrganisationRole() != OrganisationRole.ORGANISATION_MANAGER))
                .map(member -> new OrganisationMemberDto(
                        member.getId(),
                        member.getName(),
                        member.getEmail(),
                        member.getOrganisationRole()
                ))
                .toList();
    }

    /**
     * Leaves the organisation. The organisation manager can't leave (there is
     * no way to hand the organisation over), and neither can someone who is
     * the only project manager of a project. The user's project memberships
     * and task assignments in this organisation are removed; tasks they
     * created are kept.
     */
    @Transactional
    public LeaveOrgResponseDto leaveOrganisation(String email) {
        TasklyUser user = userAccessService.getUserByEmail(email);
        Organisation org = orgAccessService.getUserOrganisation(user);

        if (user.getOrganisationRole() == OrganisationRole.ORGANISATION_MANAGER) {
            throw new BadRequestException(
                    "The organisation manager can't leave the organisation"
            );
        }

        List<ProjectMember> memberships =
                projectMemberRepository.findByUser_IdAndProject_Organisation_Id(user.getId(), org.getId());

        List<String> projectsWithoutOtherManager = memberships.stream()
                .filter(m -> m.getProjectRole() == ProjectRole.PROJECT_MANAGER)
                .filter(m -> projectMemberRepository.countByProject_IdAndProjectRole(
                        m.getProject().getId(), ProjectRole.PROJECT_MANAGER) <= 1)
                .map(m -> m.getProject().getName())
                .toList();

        if (!projectsWithoutOtherManager.isEmpty()) {
            throw new BadRequestException(
                    "You are the only project manager of: "
                            + String.join(", ", projectsWithoutOtherManager)
                            + ". Ask the organisation manager to promote someone else first."
            );
        }

        List<Long> projectIds = memberships.stream()
                .map(m -> m.getProject().getId())
                .toList();

        taskService.removeUserFromProjectTasks(user.getId(), projectIds);
        projectMemberRepository.deleteAll(memberships);

        user.setOrganisation(null);
        user.setOrganisationRole(null);
        TasklyUser updatedUser = tasklyUserRepository.save(user);

        OrganisationUserDto userData = new OrganisationUserDto(
                updatedUser.getId(),
                updatedUser.getName(),
                updatedUser.getEmail(),
                null
        );

        // New token without the old role.
        return new LeaveOrgResponseDto(userData, jwtUtil.generateJwtToken(updatedUser));
    }
}