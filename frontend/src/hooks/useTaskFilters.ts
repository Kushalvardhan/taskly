import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  DEFAULT_TASK_FILTERS,
  parseTaskFilters,
  toTaskSearchParams,
  type TaskFilters,
} from '@/utils/taskFilters'

/** Task list filters backed by the URL query string. */
export function useTaskFilters() {
  const [searchParams, setSearchParams] = useSearchParams()
  const filters = useMemo(() => parseTaskFilters(searchParams), [searchParams])

  /**
   * Applies changes. Any change other than paging returns to page 1.
   * Paging adds a history entry (so Back works); filter tweaks replace it.
   */
  const updateFilters = useCallback(
    (changes: Partial<TaskFilters>, options?: { replace?: boolean }) => {
      const isPaging = changes.page !== undefined
      setSearchParams(
        (previous) => {
          const current = parseTaskFilters(previous)
          return toTaskSearchParams({ ...current, ...changes, page: changes.page ?? 1 })
        },
        { replace: options?.replace ?? !isPaging },
      )
    },
    [setSearchParams],
  )

  /** Clears narrowing filters but keeps scope, sorting and page size. */
  const clearFilters = useCallback(() => {
    setSearchParams(
      (previous) => {
        const current = parseTaskFilters(previous)
        return toTaskSearchParams({
          ...DEFAULT_TASK_FILTERS,
          scope: current.scope,
          sortBy: current.sortBy,
          sortDirection: current.sortDirection,
          size: current.size,
        })
      },
      { replace: true },
    )
  }, [setSearchParams])

  return { filters, updateFilters, clearFilters }
}
