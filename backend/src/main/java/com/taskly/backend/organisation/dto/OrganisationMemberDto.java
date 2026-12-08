package com.taskly.backend.organisation.dto;

import com.taskly.backend.organisation.OrganisationRole;

/** One person in the organisation members list. */
public record OrganisationMemberDto(
        Long userId,
        String name,
        String email,
        OrganisationRole organisationRole
) {}
