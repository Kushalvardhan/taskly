import { ArrowDownNarrowWide, ArrowUpNarrowWide, Search, SlidersHorizontal, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Button } from '@/components/common/Button'
import { Input } from '@/components/common/Input'
import { SegmentedControl } from '@/components/common/SegmentedControl'
import { Select } from '@/components/common/Select'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import {
  TASK_PRIORITIES,
  TASK_PRIORITY_LABELS,
  TASK_SCOPE_LABELS,
  TASK_SCOPES,
  TASK_SORT_FIELDS,
  TASK_STATUS_LABELS,
  TASK_STATUSES,
  TASK_TYPE_LABELS,
  TASK_TYPES,
  type SortDirection,
  type TaskSortField,
} from '@/types/enums'
import type { ProjectMember } from '@/types/project'
import { cn } from '@/utils/cn'
import { countActiveFilters, type TaskFilters } from '@/utils/taskFilters'

const SORT_LABELS: Record<TaskSortField, string> = {
  deadline: 'Deadline',
  createdAt: 'Date created',
  priority: 'Priority',
  title: 'Title',
  status: 'Status',
}

/** Direction applied when a sort field is picked (the toggle can still flip it). */
const DEFAULT_SORT_DIRECTION: Record<TaskSortField, SortDirection> = {
  deadline: 'ASC', // soonest first
  createdAt: 'DESC', // newest first
  priority: 'DESC', // most urgent (Critical) first
  title: 'ASC', // A–Z
  status: 'ASC', // To do → In progress → Completed → Cancelled
}

const SCOPE_OPTIONS =TASK_SCOPES.map((scope) => ({ value: scope, label: TASK_SCOPE_LABELS[scope] }))

interface TaskFiltersBarProps {
  filters: TaskFilters
  onChange: (changes: Partial<TaskFilters>) => void
  onClear: () => void
  /** Change this to reset the search box's text (e.g. after clearing filters). */
  searchResetKey: number
  members: ProjectMember[]
  /** Non-members have no "my tasks", so the scope switch is hidden. */
  showScope: boolean
}

export function TaskFiltersBar({
  filters,
  onChange,
  onClear,
  searchResetKey,
  members,
  showScope,
}: TaskFiltersBarProps) {
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)
  const ids = useId()
  const activeCount = countActiveFilters(filters)
  const panelId = `${ids}-filters`

  // Empty string in a <select> means "any".
  const optional = <T extends string>(value: string) => (value === '' ? undefined : (value as T))
  const sortAscending = filters.sortDirection === 'ASC'

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {showScope ? (
          <SegmentedControl
            label="Show tasks"
            options={SCOPE_OPTIONS}
            value={filters.scope}
            onChange={(scope) => onChange({ scope })}
            className="w-full sm:w-auto"
          />
        ) : (
          <span className="hidden lg:block" />
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <SearchBox
            key={searchResetKey}
            value={filters.search}
            onCommit={(search) => onChange({ search })}
          />

          <div className="flex items-center gap-2">
            <Select
              aria-label="Sort tasks by"
              className="flex-1 sm:w-40 sm:flex-none"
              value={filters.sortBy}
              onChange={(event) => {
                const sortBy = event.target.value as TaskSortField
                onChange({ sortBy, sortDirection: DEFAULT_SORT_DIRECTION[sortBy] })
              }}
            >
              {TASK_SORT_FIELDS.map((field) => (
                <option key={field} value={field}>
                  Sort: {SORT_LABELS[field]}
                </option>
              ))}
            </Select>
            <Button
              variant="secondary"
              size="icon"
              className="size-10"
              onClick={() => onChange({ sortDirection: sortAscending ? 'DESC' : 'ASC' })}
              aria-label={sortAscending ? 'Sorted ascending. Switch to descending' : 'Sorted descending. Switch to ascending'}
              title={sortAscending ? 'Ascending' : 'Descending'}
            >
              {sortAscending ? (
                <ArrowUpNarrowWide className="size-4" aria-hidden />
              ) : (
                <ArrowDownNarrowWide className="size-4" aria-hidden />
              )}
            </Button>
            <Button
              variant="secondary"
              className="sm:hidden"
              aria-expanded={mobileFiltersOpen}
              aria-controls={panelId}
              onClick={() => setMobileFiltersOpen((open) => !open)}
            >
              <SlidersHorizontal className="size-4" aria-hidden />
              Filters
              {activeCount > 0 && (
                <span className="rounded-full bg-neutral-900 px-1.5 text-xs text-white">{activeCount}</span>
              )}
            </Button>
          </div>
        </div>
      </div>

      <div
        id={panelId}
        className={cn(
          'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4',
          filters.scope === 'MY_TASKS' && 'lg:grid-cols-5',
          !mobileFiltersOpen && 'hidden sm:grid',
        )}
      >
        <Select
          aria-label="Filter by status"
          value={filters.status ?? ''}
          onChange={(event) => onChange({ status: optional(event.target.value) })}
        >
          <option value="">All statuses</option>
          {TASK_STATUSES.map((status) => (
            <option key={status} value={status}>
              {TASK_STATUS_LABELS[status]}
            </option>
          ))}
        </Select>

        {filters.scope === 'MY_TASKS' && (
          <Select
            aria-label="Filter by my assignment status"
            value={filters.myStatus ?? ''}
            onChange={(event) => onChange({ myStatus: optional(event.target.value) })}
          >
            <option value="">My status: any</option>
            {TASK_STATUSES.filter((s) => s !== 'CANCELLED').map((status) => (
              <option key={status} value={status}>
                My status: {TASK_STATUS_LABELS[status]}
              </option>
            ))}
          </Select>
        )}

        <Select
          aria-label="Filter by priority"
          value={filters.priority ?? ''}
          onChange={(event) => onChange({ priority: optional(event.target.value) })}
        >
          <option value="">All priorities</option>
          {TASK_PRIORITIES.map((priority) => (
            <option key={priority} value={priority}>
              {TASK_PRIORITY_LABELS[priority]}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filter by type"
          value={filters.type ?? ''}
          onChange={(event) => onChange({ type: optional(event.target.value) })}
        >
          <option value="">All types</option>
          {TASK_TYPES.map((type) => (
            <option key={type} value={type}>
              {TASK_TYPE_LABELS[type]}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filter by assignee"
          value={filters.assigneeId ?? ''}
          onChange={(event) =>
            onChange({ assigneeId: event.target.value ? Number(event.target.value) : undefined })
          }
        >
          <option value="">All assignees</option>
          {members.map((member) => (
            <option key={member.userId} value={member.userId}>
              {member.memberName} ({member.memberEmail})
            </option>
          ))}
        </Select>
      </div>

      {activeCount > 0 && (
        <button
          type="button"
          onClick={onClear}
          className="inline-flex items-center gap-1 text-sm font-medium text-neutral-600 underline-offset-4 hover:text-neutral-900 hover:underline"
        >
          <X className="size-4" aria-hidden />
          Clear {activeCount === 1 ? 'filter' : `${activeCount} filters`}
        </button>
      )}
    </div>
  )
}

/** Search input that updates the URL only after typing pauses. */
function SearchBox({ value, onCommit }: { value: string; onCommit: (value: string) => void }) {
  const [text, setText] = useState(value)
  const debounced = useDebouncedValue(text, 350)
  // Commit only when the *typed* text settles, never because the URL
  // changed underneath (e.g. browser Back), which would undo navigation.
  const lastDebounced = useRef(debounced)

  useEffect(() => {
    if (debounced === lastDebounced.current) return
    lastDebounced.current = debounced
    if (debounced.trim() !== value.trim()) onCommit(debounced)
  }, [debounced, value, onCommit])

  return (
    <div className="relative sm:w-64">
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-400"
        aria-hidden
      />
      <Input
        type="search"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Search task titles"
        aria-label="Search task titles"
        maxLength={100}
        className="pl-9"
      />
    </div>
  )
}
