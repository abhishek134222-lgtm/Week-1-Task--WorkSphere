package com.worksphere.repository;

public interface ProjectTaskCounts {
    Long getProjectId();
    long getTotalTasks();
    long getCompletedTasks();
}
