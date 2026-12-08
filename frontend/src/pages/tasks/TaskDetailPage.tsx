import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { ArrowLeft, Ban, ClipboardX, Pencil, RotateCcw, UserMinus, UserPlus, Users } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Alert } from '@/components/common/Alert'
import { Avatar } from '@/components/common/Avatar'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { EmptyState } from '@/components/common/EmptyState'
import { SectionCard } from '@/components/common/SectionCard'
import { Skeleton } from '@/components/common/Skeleton'
import { AssignMembersModal } from '@/components/task/AssignMembersModal'
import { MyWorkCard } from '@/components/task/MyWorkCard'
import {
  TaskDeadline,
  TaskPriorityLabel,
  TaskStatusBadge,
  TaskTypeLabel,
} from '@/components/task/TaskAttributes'
import { TaskFormModal } from '@/components/task/TaskFormModal'
import { TaskProgress } from '@/components/task/TaskProgress'
import { useCurrentUser } from '@/hooks/useAuth'
import { useCancelTask, useReopenTask, useTask, useUnassignMember, useUpdateTask } from '@/hooks/useTasks'
import { parseRouteId, useProjectContext } from '@/pages/projects/projectContext'
import { paths } from '@/routes/paths'
import { PROJECT_ROLE_LABELS } from '@/types/enums'
import type { TaskAssignee, TaskDetails } from '@/types/task'
import { formatDate } from '@/utils/format'
import { canEditTask, canManageAssignees } from '@/utils/permissions'

export default function TaskDetailPage() {
  const { taskId: rawTaskId } = useParams()
  const taskId = parseRouteId(rawTaskId)
  if (taskId === null) return <TaskNotFound />
  return <TaskDetailContent key={taskId} taskId={taskId} />
}

function TaskDetailContent({ taskId }: { taskId: number }) {
  const user = useCurrentUser()
  const { projectId, myRole, isMember } = useProjectContext()
  const taskQuery = useTask(projectId, taskId)
  const updateTask = useUpdateTask(projectId, taskId)
  const cancelTask = useCancelTask(projectId, taskId)
  const reopenTask = useReopenTask(projectId, taskId)
  const [editOpen, setEditOpen] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  useDocumentTitle(taskQuery.data?.title)

  if (taskQuery.isPending) return <TaskDetailSkeleton />
  if (taskQuery.isError) {
    if (taskQuery.error.status === 404) return <TaskNotFound />
    return (
      <Alert variant="error" title="Couldn't load this task">
        <p>{taskQuery.error.message}</p>
        <Button variant="secondary" size="sm" className="mt-3" onClick={() => void taskQuery.refetch()}>
          Try again
        </Button>
      </Alert>
    )
  }

  const task = taskQuery.data
  const canEdit = canEditTask(user, myRole, task)
  // Same people who can edit can cancel and reopen.
  const canChangeLifecycle = canEdit
  const isCancelled = task.overallStatus === 'CANCELLED'
  const createdByMe = task.createdBy.userId === user.id

  return (
    <article className="space-y-6" aria-labelledby="task-title">
      <BackToTasks />

      <header className="rounded-lg border border-neutral-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <TaskTypeLabel type={task.type} />
              <span className="text-neutral-300" aria-hidden>
                |
              </span>
              <TaskPriorityLabel priority={task.priority} />
            </div>
            <h2
              id="task-title"
              className="text-xl font-semibold tracking-tight break-words text-neutral-900 sm:text-2xl"
            >
              {task.title}
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-sm text-neutral-600">
              <TaskStatusBadge status={task.overallStatus} />
              <span>Created by {createdByMe ? 'you' : task.createdBy.name}</span>
            </div>
          </div>
          {canEdit && (
            <div className="flex shrink-0 flex-wrap gap-2 self-start">
              <Button
                variant="secondary"
                onClick={() => {
                  updateTask.reset()
                  setEditOpen(true)
                }}
              >
                <Pencil className="size-4" aria-hidden />
                Edit task
              </Button>
              {canChangeLifecycle && !isCancelled && (
                <Button
                  variant="secondary"
                  className="text-red-700 ring-red-200 hover:bg-red-50"
                  onClick={() => setConfirmCancel(true)}
                >
                  <Ban className="size-4" aria-hidden />
                  Cancel task
                </Button>
              )}
            </div>
          )}
        </div>
      </header>

      {isCancelled && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-lg border border-neutral-300 bg-neutral-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <Ban className="mt-0.5 size-5 shrink-0 text-neutral-600" aria-hidden />
            <div className="text-sm">
              <p className="font-semibold text-neutral-900">This task is cancelled</p>
              <p className="text-neutral-600">
                Status updates and new assignments are paused until it is reopened.
              </p>
            </div>
          </div>
          {canChangeLifecycle && (
            <Button
              variant="secondary"
              className="self-start sm:self-auto"
              loading={reopenTask.isPending}
              onClick={() => reopenTask.mutate()}
            >
              <RotateCcw className="size-4" aria-hidden />
              Reopen task
            </Button>
          )}
        </div>
      )}

      {canChangeLifecycle && (
        <ConfirmDialog
          open={confirmCancel}
          title="Cancel this task?"
          tone="danger"
          confirmLabel="Cancel task"
          pending={cancelTask.isPending}
          onCancel={() => setConfirmCancel(false)}
          onConfirm={() => cancelTask.mutate(undefined, { onSettled: () => setConfirmCancel(false) })}
        >
          “{task.title}” will be marked as cancelled. Assignees keep their place, but nobody can update their
          status or be assigned until the task is reopened. You can reopen it at any time.
        </ConfirmDialog>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {isMember && <MyWorkCard task={task} projectId={projectId} currentUserId={user.id} />}

          <SectionCard title="Description">
            {task.description ? (
              <p className="text-sm leading-relaxed whitespace-pre-line text-neutral-700">{task.description}</p>
            ) : (
              <p className="text-sm text-neutral-500">No description provided.</p>
            )}
          </SectionCard>

          <AssigneesCard
            task={task}
            projectId={projectId}
            currentUserId={user.id}
            canManage={canManageAssignees(myRole)}
          />
        </div>

        <SectionCard title="Details" className="self-start">
          <dl className="divide-y divide-neutral-100 text-sm">
            <DetailRow label="Status">
              <TaskStatusBadge status={task.overallStatus} />
            </DetailRow>
            <DetailRow label="Priority">
              <TaskPriorityLabel priority={task.priority} />
            </DetailRow>
            <DetailRow label="Type">
              <TaskTypeLabel type={task.type} />
            </DetailRow>
            <DetailRow label="Start date">
              {task.startDate ? (
                <time dateTime={task.startDate}>{formatDate(task.startDate)}</time>
              ) : (
                <span className="text-neutral-400">Not set</span>
              )}
            </DetailRow>
            <DetailRow label="Deadline">
              <TaskDeadline deadline={task.deadline} status={task.overallStatus} />
            </DetailRow>
            <DetailRow label="Created by">{createdByMe ? 'You' : task.createdBy.name}</DetailRow>
          </dl>
        </SectionCard>
      </div>

      {canEdit && (
        <TaskFormModal
          mode="edit"
          task={task}
          open={editOpen}
          onClose={() => setEditOpen(false)}
          pending={updateTask.isPending}
          error={updateTask.error}
          onSubmit={(body, onServerError) =>
            updateTask.mutate(body, {
              onSuccess: () => {
                setEditOpen(false)
                toast.success('Task updated')
              },
              onError: onServerError,
            })
          }
        />
      )}
    </article>
  )
}

interface AssigneesCardProps {
  task: TaskDetails
  projectId: number
  currentUserId: number
  /** Project managers can assign members and remove anyone. */
  canManage: boolean
}

function AssigneesCard({ task, projectId, currentUserId, canManage }: AssigneesCardProps) {
  const [assignOpen, setAssignOpen] = useState(false)
  const [removing, setRemoving] = useState<TaskAssignee | null>(null)
  const unassignMember = useUnassignMember(projectId, task.taskId)

  return (
    <SectionCard
      title={`Assignees (${task.assignees.length})`}
      aside={
        <div className="flex flex-wrap items-center gap-4">
          <TaskProgress summary={task.assignmentSummary} className="w-40" />
          {canManage && task.overallStatus !== 'CANCELLED' && (
            <Button size="sm" variant="secondary" onClick={() => setAssignOpen(true)}>
              <UserPlus className="size-4" aria-hidden />
              Assign members
            </Button>
          )}
        </div>
      }
    >
      {task.assignees.length === 0 ? (
        <div className="flex items-center gap-2 text-sm text-neutral-500">
          <Users className="size-4" aria-hidden />
          Nobody is assigned to this task yet.
        </div>
      ) : (
        <ul className="-my-2 divide-y divide-neutral-100">
          {task.assignees.map((assignee) => {
            const isMe = assignee.userId === currentUserId
            return (
              <li key={assignee.userId} className="flex items-center justify-between gap-3 py-2.5">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={assignee.name} size="sm" />
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 truncate text-sm font-medium text-neutral-900">
                      {assignee.name}
                      {isMe && <Badge tone="muted">You</Badge>}
                    </p>
                    <p className="text-xs text-neutral-500">{PROJECT_ROLE_LABELS[assignee.projectRole]}</p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <TaskStatusBadge status={assignee.status} />
                  {/* Leaving yourself is done from "Your work". */}
                  {canManage && !isMe && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 text-neutral-500 hover:text-red-700"
                      aria-label={`Remove ${assignee.name} from this task`}
                      title="Remove from task"
                      onClick={() => setRemoving(assignee)}
                    >
                      <UserMinus className="size-4" aria-hidden />
                    </Button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {canManage && (
        <>
          <AssignMembersModal
            open={assignOpen}
            onClose={() => setAssignOpen(false)}
            projectId={projectId}
            taskId={task.taskId}
            taskTitle={task.title}
          />
          <ConfirmDialog
            open={removing !== null}
            title="Remove from task?"
            tone="danger"
            confirmLabel="Remove"
            pending={unassignMember.isPending}
            onCancel={() => setRemoving(null)}
            onConfirm={() => {
              if (!removing) return
              unassignMember.mutate(
                { userId: removing.userId, name: removing.name },
                { onSettled: () => setRemoving(null) },
              )
            }}
          >
            {removing && (
              <>
                <strong className="font-medium text-neutral-900">{removing.name}</strong> will be removed from “
                {task.title}” and their progress on it will be lost.
              </>
            )}
          </ConfirmDialog>
        </>
      )}
    </SectionCard>
  )
}

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
      <dt className="text-neutral-500">{label}</dt>
      <dd className="text-right text-neutral-900">{children}</dd>
    </div>
  )
}

function BackToTasks() {
  const { projectId } = useProjectContext()
  return (
    <Link
      to={paths.project(projectId)}
      className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-600 hover:text-neutral-900"
    >
      <ArrowLeft className="size-4" aria-hidden />
      All tasks
    </Link>
  )
}

function TaskNotFound() {
  return (
    <EmptyState
      icon={ClipboardX}
      title="Task not found"
      description="This task doesn't exist in this project, or it may have been removed."
      action={<BackToTasks />}
    />
  )
}

function TaskDetailSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading task">
      <Skeleton className="h-4 w-20" />
      <div className="space-y-3 rounded-lg border border-neutral-200 bg-white p-6">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-7 w-2/3" />
        <Skeleton className="h-5 w-48" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-40 lg:col-span-2" />
        <Skeleton className="h-40" />
      </div>
    </div>
  )
}
