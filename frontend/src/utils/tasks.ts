import type { TaskStatus } from '@/types/enums'

/** Past its deadline and not finished (completed/cancelled tasks are never overdue). */
export function isOverdue(deadline: string | null, status: TaskStatus): boolean {
  if (!deadline || status === 'COMPLETED' || status === 'CANCELLED') return false
  return new Date(deadline).getTime() < Date.now()
}
