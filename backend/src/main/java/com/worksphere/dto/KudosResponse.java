package com.worksphere.dto;

import java.time.Instant;

public record KudosResponse(
        Long id,
        Long taskId,
        String taskTitle,
        String projectName,
        Long senderId,
        String senderName,
        Long recipientId,
        String recipientName,
        String message,
        Instant createdAt) {
}

