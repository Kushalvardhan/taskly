/*
 * Conversions between <input type="date"> values ("YYYY-MM-DD", in the
 * user's local time zone) and the ISO instants the backend stores.
 */

const pad = (n: number) => String(n).padStart(2, '0')

/** ISO instant -> local "YYYY-MM-DD" ('' for missing/invalid). */
export function toDateInputValue(iso: string | null | undefined): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function todayInputValue(): string {
  return toDateInputValue(new Date().toISOString())
}

function parseLocalDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

/**
 * Start date -> instant at the start of that local day.
 * For today, use "now" (plus a minute of slack) because the backend
 * rejects start dates in the past (@FutureOrPresent).
 */
export function startDateToIso(value: string): string {
  if (value === todayInputValue()) return new Date(Date.now() + 60_000).toISOString()
  return parseLocalDate(value).toISOString()
}

/** Deadline -> end of that local day, so "due today" means by tonight. */
export function deadlineToIso(value: string): string {
  const date = parseLocalDate(value)
  date.setHours(23, 59, 59, 0)
  return date.toISOString()
}
