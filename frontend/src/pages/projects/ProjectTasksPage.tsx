import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { ListTodo, Plus, SearchX } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Alert } from '@/components/common/Alert'
import { Button } from '@/components/common/Button'
import { EmptyState } from '@/components/common/EmptyState'
import { Pagination } from '@/components/common/Pagination'
import { Skeleton } from '@/components/common/Skeleton'
import { TaskFiltersBar } from '@/components/task/TaskFiltersBar'
import { TaskFormModal } from '@/components/task/TaskFormModal'
import { TaskListRow } from '@/components/task/TaskListRow'
import { useCurrentUser } from '@/hooks/useAuth'
import { useTaskFilters } from '@/hooks/useTaskFilters'
import { useCreateTask, useTasks } from '@/hooks/useTasks'
import { paths } from '@/routes/paths'
import { cn } from '@/utils/cn'
import { pluralize } from '@/utils/format'
import { canCreateTask } from '@/utils/permissions'
import { countActiveFilters, PAGE_SIZES, toTaskListParams } from '@/utils/taskFilters'
import { useProjectContext } from './projectContext'

export default function ProjectTasksPage() {
  const user = useCurrentUser()
  const { projectId, project, members, isMember, myRole } = useProjectContext()
  useDocumentTitle(`Tasks · ${project.name}`)
  const navigate = useNavigate()
  const { filters, updateFilters, clearFilters } = useTaskFilters()
  const tasksQuery = useTasks(projectId, toTaskListParams(filters))

  const data = tasksQuery.data
  const hasActiveFilters = countActiveFilters(filters) > 0 || filters.scope !== 'ALL'

  // If filtering shrank the result set below the current page (or the URL
  // points past the end), jump to the last real page.
  useEffect(() => {
    if (data && data.totalPages > 0 && filters.page > data.totalPages) {
      // Replace, so Back doesn't return to the out-of-range page.
      updateFilters({ page: data.totalPages }, { replace: true })
    }
  }, [data, filters.page, updateFilters])

  // Bumped whenever filters are cleared so the search box drops its text.
  const [searchResetKey, setSearchResetKey] = useState(0)

  const handleClear = () => {
    setSearchResetKey((key) => key + 1)
    clearFilters()
  }

  /** Clears filters AND scope in a single URL update. */
  const resetAll = () => {
    setSearchResetKey((key) => key + 1)
    updateFilters({
      scope: 'ALL',
      status: undefined,
      myStatus: undefined,
      priority: undefined,
      type: undefined,
      assigneeId: undefined,
      search: '',
    })
  }

  const [createOpen, setCreateOpen] = useState(false)
  const canCreate = canCreateTask(myRole)
  const createTask = useCreateTask(projectId)

  const openCreate = () => {
    createTask.reset()
    setCreateOpen(true)
  }

  const newTaskButton = canCreate ? (
    <Button onClick={openCreate}>
      <Plus className="size-4" aria-hidden />
      New task
    </Button>
  ) : null

  return (
    <section aria-labelledby="tasks-heading" className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 id="tasks-heading" className="text-base font-semibold text-neutral-900">
            Tasks
          </h2>
          {data && (
            <p className="text-sm text-neutral-600">
              {hasActiveFilters
                ? `${pluralize(data.totalElements, 'task')} match your filters`
                : pluralize(data.totalElements, 'task')}
            </p>
          )}
        </div>
        {newTaskButton}
      </div>

      {canCreate && (
        <TaskFormModal
          mode="create"
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          isMemberRole={myRole === 'MEMBER'}
          pending={createTask.isPending}
          error={createTask.error}
          onSubmit={(body, onServerError) =>
            createTask.mutate(body, {
              onSuccess: (task) => {
                setCreateOpen(false)
                toast.success(`Task "${task.title}" created`, {
                  description: task.assigneeId === user.id ? 'You have been assigned to it.' : undefined,
                  action: { label: 'View', onClick: () => navigate(paths.task(projectId, task.id)) },
                })
              },
              onError: onServerError,
            })
          }
        />
      )}

      <TaskFiltersBar
        filters={filters}
        onChange={updateFilters}
        onClear={handleClear}
        searchResetKey={searchResetKey}
        members={members}
        showScope={isMember}
      />

      <p className="sr-only" aria-live="polite">
        {data ? `${data.totalElements} tasks found` : ''}
      </p>

      {tasksQuery.isPending ? (
        <TaskListSkeleton />
      ) : tasksQuery.isError && !data ? (
        <Alert variant="error" title="Couldn't load tasks">
          <p>{tasksQuery.error.message}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => void tasksQuery.refetch()}>
              Try again
            </Button>
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={resetAll}>
                Reset filters
              </Button>
            )}
          </div>
        </Alert>
      ) : data && data.totalElements === 0 ? (
        hasActiveFilters ? (
          <EmptyState
            icon={SearchX}
            title="No tasks match these filters"
            description="Try removing a filter or searching for something else."
            action={
              <Button variant="secondary" onClick={resetAll}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={ListTodo}
            title="No tasks yet"
            description={
              isMember
                ? 'Create the first task for this project.'
                : 'This project has no tasks yet. Join it to start creating tasks.'
            }
            action={newTaskButton}
          />
        )
      ) : data ? (
        <div
          className={cn(
            'overflow-hidden rounded-lg border border-neutral-200 bg-white transition-opacity',
            // Dim the current page while the next one loads.
            tasksQuery.isPlaceholderData && 'opacity-60',
          )}
          aria-busy={tasksQuery.isFetching || undefined}
        >
          <div className="hidden border-b border-neutral-200 bg-neutral-50 px-5 py-2.5 text-xs font-medium tracking-wide text-neutral-500 uppercase lg:flex lg:items-center lg:gap-6">
            <span className="flex-1">Task</span>
            <span className="w-24">Assignees</span>
            <span className="w-32">Progress</span>
            <span className="w-40">Deadline</span>
            <span className="w-28 text-right">Status</span>
          </div>
          <ul className="divide-y divide-neutral-200">
            {data.content.map((task) => (
              <TaskListRow key={task.taskId} projectId={projectId} task={task} currentUserId={user.id} />
            ))}
          </ul>
          <Pagination
            page={filters.page}
            totalPages={data.totalPages}
            totalElements={data.totalElements}
            size={filters.size}
            pageSizes={PAGE_SIZES}
            itemLabel={data.totalElements === 1 ? 'task' : 'tasks'}
            onPageChange={(page) => updateFilters({ page })}
            onSizeChange={(size) => updateFilters({ size })}
          />
        </div>
      ) : null}
    </section>
  )
}

function TaskListSkeleton() {
  return (
    <div
      className="divide-y divide-neutral-200 rounded-lg border border-neutral-200 bg-white"
      aria-busy="true"
      aria-label="Loading tasks"
    >
      {Array.from({ length: 5 }, (_, index) => (
        <div key={index} className="flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-center lg:gap-6">
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-2/3 max-w-md" />
            <Skeleton className="h-3 w-48" />
          </div>
          <Skeleton className="h-3 w-32" />
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-5 w-20" />
        </div>
      ))}
    </div>
  )
}
