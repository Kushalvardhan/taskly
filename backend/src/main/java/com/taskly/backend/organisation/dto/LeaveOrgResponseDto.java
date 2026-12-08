package com.taskly.backend.organisation.dto;

/**
 * Returned after leaving the organisation: the updated user (no organisation,
 * no role) and a NEW token without the old role, which the client must use.
 */
public record LeaveOrgResponseDto(
        OrganisationUserDto user,
        String jwtToken
) {}
