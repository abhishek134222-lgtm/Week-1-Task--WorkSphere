package com.worksphere.dto;

import java.time.Instant;
import com.worksphere.model.JoinRequestStatus;
import com.worksphere.model.RoleName;

public record JoinRequestResponse(
        Long id,
        String name,
        String email,
        RoleName requestedRole,
        JoinRequestStatus status,
        Long decidedById,
        String decidedByName,
        Instant decidedAt,
        Instant createdAt) {
}

