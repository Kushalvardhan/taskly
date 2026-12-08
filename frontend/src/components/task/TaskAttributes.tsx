import {
  Bug,
  CalendarClock,
  ChevronDown,
  ChevronsUp,
  ChevronUp,
  Equal,
  Sparkles,
  SquareCheck,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react'
import { Badge, type BadgeTone } from '@/components/common/Badge'
import {
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  TASK_TYPE_LABELS,
  type TaskPriority,
  type TaskStatus,
  type TaskType,
} from '@/types/enums'
import { cn } from '@/utils/cn'
import { formatDate } from '@/utils/format'
import { isOverdue } from '@/utils/tasks'

/* ---------- Status ---------- */

const STATUS_TONES: Record<TaskStatus, BadgeTone> = {
  TODO: 'outline',
  IN_PROGRESS: 'neutral',
  COMPLETED: 'solid',
  CANCELLED: 'muted',
}

export function TaskStatusBadge({ status, className }: { status: TaskStatus; className?: string }) {
  return (
    <Badge tone={STATUS_TONES[status]} className={cn(status === 'CANCELLED' && 'line-through', className)}>
      {status === 'IN_PROGRESS' && (
        <span className="mr-1.5 size-1.5 rounded-full bg-neutral-600" aria-hidden />
      )}
      {TASK_STATUS_LABELS[status]}
    </Badge>
  )
}

/* ---------- Priority ---------- */

const PRIORITY_STYLES: Record<TaskPriority, { icon: LucideIcon; className: string }> = {
  CRITICAL: { icon: ChevronsUp, className: 'font-semibold text-red-700' },
  HIGH: { icon: ChevronUp, className: 'font-medium text-neutral-900' },
  MEDIUM: { icon: Equal, className: 'text-neutral-600' },
  LOW: { icon: ChevronDown, className: 'text-neutral-500' },
}

export function TaskPriorityLabel({ priority, className }: { priority: TaskPriority; className?: string }) {
  const { icon: Icon, className: styleClass } = PRIORITY_STYLES[priority]
  return (
    <span className={cn('inline-flex items-center gap-1', styleClass, className)}>
      <Icon className="size-3.5 shrink-0" aria-hidden />
      <span>
        <span className="sr-only">Priority: </span>
        {TASK_PRIORITY_LABELS[priority]}
      </span>
    </span>
  )
}

/* ---------- Type ---------- */

const TYPE_ICONS: Record<TaskType, LucideIcon> = {
  TASK: SquareCheck,
  BUG: Bug,
  FEATURE: Sparkles,
  IMPROVEMENT: TrendingUp,
}

export function TaskTypeLabel({ type, className }: { type: TaskType; className?: string }) {
  const Icon = TYPE_ICONS[type]
  return (
    <span className={cn('inline-flex items-center gap-1 text-neutral-600', className)}>
      <Icon className="size-3.5 shrink-0" aria-hidden />
      <span>
        <span className="sr-only">Type: </span>
        {TASK_TYPE_LABELS[type]}
      </span>
    </span>
  )
}

/* ---------- Deadline ---------- */

export function TaskDeadline({
  deadline,
  status,
  className,
}: {
  deadline: string | null
  status: TaskStatus
  className?: string
}) {
  if (!deadline) {
    return <span className={cn('text-sm text-neutral-400', className)}>No deadline</span>
  }
  const overdue = isOverdue(deadline, status)
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-sm',
        overdue ? 'font-medium text-red-700' : 'text-neutral-600',
        className,
      )}
    >
      <CalendarClock className="size-4 shrink-0" aria-hidden />
      <span>
        <span className="sr-only">{overdue ? 'Overdue, was due ' : 'Due '}</span>
        <time dateTime={deadline}>{formatDate(deadline)}</time>
        {overdue && <span aria-hidden> · Overdue</span>}
      </span>
    </span>
  )
}
