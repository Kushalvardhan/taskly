import type { AssignmentSummary } from '@/types/task'
import { cn } from '@/utils/cn'

/** "2 of 3 done" with a thin bar, from the per-assignee statuses. */
export function TaskProgress({ summary, className }: { summary: AssignmentSummary; className?: string }) {
  const { totalAssignees: total, completed } = summary

  if (total === 0) {
    return <span className={cn('text-sm text-neutral-400', className)}>Unassigned</span>
  }

  const percent = Math.round((completed / total) * 100)

  return (
    <div className={cn('space-y-1', className)}>
      <div className="flex items-baseline justify-between gap-2 text-xs text-neutral-600">
        <span>
          {completed} of {total} done
        </span>
        <span className="tabular-nums">{percent}%</span>
      </div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={completed}
        aria-label={`${completed} of ${total} assignees completed`}
        className="h-1.5 overflow-hidden rounded-full bg-neutral-200"
      >
        <div className="h-full rounded-full bg-neutral-900 transition-[width]" style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}
