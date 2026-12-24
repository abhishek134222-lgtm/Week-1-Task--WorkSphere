package com.worksphere.model;

public record Task(Long id, String title, TaskStatus status) {
}