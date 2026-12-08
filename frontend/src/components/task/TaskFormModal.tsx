import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Alert } from '@/components/common/Alert'
import { Button } from '@/components/common/Button'
import { FormField } from '@/components/common/FormField'
import { Input } from '@/components/common/Input'
import { Modal } from '@/components/common/Modal'
import { Select } from '@/components/common/Select'
import { Textarea } from '@/components/common/Textarea'
import {
  buildTaskSchema,
  TASK_DESCRIPTION_MAX,
  TASK_TITLE_MAX,
  type OriginalTaskDates,
  type TaskFormValues,
} from '@/pages/tasks/taskSchemas'
import type { AppError } from '@/services/api/apiError'
import {
  TASK_PRIORITIES,
  TASK_PRIORITY_LABELS,
  TASK_TYPE_LABELS,
  TASK_TYPES,
} from '@/types/enums'
import type { CreateTaskRequest, TaskDetails, UpdateTaskRequest } from '@/types/task'
import { cn } from '@/utils/cn'
import { deadlineToIso, startDateToIso, toDateInputValue, todayInputValue } from '@/utils/dates'
import { applyServerFieldErrors, describedBy } from '@/utils/forms'

const FORM_ID = 'task-form'
const SERVER_FIELDS = ['title', 'description', 'type', 'priority', 'startDate', 'deadline'] as const

type SubmitHandler<T> = (body: T, onServerError: (error: AppError) => void) => void

type TaskFormModalProps = {
  open: boolean
  onClose: () => void
  pending: boolean
  /** Error from the last submit; shown as a general alert unless it maps to fields. */
  error: AppError | null
} & (
  | { mode: 'create'; onSubmit: SubmitHandler<CreateTaskRequest>; isMemberRole: boolean }
  | { mode: 'edit'; task: TaskDetails; onSubmit: SubmitHandler<UpdateTaskRequest> }
)

export function TaskFormModal(props: TaskFormModalProps) {
  const { open, onClose, pending, error, mode } = props
  const generalError = error && !error.hasFieldErrors ? error.message : null

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={mode === 'create' ? 'New task' : 'Edit task'}
      description={
        mode === 'create'
          ? props.isMemberRole
            ? 'You will be assigned to this task automatically.'
            : 'As project manager, you can assign members after creating it.'
          : undefined
      }
      preventClose={pending}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID} loading={pending}>
            {mode === 'create' ? 'Create task' : 'Save changes'}
          </Button>
        </>
      }
    >
      <TaskForm {...props} generalError={generalError} />
    </Modal>
  )
}

/** Mounted only while the modal is open, so it starts fresh each time. */
function TaskForm(props: TaskFormModalProps & { generalError: string | null }) {
  const { generalError } = props
  const editingTask = props.mode === 'edit' ? props.task : null

  const original: OriginalTaskDates | undefined = editingTask
    ? { startDate: toDateInputValue(editingTask.startDate), deadline: toDateInputValue(editingTask.deadline) }
    : undefined

  // Built once per open: the original dates are fixed while the form is mounted.
  const [schema] = useState(() => buildTaskSchema(original))

  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors, dirtyFields },
  } = useForm<TaskFormValues>({
    resolver: zodResolver(schema),
    defaultValues: editingTask
      ? {
          title: editingTask.title,
          description: editingTask.description ?? '',
          type: editingTask.type,
          priority: editingTask.priority,
          startDate: original?.startDate ?? '',
          deadline: original?.deadline ?? '',
        }
      : { title: '', description: '', type: 'TASK', priority: 'MEDIUM', startDate: '', deadline: '' },
  })

  const descriptionLength = useWatch({ control, name: 'description' })?.length ?? 0
  const startDate = useWatch({ control, name: 'startDate' })
  const today = todayInputValue()
  const onServerError = (error: AppError) => applyServerFieldErrors(error, setError, SERVER_FIELDS)

  const submit = handleSubmit((values) => {
    if (props.mode === 'create') {
      props.onSubmit(
        {
          title: values.title,
          description: values.description || undefined,
          type: values.type,
          priority: values.priority,
          startDate: values.startDate ? startDateToIso(values.startDate) : undefined,
          deadline: values.deadline ? deadlineToIso(values.deadline) : undefined,
        },
        onServerError,
      )
      return
    }

    // PATCH semantics: send only what changed. An emptied description is
    // sent as "" (which clears it); dates can't be cleared (see schema).
    const body: UpdateTaskRequest = {}
    if (dirtyFields.title) body.title = values.title
    if (dirtyFields.description) body.description = values.description
    if (dirtyFields.type) body.type = values.type
    if (dirtyFields.priority) body.priority = values.priority
    if (dirtyFields.startDate && values.startDate) body.startDate = startDateToIso(values.startDate)
    if (dirtyFields.deadline && values.deadline) body.deadline = deadlineToIso(values.deadline)

    // Nothing changed: no request needed.
    if (Object.keys(body).length === 0) {
      props.onClose()
      return
    }
    props.onSubmit(body, onServerError)
  })

  // Past dates stay selectable only if they are the task's existing value.
  const startMin = original?.startDate && original.startDate < today ? undefined : today
  const deadlineMin = startDate && startDate > today ? startDate : today

  return (
    <form id={FORM_ID} noValidate onSubmit={submit} className="space-y-5">
      {generalError && <Alert variant="error">{generalError}</Alert>}

      <FormField id="task-title" label="Title" error={errors.title?.message}>
        <Input
          id="task-title"
          autoFocus
          autoComplete="off"
          maxLength={TASK_TITLE_MAX + 20}
          placeholder="e.g. Fix the login redirect"
          invalid={!!errors.title}
          aria-describedby={describedBy('task-title', { error: errors.title?.message })}
          {...register('title')}
        />
      </FormField>

      <FormField
        id="task-description"
        label="Description"
        error={errors.description?.message}
        labelAside={
          <span
            className={cn(
              'text-xs',
              descriptionLength > TASK_DESCRIPTION_MAX ? 'text-red-700' : 'text-neutral-500',
            )}
          >
            {descriptionLength}/{TASK_DESCRIPTION_MAX}
          </span>
        }
      >
        <Textarea
          id="task-description"
          rows={5}
          placeholder="Add details, acceptance criteria or links (optional)"
          invalid={!!errors.description}
          aria-describedby={describedBy('task-description', { error: errors.description?.message })}
          {...register('description')}
        />
      </FormField>

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField id="task-type" label="Type" error={errors.type?.message}>
          <Select id="task-type" invalid={!!errors.type} {...register('type')}>
            {TASK_TYPES.map((type) => (
              <option key={type} value={type}>
                {TASK_TYPE_LABELS[type]}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField id="task-priority" label="Priority" error={errors.priority?.message}>
          <Select id="task-priority" invalid={!!errors.priority} {...register('priority')}>
            {TASK_PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {TASK_PRIORITY_LABELS[priority]}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField id="task-start" label="Start date" hint="Optional" error={errors.startDate?.message}>
          <Input
            id="task-start"
            type="date"
            min={startMin}
            invalid={!!errors.startDate}
            aria-describedby={describedBy('task-start', { error: errors.startDate?.message, hint: 'Optional' })}
            {...register('startDate')}
          />
        </FormField>

        <FormField
          id="task-deadline"
          label="Deadline"
          hint="Optional. Due by the end of the chosen day."
          error={errors.deadline?.message}
        >
          <Input
            id="task-deadline"
            type="date"
            min={original?.deadline && original.deadline < today ? undefined : deadlineMin}
            invalid={!!errors.deadline}
            aria-describedby={describedBy('task-deadline', {
              error: errors.deadline?.message,
              hint: 'Optional. Due by the end of the chosen day.',
            })}
            {...register('deadline')}
          />
        </FormField>
      </div>
    </form>
  )
}
