import {
  SORT_DIRECTIONS,
  TASK_PRIORITIES,
  TASK_SCOPES,
  TASK_SORT_FIELDS,
  TASK_STATUSES,
  TASK_TYPES,
  type SortDirection,
  type TaskPriority,
  type TaskScope,
  type TaskSortField,
  type TaskStatus,
  type TaskType,
} from '@/types/enums'
import type { TaskListParams } from '@/types/task'

/** Task list state as kept in the URL. `page` is 1-based here (0-based in the API). */
export interface TaskFilters {
  scope: TaskScope
  status?: TaskStatus
  myStatus?: TaskStatus
  priority?: TaskPriority
  type?: TaskType
  assigneeId?: number
  search: string
  sortBy: TaskSortField
  sortDirection: SortDirection
  page: number
  size: number
}

export const PAGE_SIZES = [10, 20, 50] as const

export const DEFAULT_TASK_FILTERS: TaskFilters = {
  scope: 'ALL',
  search: '',
  sortBy: 'deadline',
  sortDirection: 'ASC',
  page: 1,
  size: 10,
}

/** URL query keys (short and readable). */
const KEYS = {
  scope: 'scope',
  status: 'status',
  myStatus: 'myStatus',
  priority: 'priority',
  type: 'type',
  assigneeId: 'assignee',
  search: 'q',
  sortBy: 'sort',
  sortDirection: 'dir',
  page: 'page',
  size: 'size',
} as const

function oneOf<T extends string>(allowed: readonly T[], value: string | null): T | undefined {
  return value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : undefined
}

function positiveInt(value: string | null): number | undefined {
  if (!value || !/^\d+$/.test(value)) return undefined
  const n = Number(value)
  return Number.isSafeInteger(n) && n > 0 ? n : undefined
}

/** Reads filters from the URL, ignoring anything invalid (hand-edited links). */
export function parseTaskFilters(params: URLSearchParams): TaskFilters {
  const size = positiveInt(params.get(KEYS.size))
  return {
    scope: oneOf(TASK_SCOPES, params.get(KEYS.scope)) ?? DEFAULT_TASK_FILTERS.scope,
    status: oneOf(TASK_STATUSES, params.get(KEYS.status)),
    myStatus: oneOf(TASK_STATUSES, params.get(KEYS.myStatus)),
    priority: oneOf(TASK_PRIORITIES, params.get(KEYS.priority)),
    type: oneOf(TASK_TYPES, params.get(KEYS.type)),
    assigneeId: positiveInt(params.get(KEYS.assigneeId)),
    search: params.get(KEYS.search)?.slice(0, 100) ?? '',
    sortBy: oneOf(TASK_SORT_FIELDS, params.get(KEYS.sortBy)) ?? DEFAULT_TASK_FILTERS.sortBy,
    sortDirection: oneOf(SORT_DIRECTIONS, params.get(KEYS.sortDirection)) ?? DEFAULT_TASK_FILTERS.sortDirection,
    page: positiveInt(params.get(KEYS.page)) ?? DEFAULT_TASK_FILTERS.page,
    size: size && (PAGE_SIZES as readonly number[]).includes(size) ? size : DEFAULT_TASK_FILTERS.size,
  }
}

/** Writes filters to URL params, omitting defaults to keep links short. */
export function toTaskSearchParams(filters: TaskFilters): URLSearchParams {
  const params = new URLSearchParams()
  for (const key of Object.keys(KEYS) as (keyof TaskFilters)[]) {
    const value = filters[key]
    if (value === undefined || value === '' || value === DEFAULT_TASK_FILTERS[key]) continue
    params.set(KEYS[key], String(value))
  }
  return params
}

/** Converts URL state to the backend's query parameters. */
export function toTaskListParams(filters: TaskFilters): TaskListParams {
  return {
    scope: filters.scope,
    status: filters.status,
    // "My status" only makes sense for tasks assigned to me.
    myStatus: filters.scope === 'MY_TASKS' ? filters.myStatus : undefined,
    priority: filters.priority,
    type: filters.type,
    assigneeId: filters.assigneeId,
    search: filters.search.trim() || undefined,
    sortBy: filters.sortBy,
    sortDirection: filters.sortDirection,
    page: filters.page - 1,
    size: filters.size,
  }
}

/** Number of narrowing filters in effect (excludes scope, sort and paging). */
export function countActiveFilters(filters: TaskFilters): number {
  return [
    filters.status,
    filters.scope === 'MY_TASKS' ? filters.myStatus : undefined,
    filters.priority,
    filters.type,
    filters.assigneeId,
    filters.search.trim() || undefined,
  ].filter((value) => value !== undefined).length
}
