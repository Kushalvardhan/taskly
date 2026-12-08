package com.taskly.backend.task.dto;

import com.taskly.backend.task.enums.TaskStatus;

/** Result of cancelling or reopening a task. */
public record TaskStatusDto(
        Long taskId,
        TaskStatus status
) {}
