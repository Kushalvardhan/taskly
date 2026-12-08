import { Link } from 'react-router-dom'
import { Badge } from '@/components/common/Badge'
import { paths } from '@/routes/paths'
import { TASK_STATUS_LABELS } from '@/types/enums'
import type { TaskListItem } from '@/types/task'
import { AssigneeStack } from './AssigneeStack'
import { TaskDeadline, TaskPriorityLabel, TaskStatusBadge, TaskTypeLabel } from './TaskAttributes'
import { TaskProgress } from './TaskProgress'

interface TaskListRowProps {
  projectId: number
  task: TaskListItem
  currentUserId: number
}

/**
 * One task in the list. Stacks on small screens and lines up in
 * fixed-width columns from `lg` upwards.
 */
export function TaskListRow({ projectId, task, currentUserId }: TaskListRowProps) {
  const createdByMe = task.createdBy.userId === currentUserId

  return (
    <li className="group relative px-4 py-4 transition-colors hover:bg-neutral-50 sm:px-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-6">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold break-words text-neutral-900">
            {/* Stretched link: the whole row opens the task. */}
            <Link
              to={paths.task(projectId, task.taskId)}
              className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-neutral-900 focus-visible:after:ring-inset"
            >
              {task.title}
            </Link>
          </h3>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <TaskTypeLabel type={task.type} />
            <span className="text-neutral-300" aria-hidden>
              |
            </span>
            <TaskPriorityLabel priority={task.priority} />
            <span className="text-neutral-300" aria-hidden>
              |
            </span>
            <span className="text-neutral-500">
              by {createdByMe ? 'you' : task.createdBy.name}
            </span>
            {task.myAssignment.assigned && task.myAssignment.status && (
              <Badge tone="outline" className="text-[11px]">
                You · {TASK_STATUS_LABELS[task.myAssignment.status]}
              </Badge>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 lg:flex-nowrap lg:gap-6">
          <div className="hidden w-24 lg:flex">
            <AssigneeStack previews={task.assigneePreview} total={task.assignmentSummary.totalAssignees} />
          </div>
          <TaskProgress summary={task.assignmentSummary} className="w-36 lg:w-32" />
          <TaskDeadline deadline={task.deadline} status={task.overallStatus} className="lg:w-40" />
          <div className="lg:flex lg:w-28 lg:justify-end">
            <TaskStatusBadge status={task.overallStatus} />
          </div>
        </div>
      </div>
    </li>
  )
}
