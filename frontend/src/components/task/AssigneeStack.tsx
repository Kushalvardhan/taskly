import type { AssigneePreview } from '@/types/task'
import { cn } from '@/utils/cn'
import { getInitials } from '@/utils/format'

interface AssigneeStackProps {
  /** Up to 3 previews, as returned by the task list. */
  previews: AssigneePreview[]
  total: number
  className?: string
}

/** Overlapping initials for a task's assignees, with "+N" for the rest. */
export function AssigneeStack({ previews, total, className }: AssigneeStackProps) {
  if (total === 0) return null

  const extra = Math.max(total - previews.length, 0)
  const names = previews.map((p) => p.name).join(', ')
  const label = extra > 0 ? `Assigned to ${names} and ${extra} more` : `Assigned to ${names}`

  return (
    <div className={cn('flex items-center', className)} aria-label={label} role="img">
      {previews.map((preview, index) => (
        <span
          key={preview.userId}
          title={preview.name}
          className={cn(
            'flex size-7 items-center justify-center rounded-full bg-neutral-200 text-[11px] font-semibold text-neutral-800 ring-2 ring-white',
            index > 0 && '-ml-2',
          )}
        >
          {getInitials(preview.name)}
        </span>
      ))}
      {extra > 0 && (
        <span className="-ml-2 flex size-7 items-center justify-center rounded-full bg-neutral-900 text-[11px] font-semibold text-white ring-2 ring-white">
          +{extra}
        </span>
      )}
    </div>
  )
}
