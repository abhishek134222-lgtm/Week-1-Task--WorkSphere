package com.worksphere.service;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicLong;

import org.springframework.stereotype.Service;

import com.worksphere.dto.TaskRequest;
import com.worksphere.model.Task;
import com.worksphere.model.TaskStatus;

@Service
public class TaskService {
    private final List<Task> tasks = new CopyOnWriteArrayList<>();
    private final AtomicLong nextId = new AtomicLong(1);

    public List<Task> findAll() {
        return List.copyOf(tasks);
    }

    public Task create(TaskRequest request) {
        TaskStatus status = request.status() == null ? TaskStatus.TODO : request.status();
        Task task = new Task(nextId.getAndIncrement(), request.title().trim(), status);
        tasks.add(task);
        return task;
    }
}