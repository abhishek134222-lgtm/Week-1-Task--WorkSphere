package com.worksphere.dto;

public record UserResponse(
        Long id,
        String name,
        String email,
        String role,
        boolean active) {
}

