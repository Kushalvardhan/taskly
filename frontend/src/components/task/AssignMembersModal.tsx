import { Search, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Alert } from '@/components/common/Alert'
import { Avatar } from '@/components/common/Avatar'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Input } from '@/components/common/Input'
import { Modal } from '@/components/common/Modal'
import { Skeleton } from '@/components/common/Skeleton'
import { useAssignMembers, useAssignmentOptions } from '@/hooks/useTasks'
import { PROJECT_ROLE_LABELS } from '@/types/enums'
import type { AssignmentOption } from '@/types/task'
import { cn } from '@/utils/cn'

interface AssignMembersModalProps {
  open: boolean
  onClose: () => void
  projectId: number
  taskId: number
  taskTitle: string
}

export function AssignMembersModal({ open, onClose, projectId, taskId, taskTitle }: AssignMembersModalProps) {
  const assignMembers = useAssignMembers(projectId, taskId)

  const close = () => {
    assignMembers.reset()
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title="Assign members"
      description={<>Choose who should work on “{taskTitle}”.</>}
      preventClose={assignMembers.isPending}
    >
      {/* Body (and its selection state) is mounted only while open. */}
      <AssignMembersBody
        projectId={projectId}
        taskId={taskId}
        pending={assignMembers.isPending}
        error={assignMembers.error?.message ?? null}
        onCancel={close}
        onSubmit={(userIds) => assignMembers.mutate(userIds, { onSuccess: close })}
      />
    </Modal>
  )
}

interface BodyProps {
  projectId: number
  taskId: number
  pending: boolean
  error: string | null
  onCancel: () => void
  onSubmit: (userIds: number[]) => void
}

function AssignMembersBody({ projectId, taskId, pending, error, onCancel, onSubmit }: BodyProps) {
  const optionsQuery = useAssignmentOptions(projectId, taskId, true)
  const [selected, setSelected] = useState<Set<number>>(() => new Set())
  const [search, setSearch] = useState('')

  const options = useMemo(() => optionsQuery.data ?? [], [optionsQuery.data])
  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    const sorted = [...options].sort(
      (a, b) => Number(a.assigned) - Number(b.assigned) || a.name.localeCompare(b.name),
    )
    return term
      ? sorted.filter((o) => o.name.toLowerCase().includes(term) || o.email.toLowerCase().includes(term))
      : sorted
  }, [options, search])

  const unassignedCount = options.filter((o) => !o.assigned).length

  const toggle = (userId: number) =>
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(userId)) next.delete(userId)
      else next.add(userId)
      return next
    })

  return (
    <div className="space-y-4">
      {error && <Alert variant="error">{error}</Alert>}

      {optionsQuery.isPending ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading members">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : optionsQuery.isError ? (
        <Alert variant="error" title="Couldn't load project members">
          {optionsQuery.error.message}
        </Alert>
      ) : unassignedCount === 0 ? (
        <div className="flex flex-col items-center gap-2 py-6 text-center text-sm text-neutral-600">
          <Users className="size-6 text-neutral-400" aria-hidden />
          Every project member is already assigned to this task.
        </div>
      ) : (
        <>
          {options.length > 6 && (
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-400"
                aria-hidden
              />
              <Input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search members"
                aria-label="Search members"
                className="pl-9"
              />
            </div>
          )}

          <fieldset>
            <legend className="sr-only">Project members</legend>
            <ul className="max-h-80 divide-y divide-neutral-100 overflow-y-auto rounded-md border border-neutral-200">
              {visible.map((option) => (
                <OptionRow
                  key={option.userId}
                  option={option}
                  checked={option.assigned || selected.has(option.userId)}
                  onToggle={() => toggle(option.userId)}
                />
              ))}
              {visible.length === 0 && (
                <li className="px-4 py-6 text-center text-sm text-neutral-500">No matching members.</li>
              )}
            </ul>
          </fieldset>
        </>
      )}

      <div className="flex flex-col-reverse gap-2 border-t border-neutral-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-neutral-600" aria-live="polite">
          {selected.size > 0 ? `${selected.size} selected` : 'Select one or more members'}
        </p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Button variant="secondary" onClick={onCancel} disabled={pending}>
            Cancel
          </Button>
          <Button
            onClick={() => onSubmit([...selected])}
            disabled={selected.size === 0}
            loading={pending}
          >
            {selected.size > 1 ? `Assign ${selected.size} members` : 'Assign member'}
          </Button>
        </div>
      </div>
    </div>
  )
}

function OptionRow({
  option,
  checked,
  onToggle,
}: {
  option: AssignmentOption
  checked: boolean
  onToggle: () => void
}) {
  const id = `assign-option-${option.userId}`
  return (
    <li>
      <label
        htmlFor={id}
        className={cn(
          'flex items-center gap-3 px-4 py-2.5',
          option.assigned ? 'cursor-not-allowed bg-neutral-50' : 'cursor-pointer hover:bg-neutral-50',
        )}
      >
        <input
          id={id}
          type="checkbox"
          checked={checked}
          disabled={option.assigned}
          onChange={onToggle}
          className="size-4 shrink-0 rounded border-neutral-300 accent-neutral-900"
        />
        <Avatar name={option.name} size="sm" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-neutral-900">{option.name}</span>
          <span className="block truncate text-xs text-neutral-500">
            {option.email} · {PROJECT_ROLE_LABELS[option.projectRole]}
          </span>
        </span>
        {option.assigned && <Badge tone="muted">Assigned</Badge>}
      </label>
    </li>
  )
}
