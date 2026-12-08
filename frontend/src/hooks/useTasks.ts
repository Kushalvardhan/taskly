import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { taskApi } from '@/services/api/taskApi'
import { queryKeys } from '@/services/queryKeys'
import { TASK_STATUS_LABELS, type AssignmentStatus } from '@/types/enums'
import type { CreateTaskRequest, TaskDetails, TaskListParams, UpdateTaskRequest } from '@/types/task'

export function useTasks(projectId: number, params: TaskListParams) {
  return useQuery({
    queryKey: queryKeys.tasks.list(projectId, params),
    queryFn: () => taskApi.list(projectId, params),
    // Keep showing the current page while the next page/filter loads.
    placeholderData: keepPreviousData,
  })
}

export function useTask(projectId: number, taskId: number) {
  return useQuery({
    queryKey: queryKeys.tasks.detail(projectId, taskId),
    queryFn: () => taskApi.get(projectId, taskId),
  })
}

export function useCreateTask(projectId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateTaskRequest) => taskApi.create(projectId, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all(projectId) }),
  })
}

export function useUpdateTask(projectId: number, taskId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: UpdateTaskRequest) => taskApi.update(projectId, taskId, body),
    onSuccess: (updated) => {
      // Show the new values immediately, then refresh lists in the background.
      queryClient.setQueryData<TaskDetails>(queryKeys.tasks.detail(projectId, taskId), (task) =>
        task
          ? {
              ...task,
              title: updated.title,
              description: updated.description,
              type: updated.type,
              priority: updated.priority,
              startDate: updated.startDate,
              deadline: updated.deadline,
            }
          : task,
      )
      return queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all(projectId) })
    },
  })
}

/* ---------- Assignment actions ----------
 * Every action refetches the task afterwards: the backend recalculates the
 * task's overall status, so the client never computes it itself.
 */

function useRefreshTasks(projectId: number) {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all(projectId) })
}

/** Change my own assignment status. Optimistic: the UI updates immediately. */
export function useUpdateMyStatus(projectId: number, taskId: number, currentUserId: number) {
  const queryClient = useQueryClient()
  const refresh = useRefreshTasks(projectId)
  const detailKey = queryKeys.tasks.detail(projectId, taskId)

  return useMutation({
    mutationFn: (status: AssignmentStatus) => taskApi.updateMyStatus(projectId, taskId, { status }),
    onMutate: async (status) => {
      await queryClient.cancelQueries({ queryKey: detailKey })
      const previous = queryClient.getQueryData<TaskDetails>(detailKey)
      queryClient.setQueryData<TaskDetails>(detailKey, (task) =>
        task
          ? {
              ...task,
              myAssignment: { assigned: true, status },
              assignees: task.assignees.map((a) => (a.userId === currentUserId ? { ...a, status } : a)),
            }
          : task,
      )
      return { previous }
    },
    onError: (error, _status, context) => {
      if (context?.previous) queryClient.setQueryData(detailKey, context.previous)
      toast.error("Couldn't update your status", { description: error.message })
    },
    onSuccess: (update) => {
      toast.success(`Your status is now "${TASK_STATUS_LABELS[update.status]}"`)
    },
    onSettled: refresh,
  })
}

export function useSelfAssign(projectId: number, taskId: number) {
  const refresh = useRefreshTasks(projectId)
  return useMutation({
    mutationFn: () => taskApi.selfAssign(projectId, taskId),
    onSuccess: () => {
      toast.success('You are now assigned to this task')
      return refresh()
    },
    onError: (error) => {
      toast.error("Couldn't assign you", { description: error.message })
      void refresh()
    },
  })
}

export function useUnassignMe(projectId: number, taskId: number) {
  const refresh = useRefreshTasks(projectId)
  return useMutation({
    mutationFn: () => taskApi.unassignMe(projectId, taskId),
    onSuccess: () => {
      toast.success('You have left this task')
      return refresh()
    },
    onError: (error) => {
      toast.error("Couldn't remove you from the task", { description: error.message })
    },
  })
}

/** Project managers only. Fetched when `enabled` (i.e. while the dialog is open). */
export function useAssignmentOptions(projectId: number, taskId: number, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.tasks.assignmentOptions(projectId, taskId),
    queryFn: () => taskApi.assignmentOptions(projectId, taskId),
    enabled,
    staleTime: 0,
  })
}

export function useAssignMembers(projectId: number, taskId: number) {
  const refresh = useRefreshTasks(projectId)
  return useMutation({
    mutationFn: (userIds: number[]) => taskApi.assignMembers(projectId, taskId, userIds),
    onSuccess: (_options, userIds) => {
      toast.success(userIds.length === 1 ? 'Member assigned' : `${userIds.length} members assigned`)
      return refresh()
    },
  })
}

export function useUnassignMember(projectId: number, taskId: number) {
  const refresh = useRefreshTasks(projectId)
  return useMutation({
    mutationFn: (member: { userId: number; name: string }) =>
      taskApi.unassignMember(projectId, taskId, member.userId),
    onSuccess: (_result, member) => {
      toast.success(`${member.name} was removed from this task`)
      return refresh()
    },
    onError: (error, member) => {
      toast.error(`Couldn't remove ${member.name}`, { description: error.message })
      void refresh()
    },
  })
}

/** Project manager or task creator. */
export function useCancelTask(projectId: number, taskId: number) {
  const refresh = useRefreshTasks(projectId)
  return useMutation({
    mutationFn: () => taskApi.cancel(projectId, taskId),
    onSuccess: () => {
      toast.success('Task cancelled')
      return refresh()
    },
    onError: (error) => {
      toast.error("Couldn't cancel the task", { description: error.message })
    },
  })
}

/** Project manager or task creator. The backend recalculates the status. */
export function useReopenTask(projectId: number, taskId: number) {
  const refresh = useRefreshTasks(projectId)
  return useMutation({
    mutationFn: () => taskApi.reopen(projectId, taskId),
    onSuccess: (result) => {
      toast.success(`Task reopened as "${TASK_STATUS_LABELS[result.status]}"`)
      return refresh()
    },
    onError: (error) => {
      toast.error("Couldn't reopen the task", { description: error.message })
    },
  })
}
