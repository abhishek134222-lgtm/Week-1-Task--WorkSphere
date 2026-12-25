package com.worksphere.dto;

import java.util.List;

public record TeamResponse(
        Long id,
        String name,
        Long managerId,
        String managerName,
        List<UserResponse> members,
        int memberCount) {
}

