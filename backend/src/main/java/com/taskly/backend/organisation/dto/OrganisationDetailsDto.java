package com.taskly.backend.organisation.dto;

import java.time.Instant;

/** The caller's organisation, as shown on the organisation page and in the header. */
public record OrganisationDetailsDto(
        Long id,
        String name,
        String code,
        Long createdById,
        String createdByName,
        long memberCount,
        Instant createdAt
) {}
