import type { ApiResponse, Page } from '@/types/api'
import type {
  AssignmentOption,
  AssignmentStatusUpdate,
  CreatedTask,
  CreateTaskRequest,
  SelfAssignment,
  TaskDetails,
  TaskListItem,
  TaskListParams,
  TaskStatusChange,
  UpdatedTask,
  UpdateAssignmentStatusRequest,
  UpdateTaskRequest,
} from '@/types/task'
import axiosInstance, { unwrap } from './axiosInstance'

/*
 * Note: the backend mixes `/task/` and `/tasks/`, and `/assignee` vs
 * `/assignees`. The paths below match it exactly.
 */
const base = (projectId: number) => `/project/${projectId}`

/** Drops undefined/empty values so they aren't sent as query params. */
function cleanParams(params: TaskListParams): Record<string, string | number> {
  const result: Record<string, string | number> = {}
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') result[key] = value
  }
  return result
}

export const taskApi = {
  list(projectId: number, params: TaskListParams): Promise<Page<TaskListItem>> {
    return unwrap(
      axiosInstance.get<ApiResponse<Page<TaskListItem>>>(`${base(projectId)}/tasks`, {
        params: cleanParams(params),
      }),
    )
  },

  get(projectId: number, taskId: number): Promise<TaskDetails> {
    return unwrap(axiosInstance.get<ApiResponse<TaskDetails>>(`${base(projectId)}/task/${taskId}`))
  },

  /** Any project member. A MEMBER creator is auto-assigned. */
  create(projectId: number, body: CreateTaskRequest): Promise<CreatedTask> {
    return unwrap(axiosInstance.post<ApiResponse<CreatedTask>>(`${base(projectId)}/task/create`, body))
  },

  /** Project manager or task creator. Partial update: omitted fields are unchanged. */
  update(projectId: number, taskId: number, body: UpdateTaskRequest): Promise<UpdatedTask> {
    return unwrap(axiosInstance.patch<ApiResponse<UpdatedTask>>(`${base(projectId)}/task/${taskId}`, body))
  },

  /** Project manager or task creator. */
  cancel(projectId: number, taskId: number): Promise<TaskStatusChange> {
    return unwrap(axiosInstance.post<ApiResponse<TaskStatusChange>>(`${base(projectId)}/task/${taskId}/cancel`))
  },

  /** Project manager or task creator. The status is recalculated from assignees. */
  reopen(projectId: number, taskId: number): Promise<TaskStatusChange> {
    return unwrap(axiosInstance.post<ApiResponse<TaskStatusChange>>(`${base(projectId)}/task/${taskId}/reopen`))
  },

  /** Project manager only: every member with an `assigned` flag. */
  assignmentOptions(projectId: number, taskId: number): Promise<AssignmentOption[]> {
    return unwrap(
      axiosInstance.get<ApiResponse<AssignmentOption[]>>(
        `${base(projectId)}/tasks/${taskId}/assignees/options`,
      ),
    )
  },

  /** Project manager only. Body is a bare array of NEW assignee ids. */
  assignMembers(projectId: number, taskId: number, userIds: number[]): Promise<AssignmentOption[]> {
    return unwrap(
      axiosInstance.post<ApiResponse<AssignmentOption[]>>(
        `${base(projectId)}/tasks/${taskId}/assignees`,
        userIds,
      ),
    )
  },

  /** Any project member assigns themselves. */
  selfAssign(projectId: number, taskId: number): Promise<SelfAssignment> {
    return unwrap(
      axiosInstance.post<ApiResponse<SelfAssignment>>(`${base(projectId)}/tasks/${taskId}/assignee`),
    )
  },

  updateMyStatus(
    projectId: number,
    taskId: number,
    body: UpdateAssignmentStatusRequest,
  ): Promise<AssignmentStatusUpdate> {
    return unwrap(
      axiosInstance.patch<ApiResponse<AssignmentStatusUpdate>>(
        `${base(projectId)}/task/${taskId}/assignees/me/status`,
        body,
      ),
    )
  },

  async unassignMe(projectId: number, taskId: number): Promise<void> {
    await axiosInstance.delete(`${base(projectId)}/task/${taskId}/assignees/me`)
  },

  /** Project manager only. */
  async unassignMember(projectId: number, taskId: number, userId: number): Promise<void> {
    await axiosInstance.delete(`${base(projectId)}/task/${taskId}/assignees/${userId}`)
  },
}
