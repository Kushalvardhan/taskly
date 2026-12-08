/*
 * UI permission helpers. They only decide what to show; the backend
 * enforces the real rules on every request.
 */
import type { User } from '@/types/auth'
import type { ProjectRole } from '@/types/enums'
import type { ProjectSummary } from '@/types/project'
import type { TaskDetails } from '@/types/task'

export function isOrganisationManager(user: User): boolean {
  return user.organisationRole === 'ORGANISATION_MANAGER'
}

/** Only ORGANISATION_MANAGERs can create projects (POST /project/create). */
export function canCreateProject(user: User): boolean {
  return isOrganisationManager(user)
}

/** Only EMPLOYEEs can join (POST /project/{id}/join), and only once. */
export function canJoinProject(user: User, project: Pick<ProjectSummary, 'joined'>): boolean {
  return user.organisationRole === 'EMPLOYEE' && !project.joined
}

/** Only ORGANISATION_MANAGERs can change project roles (PATCH .../members/{id}/role). */
export function canManageMemberRoles(user: User): boolean {
  return isOrganisationManager(user)
}

/* ---------- Tasks (project role comes from the members list) ---------- */

/** Any project member can create tasks. */
export function canCreateTask(myRole: ProjectRole | null): boolean {
  return myRole !== null
}

/** Project managers assign members and remove anyone's assignment. */
export function canManageAssignees(myRole: ProjectRole | null): boolean {
  return myRole === 'PROJECT_MANAGER'
}

/** Project managers can edit any task; members only the tasks they created. */
export function canEditTask(user: User, myRole: ProjectRole | null, task: Pick<TaskDetails, 'createdBy'>): boolean {
  if (myRole === null) return false
  return myRole === 'PROJECT_MANAGER' || task.createdBy.userId === user.id
}

/* ---------- Leaving ---------- */

/** The organisation manager can't leave (the organisation can't be handed over). */
export function canLeaveOrganisation(user: User): boolean {
  return user.organisationRole === 'EMPLOYEE'
}

export type LeaveProjectCheck = { allowed: true } | { allowed: false; reason: string }

/**
 * Members can leave, except the organisation manager (who couldn't rejoin)
 * and the only project manager of the project.
 */
export function checkLeaveProject(
  user: User,
  myRole: ProjectRole | null,
  members: readonly { role: ProjectRole }[],
): LeaveProjectCheck {
  if (myRole === null) return { allowed: false, reason: 'You are not a member of this project.' }
  if (isOrganisationManager(user)) {
    return { allowed: false, reason: "The organisation manager can't leave projects." }
  }
  const managerCount = members.filter((m) => m.role === 'PROJECT_MANAGER').length
  if (myRole === 'PROJECT_MANAGER' && managerCount <= 1) {
    return {
      allowed: false,
      reason: "You're the only project manager. Ask the organisation manager to promote someone else first.",
    }
  }
  return { allowed: true }
}
