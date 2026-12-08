package com.taskly.backend.task;

import com.taskly.backend.access.ProjectAccessService;
import com.taskly.backend.access.TaskAccessService;
import com.taskly.backend.access.UserAccessService;
import com.taskly.backend.exception.ResourceNotFoundException;
import com.taskly.backend.project.*;
import com.taskly.backend.task.dto.*;
import com.taskly.backend.task.dto.projection.*;
import com.taskly.backend.task.enums.TaskPriority;
import com.taskly.backend.task.enums.TaskScope;
import com.taskly.backend.task.enums.TaskStatus;
import com.taskly.backend.task.enums.TaskType;
import com.taskly.backend.user.TasklyUser;
import com.taskly.backend.user.TasklyUserRepository;
import lombok.RequiredArgsConstructor;
import com.taskly.backend.exception.BadRequestException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.JpaSort;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class TaskService {
    
    private final TaskRepository taskRepository;
    private final TasklyUserRepository tasklyUserRepository;
    private final ProjectMemberRepository projectMemberRepository;
    private final TaskAssigneeRepository taskAssigneeRepository;

    private final UserAccessService userAccessService;
    private final ProjectAccessService projectAccessService;
    private final TaskAccessService taskAccessService;

    @Transactional
    public TaskResponseDto createTask(String email, Long projectId, CreateTaskRequestDto request) {
        // Find authenticated user
        TasklyUser currentUser =
                userAccessService.getUserByEmail(email);

        // Verify project access
        OrgProject project =
                projectAccessService.getProjectForUser(
                        projectId,
                        currentUser
                );

        // Verify project membership
        ProjectMember membership =
                projectAccessService.getProjectMembership(
                        projectId,
                        currentUser.getId()
                );

        ProjectRole role = membership.getProjectRole();

        // Create task
        Task task = new Task();

        task.setProject(project);
        task.setCreator(currentUser);
        task.setTitle(request.title());
        task.setDescription(request.description());
        task.setStartDate(request.startDate());
        task.setDeadline(request.deadline());
        task.setType(request.type());
        task.setPriority(request.priority());
        task.setStatus(TaskStatus.TODO);

        Task savedTask = taskRepository.save(task);

        TaskAssignee savedAssignee = null;

        // Automatically assign the creator if they are a MEMBER
        if (role == ProjectRole.MEMBER) {

            TaskAssignee taskAssignee = new TaskAssignee();

            taskAssignee.setTask(savedTask);
            taskAssignee.setAssignee(currentUser);
            taskAssignee.setStatus(TaskStatus.TODO);

            savedAssignee =
                    taskAssigneeRepository.save(taskAssignee);
        }

        Long assigneeId = savedAssignee != null
                ? savedAssignee.getAssignee().getId()
                : null;

        return new TaskResponseDto(
                savedTask.getId(),
                savedTask.getProject().getId(),
                savedTask.getCreator().getId(),
                savedTask.getTitle(),
                savedTask.getDescription(),
                assigneeId,
                savedTask.getStartDate(),
                savedTask.getDeadline(),
                savedTask.getType(),
                savedTask.getPriority(),
                savedTask.getStatus(),
                savedTask.getCreatedAt()
        );
    }

    @Transactional(readOnly = true)
    public List<TaskAssignmentStatusDto> getTaskAssignmentOptions(
            String email, Long projectId, Long taskId
    ) {
        // Find authenticated user
        TasklyUser currentUser =
                userAccessService.getUserByEmail(email);

        // Verify project access
        projectAccessService.getProjectForUser(
                projectId,
                currentUser
        );

        // Verify Project Manager role
        projectAccessService.verifyProjectManager(
                projectId,
                currentUser.getId()
        );

        // Verify task belongs to the requested project
        taskAccessService.getTaskByIdAndProjectId(
                taskId,
                projectId
        );

        // Retrieve project members with their assignment status
        return projectMemberRepository.findTaskAssignmentOptions(
                projectId,
                taskId
        );
    }

    @Transactional
    public List<TaskAssignmentStatusDto> taskAssignmentGroup(
            String email, Long projectId, Long taskId, List<Long> assigneeIds
    ) {

        // Find authenticated user
        TasklyUser currentUser =
                userAccessService.getUserByEmail(email);

        // Verify project access
        projectAccessService.getProjectForUser(
                projectId,
                currentUser
        );

        // Verify Project Manager role
        projectAccessService.verifyProjectManager(
                projectId,
                currentUser.getId()
        );

        // Verify task belongs to the requested project
        Task task =
                taskAccessService.getTaskByIdAndProjectId(
                        taskId,
                        projectId
                );

        verifyTaskNotCancelled(task);

        // Validate request
        if (assigneeIds == null || assigneeIds.isEmpty()) {
            throw new BadRequestException(
                    "At least one assignee must be selected"
            );
        }

        // Reject duplicate IDs
        Set<Long> requestedIds = new HashSet<>(assigneeIds);

        if (requestedIds.size() != assigneeIds.size()) {
            throw new BadRequestException(
                    "Duplicate assignee IDs are not allowed"
            );
        }

        // Verify all requested users exist
        List<TasklyUser> users =
                tasklyUserRepository.findAllById(requestedIds);

        Set<Long> existingUserIds = users.stream()
                .map(TasklyUser::getId)
                .collect(Collectors.toSet());

        if (!existingUserIds.equals(requestedIds)) {

            Set<Long> invalidUserIds = new HashSet<>(requestedIds);
            invalidUserIds.removeAll(existingUserIds);

            throw new BadRequestException(
                    "Invalid user IDs: " + invalidUserIds
            );
        }

        // Verify all requested users belong to this project
        Set<Long> projectMemberIds =
                projectMemberRepository.findMemberUserIds(
                        projectId,
                        requestedIds
                );

        if (!projectMemberIds.equals(requestedIds)) {

            Set<Long> nonMemberIds = new HashSet<>(requestedIds);
            nonMemberIds.removeAll(projectMemberIds);

            throw new BadRequestException(
                    "The following users are not members of this project: "
                            + nonMemberIds
            );
        }

        // Check for existing assignments
        Set<Long> alreadyAssignedIds =
                taskAssigneeRepository.findAlreadyAssignedUserIds(
                        taskId,
                        requestedIds
                );

        if (!alreadyAssignedIds.isEmpty()) {
            throw new BadRequestException(
                    "The following users are already assigned: "
                            + alreadyAssignedIds
            );
        }

        // Create assignments
        List<TaskAssignee> taskAssignees = users.stream()
                .map(user -> new TaskAssignee(task, user))
                .toList();

        taskAssigneeRepository.saveAll(taskAssignees);

        // New TODO assignees change the task's progress, so recalculate the
        // overall status (e.g. a COMPLETED task becomes IN_PROGRESS).
        taskAssigneeRepository.flush();
        updateOverallTaskStatus(task);

        // Fetch updated assignment options
        return projectMemberRepository.findTaskAssignmentOptions(
                projectId,
                taskId
        );
    }

    @Transactional
    public TaskSelfAssignmentDto selfTaskAssignment(
            String email, Long projectId, Long taskId
    ) {
        // Find authenticated user
        TasklyUser currentUser =
                userAccessService.getUserByEmail(email);

        // Verify project access
        projectAccessService.getProjectForUser(
                projectId,
                currentUser
        );

        //verify current user's membership in the intended project
        projectAccessService.getProjectMembership(
                projectId,
                currentUser.getId()
        );

        // Verify task belongs to the requested project
        Task task =
                taskAccessService.getTaskByIdAndProjectId(
                        taskId,
                        projectId
                );

        verifyTaskNotCancelled(task);

        // Check for existing assignments
        boolean alreadyAssigned =
                taskAssigneeRepository.existsByTask_IdAndAssignee_Id(
                        taskId,
                        currentUser.getId()
                );

        if (alreadyAssigned) {
            throw new BadRequestException(
                    "You are already assigned to the task!"
            );
        }

        //Create Assignment
        TaskAssignee taskAssignee = new TaskAssignee(task, currentUser);

        TaskAssignee assignee = taskAssigneeRepository.save(taskAssignee);

        // Recalculate the overall status with the new assignee included.
        taskAssigneeRepository.flush();
        updateOverallTaskStatus(task);

        return new TaskSelfAssignmentDto(
                assignee.getId(),
                assignee.getTask().getId(),
                assignee.getStatus()
        );
    }

    @Transactional(readOnly = true)
    public TaskListResponseDto getProjectTasks(

            String email, Long projectId, TaskScope scope, TaskStatus status,

            TaskStatus myStatus, TaskPriority priority, TaskType type, Long assigneeId,

            String search, String sortBy, String sortDirection, int page, int size

    ) {

        // STEP 1: Find authenticated user
        TasklyUser currentUser =
                userAccessService.getUserByEmail(email);

        // STEP 2: Verify project access
        projectAccessService.getProjectForUser(
                projectId,
                currentUser
        );

        Long userId = currentUser.getId();

        // STEP 3: Validate sorting
        Sort sort = getTaskSort(sortBy, sortDirection);

        Pageable pageable = PageRequest.of(
                page,
                size,
                sort
        );

        // STEP 4: Convert scope into boolean flags
        boolean onlyMyTasks =
                scope == TaskScope.MY_TASKS;

        boolean onlyCreatedByMe =
                scope == TaskScope.CREATED_BY_ME;

        // STEP 5: Normalize search
        if (search == null || search.isBlank()) {
            search = "";
        } else {
            search = search.trim();
        }

        // STEP 6: QUERY 1 - Fetch paginated task IDs
        Page<Long> taskIdPage =
                taskRepository.findFilteredTaskIds(

                        projectId,

                        userId,

                        onlyMyTasks,

                        onlyCreatedByMe,

                        status,

                        myStatus,

                        priority,

                        type,

                        assigneeId,

                        search,

                        pageable
                );


        List<Long> taskIds = taskIdPage.getContent();

        // STEP 7: Handle empty page
        if (taskIds.isEmpty()) {

            return new TaskListResponseDto(

                    List.of(),

                    taskIdPage.getNumber(),

                    taskIdPage.getSize(),

                    taskIdPage.getTotalElements(),

                    taskIdPage.getTotalPages(),

                    taskIdPage.isLast()

            );
        }

        // STEP 8: QUERY 2 - Fetch task details
        List<TaskListItemProjection> taskDetails =
                taskRepository.findTaskDetailsByIds(taskIds);


        Map<Long, TaskListItemProjection> taskDetailsMap =
                taskDetails.stream()
                        .collect(Collectors.toMap(
                                TaskListItemProjection::getTaskId,
                                Function.identity()
                        ));

        // STEP 9: QUERY 3 - Fetch assignment summaries
        List<AssignmentSummaryProjection> summaries =
                taskRepository.findAssignmentSummaries(

                        taskIds,

                        TaskStatus.COMPLETED,

                        TaskStatus.IN_PROGRESS,

                        TaskStatus.TODO,

                        TaskStatus.CANCELLED
                );

        Map<Long, AssignmentSummaryProjection> summaryMap =
                summaries.stream()
                        .collect(Collectors.toMap(
                                AssignmentSummaryProjection::getTaskId,
                                Function.identity()
                        ));

        // STEP 10: QUERY 4 - Fetch current user's assignments
        List<MyAssignmentProjection> myAssignments =
                taskRepository.findMyAssignments(
                        taskIds,
                        userId
                );


        Map<Long, MyAssignmentProjection> myAssignmentMap =
                myAssignments.stream()
                        .collect(Collectors.toMap(
                                MyAssignmentProjection::getTaskId,
                                Function.identity()
                        ));

        // STEP 11: QUERY 5 - Fetch assignee previews
        List<AssigneePreviewProjection> previews =
                taskAssigneeRepository.findAssigneePreviews(taskIds);

        Map<Long, List<AssigneePreviewDto>> previewMap =
                new HashMap<>();

        for (AssigneePreviewProjection preview : previews) {

            AssigneePreviewDto previewDto =
                    new AssigneePreviewDto(
                            preview.getUserId(), preview.getName()
                    );

            previewMap.computeIfAbsent(
                    preview.getTaskId(),
                    key -> new ArrayList<>()
            ).add(previewDto);
        }

        // STEP 12: Assemble final response
        List<TaskListItemResponseDto> responseContent =
                new ArrayList<>();


        // IMPORTANT:
        // Iterate over taskIds, not taskDetails.
        // This preserves the database pagination order.

        for (Long taskId : taskIds) {

            // Get task details
            TaskListItemProjection task =
                    taskDetailsMap.get(taskId);

            // Get assignment summary
            AssignmentSummaryProjection summary =
                    summaryMap.get(taskId);


            AssignmentSummaryDto assignmentSummary;

            if (summary == null) {

                // No assignees
                assignmentSummary = new AssignmentSummaryDto(

                        0L,

                        0L,

                        0L,

                        0L,

                        0L
                );

            } else {

                assignmentSummary = new AssignmentSummaryDto(

                        summary.getTotalAssignees(),

                        summary.getCompleted(),

                        summary.getInProgress(),

                        summary.getTodo(),

                        summary.getCancelled()
                );
            }

            // Get current user's assignment
            MyAssignmentProjection myAssignment =
                    myAssignmentMap.get(taskId);


            MyAssignmentDto myAssignmentDto;

            if (myAssignment == null) {

                myAssignmentDto = new MyAssignmentDto(

                        false,

                        null
                );

            } else {

                myAssignmentDto = new MyAssignmentDto(

                        true,

                        myAssignment.getStatus()
                );
            }

            // Get assignee previews
            List<AssigneePreviewDto> assigneePreview =
                    previewMap.getOrDefault(
                            taskId,
                            List.of()
                    );

            // Get creator information
            CreatedByDto createdBy =
                    new CreatedByDto(

                            task.getCreatorId(),

                            task.getCreatorName()
                    );

            // Construct task response
            TaskListItemResponseDto taskResponse =
                    new TaskListItemResponseDto(

                            task.getTaskId(),

                            task.getTitle(),

                            task.getDescription(),

                            task.getType(),

                            task.getPriority(),

                            task.getOverallStatus(),

                            task.getDeadline(),

                            createdBy,

                            assignmentSummary,

                            myAssignmentDto,

                            assigneePreview
                    );

            responseContent.add(taskResponse);
        }
        
        // STEP 13: Return paginated response
        return new TaskListResponseDto(

                responseContent,

                taskIdPage.getNumber(),

                taskIdPage.getSize(),

                taskIdPage.getTotalElements(),

                taskIdPage.getTotalPages(),

                taskIdPage.isLast()
        );
    }


    // ======================================================
    // SORT VALIDATION
    // ======================================================

    private Sort getTaskSort(
            String sortBy,
            String sortDirection
    ) {

        // Only allow known entity properties.

        Map<String, String> allowedSortFields = Map.of(

                "deadline", "deadline",

                "createdAt", "createdAt",

                "priority", "priority",

                "title", "title",

                "status", "status"
        );


        String sortProperty =
                allowedSortFields.get(sortBy);


        if (sortProperty == null) {

            throw new IllegalArgumentException(
                    "Invalid sort field: " + sortBy
            );
        }


        Sort.Direction direction;

        try {

            direction = Sort.Direction.valueOf(
                    sortDirection.toUpperCase(Locale.ROOT)
            );

        } catch (IllegalArgumentException exception) {

            throw new IllegalArgumentException(
                    "Invalid sort direction. Use ASC or DESC."
            );
        }


        // Priority and status are stored as text, so a plain sort would be
        // alphabetical (CRITICAL, HIGH, LOW, MEDIUM). Sort by their logical
        // rank instead. These expressions are constants, never user input.
        // (Wrapped in parentheses so Spring Data does not prefix them with
        // the query alias.)
        Sort primarySort = switch (sortProperty) {
            case "priority" -> JpaSort.unsafe(direction, PRIORITY_RANK);
            case "status" -> JpaSort.unsafe(direction, STATUS_RANK);
            default -> Sort.by(direction, sortProperty);
        };

        // Add task ID as a secondary sort field.
        // This makes pagination more deterministic
        // when multiple tasks have the same sort value.

        return primarySort
                .and(Sort.by(Sort.Direction.DESC, "id"));
    }

    /** LOW (1) < MEDIUM (2) < HIGH (3) < CRITICAL (4). Uses the query alias "t". */
    private static final String PRIORITY_RANK = """
            (CASE t.priority
                WHEN com.taskly.backend.task.enums.TaskPriority.LOW THEN 1
                WHEN com.taskly.backend.task.enums.TaskPriority.MEDIUM THEN 2
                WHEN com.taskly.backend.task.enums.TaskPriority.HIGH THEN 3
                WHEN com.taskly.backend.task.enums.TaskPriority.CRITICAL THEN 4
            END)""";

    /** Workflow order: TODO (1) < IN_PROGRESS (2) < COMPLETED (3) < CANCELLED (4). */
    private static final String STATUS_RANK = """
            (CASE t.status
                WHEN com.taskly.backend.task.enums.TaskStatus.TODO THEN 1
                WHEN com.taskly.backend.task.enums.TaskStatus.IN_PROGRESS THEN 2
                WHEN com.taskly.backend.task.enums.TaskStatus.COMPLETED THEN 3
                WHEN com.taskly.backend.task.enums.TaskStatus.CANCELLED THEN 4
            END)""";

    @Transactional(readOnly = true)
    public TaskDetailsResponseDto getTaskDetails(
            String email,
            Long projectId,
            Long taskId
    ) {

        // STEP 1: Find authenticated user
        TasklyUser currentUser =
                userAccessService.getUserByEmail(email);

        // STEP 2: Verify project access
        projectAccessService.getProjectForUser(
                projectId,
                currentUser
        );

        // STEP 3: QUERY 6 - Fetch task details
        TaskDetailsProjection task =
                taskRepository.findTaskDetailsByIdAndProjectId(
                        taskId,
                        projectId
                ).orElseThrow(() ->
                        new ResourceNotFoundException(
                                "Task not found in this project"
                        )
                );

        // STEP 4: QUERY 7 - Fetch all assignees
        List<TaskAssigneeDetailsProjection> assigneeProjections =
                taskAssigneeRepository.findTaskAssigneeDetails(
                        taskId,
                        projectId
                );

        // STEP 5: Convert projections into assignee DTOs
        List<TaskAssigneeDetailsDto> assignees =
                assigneeProjections.stream()
                        .map(assignee -> new TaskAssigneeDetailsDto(
                                assignee.getUserId(),
                                assignee.getName(),
                                assignee.getProjectRole(),
                                assignee.getStatus()
                        ))
                        .toList();

        // STEP 6: Calculate assignment summary
        long totalAssignees = assigneeProjections.size();

        long completed = assigneeProjections.stream()
                .filter(a -> a.getStatus() == TaskStatus.COMPLETED)
                .count();

        long inProgress = assigneeProjections.stream()
                .filter(a -> a.getStatus() == TaskStatus.IN_PROGRESS)
                .count();

        long todo = assigneeProjections.stream()
                .filter(a -> a.getStatus() == TaskStatus.TODO)
                .count();

        long cancelled = assigneeProjections.stream()
                .filter(a -> a.getStatus() == TaskStatus.CANCELLED)
                .count();

        AssignmentSummaryDto assignmentSummary =
                new AssignmentSummaryDto(
                        totalAssignees,
                        completed,
                        inProgress,
                        todo,
                        cancelled
                );
        
        // STEP 7: Find current user's assignment
        Long currentUserId = currentUser.getId();

        Optional<TaskAssigneeDetailsProjection> myAssignment =
                assigneeProjections.stream()
                        .filter(a -> a.getUserId().equals(currentUserId))
                        .findFirst();


        MyAssignmentDto myAssignmentDto;

        if (myAssignment.isPresent()) {

            myAssignmentDto = new MyAssignmentDto(
                    true,
                    myAssignment.get().getStatus()
            );

        } else {

            myAssignmentDto = new MyAssignmentDto(
                    false,
                    null
            );
        }
        
        // STEP 8: Construct creator information
        CreatedByDto createdBy =
                new CreatedByDto(
                        task.getCreatorId(),
                        task.getCreatorName()
                );

        // STEP 9: Construct final response
        return new TaskDetailsResponseDto(

                task.getTaskId(),

                task.getTitle(),

                task.getDescription(),

                task.getType(),

                task.getPriority(),

                task.getOverallStatus(),

                task.getStartDate(),

                task.getDeadline(),

                createdBy,

                assignmentSummary,

                myAssignmentDto,

                assignees
        );
    }

    @Transactional
    public UpdateTaskResponseDto updateTaskDetails(
            String email,
            Long projectId,
            Long taskId,
            UpdateTaskRequestDto request
    ) {

        // 1. Fetch authenticated user
        TasklyUser currentUser =
                userAccessService.getUserByEmail(email);


        // 2. Verify project belongs to user's organisation
        OrgProject project =
                projectAccessService.getProjectForUser(
                        projectId,
                        currentUser
                );


        // 3. Verify project membership
        ProjectMember membership =
                projectAccessService.getProjectMembership(
                        project.getId(),
                        currentUser.getId()
                );


        // 4. Fetch task belonging to the specified project
        Task task =
                taskAccessService.getTaskByIdAndProjectId(
                        taskId,
                        project.getId()
                );


        // 5. Check authorization
        boolean isProjectManager =
                membership.getProjectRole() == ProjectRole.PROJECT_MANAGER;

        boolean isTaskCreator =
                task.getCreator().getId().equals(currentUser.getId());

        if (!isProjectManager && !isTaskCreator) {
            throw new AccessDeniedException(
                    "Only Project Managers and task creators can edit task details"
            );
        }


        // 6. Update only the fields provided in the request
        if (request.title() != null) {

            if (request.title().isBlank()) {
                throw new IllegalArgumentException(
                        "Task title cannot be blank"
                );
            }

            task.setTitle(request.title());
        }

        if (request.description() != null) {
            task.setDescription(request.description());
        }

        if (request.type() != null) {
            task.setType(request.type());
        }

        if (request.priority() != null) {
            task.setPriority(request.priority());
        }

        if (request.startDate() != null) {
            task.setStartDate(request.startDate());
        }

        if (request.deadline() != null) {
            task.setDeadline(request.deadline());
        }

        // 7. Save updated task
        Task updatedTask = taskRepository.save(task);

        // 8. Return response DTO
        return new UpdateTaskResponseDto(
                updatedTask.getId(),
                updatedTask.getTitle(),
                updatedTask.getDescription(),
                updatedTask.getType(),
                updatedTask.getPriority(),
                updatedTask.getStartDate(),
                updatedTask.getDeadline()
        );
    }

    @Transactional
    public UpdateAssignmentStatusDto updateMyAssignmentStatus(
            String email,
            Long projectId,
            Long taskId,
            UpdateAssignmentStatusRequestDto request
    ) {

        // 1. Get authenticated user
        TasklyUser user = userAccessService.getUserByEmail(email);


        // 2. Verify project membership
        projectAccessService.getProjectForUser(projectId, user);

        projectAccessService.getProjectMembership(
                projectId,
                user.getId()
        );


        // 3. Verify task belongs to the project
        Task task = taskAccessService.getTaskByIdAndProjectId(
                taskId,
                projectId
        );


        verifyTaskNotCancelled(task);

        // 4. Validate requested assignment status
        TaskStatus newStatus = request.status();

        if (newStatus == TaskStatus.CANCELLED) {
            throw new BadRequestException(
                    "CANCELLED is not a valid assignment status"
            );
        }


        // 5. Find authenticated user's assignment
        TaskAssignee taskAssignee =
                taskAssigneeRepository
                        .findByTask_IdAndAssignee_Id(taskId, user.getId())
                        .orElseThrow(() ->
                                new ResourceNotFoundException(
                                        "You are not assigned to this task"
                                )
                        );


        // 6. Update individual assignment status
        taskAssignee.setStatus(newStatus);

        // 7. Recalculate overall task status
        updateOverallTaskStatus(task);

        // 8. Flush pending changes to the database
        taskAssigneeRepository.flush();

        // 9. Prepare response
        return new UpdateAssignmentStatusDto(
                task.getId(),
                user.getId(),
                taskAssignee.getStatus(),
                taskAssignee.getUpdatedAt()
        );
    }

    private void updateOverallTaskStatus(Task task) {

        if (task.getStatus() == TaskStatus.CANCELLED) {
            return;
        }

        Long taskId = task.getId();

        boolean hasAssignees =
                taskAssigneeRepository.existsByTask_Id(taskId);

        if (!hasAssignees) {
            task.setStatus(TaskStatus.TODO);
            return;
        }

        boolean hasIncompleteAssignees =
                taskAssigneeRepository.existsByTask_IdAndStatusNot(
                        taskId,
                        TaskStatus.COMPLETED
                );

        // Everyone completed the task
        if (!hasIncompleteAssignees) {

            task.setStatus(TaskStatus.COMPLETED);

        } else {

            boolean hasStarted =
                    taskAssigneeRepository.existsByTask_IdAndStatus(
                            taskId,
                            TaskStatus.IN_PROGRESS
                    ) ||
                            taskAssigneeRepository.existsByTask_IdAndStatus(
                                    taskId,
                                    TaskStatus.COMPLETED
                            );

            task.setStatus(
                    hasStarted
                            ? TaskStatus.IN_PROGRESS
                            : TaskStatus.TODO
            );
        }
    }

    @Transactional
    public void removeMyAssignment(
            String email,
            Long projectId,
            Long taskId
    ) {

        // 1. Get authenticated user
        TasklyUser user = userAccessService.getUserByEmail(email);


        // 2. Verify project membership
        projectAccessService.getProjectForUser(projectId, user);

        projectAccessService.getProjectMembership(
                projectId,
                user.getId()
        );


        // 3. Verify task belongs to project
        Task task = taskAccessService.getTaskByIdAndProjectId(
                taskId,
                projectId
        );


        // 4. Find authenticated user's assignment
        TaskAssignee taskAssignee =
                taskAssigneeRepository
                        .findByTask_IdAndAssignee_Id(
                                taskId,
                                user.getId()
                        )
                        .orElseThrow(() ->
                                new ResourceNotFoundException(
                                        "You are not assigned to this task"
                                )
                        );


        // 5. Remove assignment
        taskAssigneeRepository.delete(taskAssignee);


        // 6. Flush deletion before recalculating progress
        taskAssigneeRepository.flush();


        // 7. Recalculate overall task status
        updateOverallTaskStatus(task);
    }

    @Transactional
    public void removeMemberAssignment(
            String email,
            Long projectId,
            Long taskId,
            Long userId
    ) {

        // 1. Get authenticated manager
        TasklyUser manager = userAccessService.getUserByEmail(email);


        // 2. Verify manager belongs to project
        projectAccessService.getProjectForUser(projectId, manager);

        ProjectMember managerMembership =
                projectAccessService.getProjectMembership(
                        projectId,
                        manager.getId()
                );


        // 3. Verify project manager role
        if (managerMembership.getProjectRole()
                != ProjectRole.PROJECT_MANAGER) {

            throw new AccessDeniedException(
                    "Only project managers can remove member assignments"
            );
        }


        // 4. Verify task belongs to project
        Task task = taskAccessService.getTaskByIdAndProjectId(
                taskId,
                projectId
        );


        // 5. Find target user's assignment
        TaskAssignee taskAssignee =
                taskAssigneeRepository
                        .findByTask_IdAndAssignee_Id(
                                taskId,
                                userId
                        )
                        .orElseThrow(() ->
                                new ResourceNotFoundException(
                                        "The specified user is not assigned to this task"
                                )
                        );


        // 6. Remove assignment
        taskAssigneeRepository.delete(taskAssignee);


        // 7. Flush deletion
        taskAssigneeRepository.flush();


        // 8. Recalculate overall task status
        updateOverallTaskStatus(task);
    }

    // ======================================================
    // CANCEL / REOPEN
    // ======================================================

    /** Cancels a task. Allowed for project managers and the task's creator. */
    @Transactional
    public TaskStatusDto cancelTask(String email, Long projectId, Long taskId) {
        Task task = getTaskForStatusChange(email, projectId, taskId);

        if (task.getStatus() == TaskStatus.CANCELLED) {
            throw new BadRequestException("This task is already cancelled");
        }

        task.setStatus(TaskStatus.CANCELLED);
        return new TaskStatusDto(task.getId(), task.getStatus());
    }

    /**
     * Reopens a cancelled task. Its status is recalculated from the
     * assignees' progress (TODO if nobody is assigned).
     */
    @Transactional
    public TaskStatusDto reopenTask(String email, Long projectId, Long taskId) {
        Task task = getTaskForStatusChange(email, projectId, taskId);

        if (task.getStatus() != TaskStatus.CANCELLED) {
            throw new BadRequestException("Only cancelled tasks can be reopened");
        }

        // updateOverallTaskStatus skips cancelled tasks, so clear it first.
        task.setStatus(TaskStatus.TODO);
        updateOverallTaskStatus(task);
        return new TaskStatusDto(task.getId(), task.getStatus());
    }

    /** Same rule as editing: project manager or the task's creator. */
    private Task getTaskForStatusChange(String email, Long projectId, Long taskId) {
        TasklyUser currentUser = userAccessService.getUserByEmail(email);
        projectAccessService.getProjectForUser(projectId, currentUser);

        ProjectMember membership =
                projectAccessService.getProjectMembership(projectId, currentUser.getId());

        Task task = taskAccessService.getTaskByIdAndProjectId(taskId, projectId);

        boolean isProjectManager = membership.getProjectRole() == ProjectRole.PROJECT_MANAGER;
        boolean isTaskCreator = task.getCreator().getId().equals(currentUser.getId());

        if (!isProjectManager && !isTaskCreator) {
            throw new AccessDeniedException(
                    "Only Project Managers and task creators can cancel or reopen a task"
            );
        }
        return task;
    }

    /** Cancelled tasks accept no new assignments or status updates until reopened. */
    private void verifyTaskNotCancelled(Task task) {
        if (task.getStatus() == TaskStatus.CANCELLED) {
            throw new BadRequestException(
                    "This task is cancelled. Reopen it before making changes."
            );
        }
    }

    // ======================================================
    // CLEANUP WHEN A USER LEAVES
    // ======================================================

    /**
     * Removes a user's assignments from every task in the given projects and
     * recalculates each affected task's overall status. Used when someone
     * leaves a project or the organisation. Tasks they created are kept.
     */
    @Transactional
    public void removeUserFromProjectTasks(Long userId, Collection<Long> projectIds) {
        if (projectIds.isEmpty()) {
            return;
        }

        List<TaskAssignee> assignments =
                taskAssigneeRepository.findByAssignee_IdAndTask_Project_IdIn(userId, projectIds);
        if (assignments.isEmpty()) {
            return;
        }

        Set<Task> affectedTasks = assignments.stream()
                .map(TaskAssignee::getTask)
                .collect(Collectors.toSet());

        taskAssigneeRepository.deleteAll(assignments);
        taskAssigneeRepository.flush();

        affectedTasks.forEach(this::updateOverallTaskStatus);
    }
}
