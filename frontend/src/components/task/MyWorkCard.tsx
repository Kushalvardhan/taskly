import { LogOut, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/common/Button'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { SectionCard } from '@/components/common/SectionCard'
import { SegmentedControl } from '@/components/common/SegmentedControl'
import { useSelfAssign, useUnassignMe, useUpdateMyStatus } from '@/hooks/useTasks'
import { ASSIGNMENT_STATUSES, TASK_STATUS_LABELS, type AssignmentStatus } from '@/types/enums'
import type { TaskDetails } from '@/types/task'

const STATUS_OPTIONS = ASSIGNMENT_STATUSES.map((status) => ({
  value: status,
  label: TASK_STATUS_LABELS[status],
}))

function isAssignmentStatus(value: string | null): value is AssignmentStatus {
  return value !== null && (ASSIGNMENT_STATUSES as readonly string[]).includes(value)
}

interface MyWorkCardProps {
  task: TaskDetails
  projectId: number
  currentUserId: number
}

/** The current member's own involvement: their status, or a way to join in. */
export function MyWorkCard({ task, projectId, currentUserId }: MyWorkCardProps) {
  const updateStatus = useUpdateMyStatus(projectId, task.taskId, currentUserId)
  const selfAssign = useSelfAssign(projectId, task.taskId)
  const unassignMe = useUnassignMe(projectId, task.taskId)
  const [confirmLeave, setConfirmLeave] = useState(false)

  const { assigned, status } = task.myAssignment
  // The backend rejects assignments and status changes on cancelled tasks.
  const isCancelled = task.overallStatus === 'CANCELLED'

  if (!assigned) {
    return (
      <SectionCard title="Your work">
        {isCancelled ? (
          <p className="text-sm text-neutral-600">
            You aren't assigned to this task. Assignments are paused while it is cancelled.
          </p>
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-neutral-600">You aren't assigned to this task.</p>
            <Button loading={selfAssign.isPending} onClick={() => selfAssign.mutate()}>
              <UserPlus className="size-4" aria-hidden />
              Assign myself
            </Button>
          </div>
        )}
      </SectionCard>
    )
  }

  return (
    <SectionCard title="Your work">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <p className="text-sm text-neutral-600" id="my-status-label">
            Your status on this task
          </p>
          {/* Disabled fieldset blocks clicks while saving, or while the task is cancelled. */}
          <fieldset
            disabled={updateStatus.isPending || isCancelled}
            aria-labelledby="my-status-label"
            className="disabled:opacity-60"
          >
            <SegmentedControl
              label="Your status"
              options={STATUS_OPTIONS}
              value={isAssignmentStatus(status) ? status : 'TODO'}
              onChange={(next) => {
                if (next !== status) updateStatus.mutate(next)
              }}
              className="w-full sm:w-auto"
            />
          </fieldset>
          {isCancelled && (
            <p className="text-xs text-neutral-500">Status updates are paused while the task is cancelled.</p>
          )}
        </div>
        <Button variant="ghost" className="self-start sm:self-auto" onClick={() => setConfirmLeave(true)}>
          <LogOut className="size-4" aria-hidden />
          Leave task
        </Button>
      </div>

      <ConfirmDialog
        open={confirmLeave}
        title="Leave this task?"
        tone="danger"
        confirmLabel="Leave task"
        pending={unassignMe.isPending}
        onCancel={() => setConfirmLeave(false)}
        onConfirm={() => unassignMe.mutate(undefined, { onSettled: () => setConfirmLeave(false) })}
      >
        You will be removed from “{task.title}” and your progress on it will be lost. You can assign
        yourself again later.
      </ConfirmDialog>
    </SectionCard>
  )
}
