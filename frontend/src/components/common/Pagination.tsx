import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useId } from 'react'
import { Button } from './Button'
import { Select } from './Select'

interface PaginationProps {
  /** 1-based current page. */
  page: number
  totalPages: number
  totalElements: number
  size: number
  pageSizes: readonly number[]
  onPageChange: (page: number) => void
  onSizeChange: (size: number) => void
  itemLabel?: string
}

export function Pagination({
  page,
  totalPages,
  totalElements,
  size,
  pageSizes,
  onPageChange,
  onSizeChange,
  itemLabel = 'items',
}: PaginationProps) {
  const sizeId = useId()
  const first = totalElements === 0 ? 0 : (page - 1) * size + 1
  const last = Math.min(page * size, totalElements)

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-col gap-3 border-t border-neutral-200 px-4 py-3 text-sm text-neutral-600 sm:flex-row sm:items-center sm:justify-between sm:px-5"
    >
      <p>
        Showing <span className="font-medium text-neutral-900">{first}</span>–
        <span className="font-medium text-neutral-900">{last}</span> of{' '}
        <span className="font-medium text-neutral-900">{totalElements}</span> {itemLabel}
      </p>

      <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
        <div className="flex items-center gap-2">
          <label htmlFor={sizeId} className="whitespace-nowrap">
            Per page
          </label>
          <Select
            id={sizeId}
            selectSize="sm"
            className="w-20"
            value={size}
            onChange={(event) => onSizeChange(Number(event.target.value))}
          >
            {pageSizes.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            aria-label="Previous page"
          >
            <ChevronLeft className="size-4" aria-hidden />
            <span className="hidden sm:inline">Previous</span>
          </Button>
          <span className="tabular-nums whitespace-nowrap" aria-current="page">
            Page {page} of {Math.max(totalPages, 1)}
          </span>
          <Button
            variant="secondary"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            aria-label="Next page"
          >
            <span className="hidden sm:inline">Next</span>
            <ChevronRight className="size-4" aria-hidden />
          </Button>
        </div>
      </div>
    </nav>
  )
}
