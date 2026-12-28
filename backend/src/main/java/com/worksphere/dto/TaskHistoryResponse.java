package com.worksphere.dto;

import java.util.List;

public record TaskHistoryResponse(
        List<TaskResponse> content,
        int page,
        int size,
        long totalElements,
        int totalPages,
        long completed,
        long onTime,
        long late) {
}

