package com.worksphere.dto;

public record LoginResponse(
        String token,
        UserResponse user) {
}

