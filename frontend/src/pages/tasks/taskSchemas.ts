import { z } from 'zod'
import { TASK_PRIORITIES, TASK_TYPES } from '@/types/enums'
import { todayInputValue } from '@/utils/dates'

// Limits mirror CreateTaskRequestDto / UpdateTaskRequestDto on the backend.
export const TASK_TITLE_MAX = 150
export const TASK_DESCRIPTION_MAX = 2000

/** Dates as they were when editing started ('' if unset). Omit when creating. */
export interface OriginalTaskDates {
  startDate: string
  deadline: string
}

/**
 * Task form schema. Dates use "YYYY-MM-DD" strings from <input type="date">.
 *
 * When editing, an unchanged date is accepted even if it is now in the past
 * (it isn't sent), and a date that was set can't be cleared because the
 * backend treats a missing field as "leave unchanged".
 */
export function buildTaskSchema(original?: OriginalTaskDates) {
  return z
    .object({
      title: z
        .string()
        .trim()
        .min(1, 'Task title is required')
        .max(TASK_TITLE_MAX, `Task title must not exceed ${TASK_TITLE_MAX} characters`),
      description: z
        .string()
        .trim()
        .max(TASK_DESCRIPTION_MAX, `Description must not exceed ${TASK_DESCRIPTION_MAX} characters`),
      type: z.enum(TASK_TYPES, 'Choose a task type'),
      priority: z.enum(TASK_PRIORITIES, 'Choose a priority'),
      startDate: z.string(),
      deadline: z.string(),
    })
    .superRefine((values, ctx) => {
      const today = todayInputValue()
      const startChanged = values.startDate !== (original?.startDate ?? '')
      const deadlineChanged = values.deadline !== (original?.deadline ?? '')

      if (original?.startDate && !values.startDate) {
        ctx.addIssue({ code: 'custom', path: ['startDate'], message: "A start date can't be removed once set" })
      }
      if (original?.deadline && !values.deadline) {
        ctx.addIssue({ code: 'custom', path: ['deadline'], message: "A deadline can't be removed once set" })
      }
      if (values.startDate && startChanged && values.startDate < today) {
        ctx.addIssue({ code: 'custom', path: ['startDate'], message: "Start date can't be in the past" })
      }
      if (values.deadline && deadlineChanged && values.deadline < today) {
        ctx.addIssue({ code: 'custom', path: ['deadline'], message: "Deadline can't be in the past" })
      }
      if (values.startDate && values.deadline && values.deadline < values.startDate) {
        ctx.addIssue({
          code: 'custom',
          path: ['deadline'],
          message: 'Deadline must be on or after the start date',
        })
      }
    })
}

export type TaskFormValues = z.infer<ReturnType<typeof buildTaskSchema>>
