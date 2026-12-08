import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'

interface SectionCardProps {
  title: string
  /** Shown on the right of the header (actions, summaries). */
  aside?: ReactNode
  children: ReactNode
  className?: string
}

export function SectionCard({ title, aside, children, className }: SectionCardProps) {
  return (
    <section className={cn('rounded-lg border border-neutral-200 bg-white', className)}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 px-5 py-3">
        <h3 className="text-sm font-semibold text-neutral-900">{title}</h3>
        {aside}
      </div>
      <div className="px-5 py-4">{children}</div>
    </section>
  )
}
