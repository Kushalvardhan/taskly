import { Check, Copy, LogOut, Search, SearchX } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Alert } from '@/components/common/Alert'
import { Avatar } from '@/components/common/Avatar'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { EmptyState } from '@/components/common/EmptyState'
import { Input } from '@/components/common/Input'
import { PageHeader } from '@/components/common/PageHeader'
import { SectionCard } from '@/components/common/SectionCard'
import { Skeleton } from '@/components/common/Skeleton'
import { useCurrentUser } from '@/hooks/useAuth'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useLeaveOrganisation, useOrganisation, useOrganisationMembers } from '@/hooks/useOrganisation'
import { ORGANISATION_ROLE_LABELS } from '@/types/enums'
import type { OrganisationDetails, OrganisationMember } from '@/types/organisation'
import { formatDate, pluralize } from '@/utils/format'
import { canLeaveOrganisation } from '@/utils/permissions'

export default function OrganisationPage() {
  const user = useCurrentUser()
  const organisationQuery = useOrganisation()
  useDocumentTitle(organisationQuery.data?.name ?? 'Organisation')

  if (organisationQuery.isPending) return <OrganisationSkeleton />
  if (organisationQuery.isError) {
    return (
      <Alert variant="error" title="Couldn't load your organisation">
        <p>{organisationQuery.error.message}</p>
        <Button variant="secondary" size="sm" className="mt-3" onClick={() => void organisationQuery.refetch()}>
          Try again
        </Button>
      </Alert>
    )
  }

  const organisation = organisationQuery.data

  return (
    <div className="space-y-6">
      <PageHeader
        title={organisation.name}
        description={[
          `Created by ${organisation.createdById === user.id ? 'you' : organisation.createdByName}`,
          pluralize(organisation.memberCount, 'member'),
          `Since ${formatDate(organisation.createdAt)}`,
        ].join(' · ')}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <MembersCard currentUserId={user.id} />
        </div>
        <aside className="space-y-6">
          <JoinCodeCard organisation={organisation} />
          <YourRoleCard organisationName={organisation.name} />
        </aside>
      </div>
    </div>
  )
}

function JoinCodeCard({ organisation }: { organisation: OrganisationDetails }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(organisation.code)
      setCopied(true)
      toast.success('Join code copied')
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error("Couldn't copy the code. Select it and copy it manually.")
    }
  }

  return (
    <SectionCard title="Join code">
      <div className="flex items-center justify-between gap-3 rounded-md bg-neutral-50 px-3 py-2.5 ring-1 ring-neutral-200 ring-inset">
        <code className="truncate font-mono text-base font-semibold tracking-wide text-neutral-900 select-all">
          {organisation.code}
        </code>
        <Button variant="secondary" size="sm" onClick={() => void copy()} aria-label="Copy join code">
          {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>
      <p className="mt-3 text-sm text-neutral-600">
        Share this code with colleagues. They join as employees. Codes are case-sensitive.
      </p>
    </SectionCard>
  )
}

function YourRoleCard({ organisationName }: { organisationName: string }) {
  const user = useCurrentUser()
  const leave = useLeaveOrganisation()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const role = user.organisationRole
  const canLeave = canLeaveOrganisation(user)

  return (
    <SectionCard title="Your role">
      {role && (
        <Badge tone={role === 'ORGANISATION_MANAGER' ? 'solid' : 'outline'}>{ORGANISATION_ROLE_LABELS[role]}</Badge>
      )}
      <p className="mt-3 text-sm text-neutral-600">
        {role === 'ORGANISATION_MANAGER'
          ? 'You create projects and manage project roles. The organisation manager cannot leave the organisation.'
          : 'You can join projects, create tasks and work on them.'}
      </p>

      {canLeave && (
        <div className="mt-4 border-t border-neutral-100 pt-4">
          <Button
            variant="secondary"
            className="w-full text-red-700 ring-red-200 hover:bg-red-50"
            onClick={() => {
              leave.reset()
              setConfirmOpen(true)
            }}
          >
            <LogOut className="size-4" aria-hidden />
            Leave organisation
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title={`Leave ${organisationName}?`}
        tone="danger"
        confirmLabel="Leave organisation"
        pending={leave.isPending}
        onCancel={() => setConfirmOpen(false)}
        // On success the session changes and the guards redirect to onboarding.
        onConfirm={() => leave.mutate()}
      >
        <div className="space-y-3">
          {leave.error && <Alert variant="error">{leave.error.message}</Alert>}
          <ul className="list-disc space-y-1 pl-5">
            <li>You will leave every project in this organisation.</li>
            <li>You will be removed from all tasks you are assigned to.</li>
            <li>Tasks you created stay, still showing you as their creator.</li>
          </ul>
          <p>You can join again later with the organisation's code.</p>
        </div>
      </ConfirmDialog>
    </SectionCard>
  )
}

function MembersCard({ currentUserId }: { currentUserId: number }) {
  const membersQuery = useOrganisationMembers()
  const [search, setSearch] = useState('')

  const members = useMemo(() => membersQuery.data ?? [], [membersQuery.data])
  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    return term
      ? members.filter((m) => m.name.toLowerCase().includes(term) || m.email.toLowerCase().includes(term))
      : members
  }, [members, search])

  return (
    <SectionCard
      title={membersQuery.isSuccess ? `Members (${members.length})` : 'Members'}
      aside={
        members.length > 5 ? (
          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-400"
              aria-hidden
            />
            <Input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name or email"
              aria-label="Search members"
              className="pl-9"
            />
          </div>
        ) : undefined
      }
    >
      {membersQuery.isPending ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading members">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : membersQuery.isError ? (
        <Alert variant="error">{membersQuery.error.message}</Alert>
      ) : visible.length === 0 ? (
        <EmptyState icon={SearchX} title="No matching members" className="border-0 py-6" />
      ) : (
        <ul className="-my-2 divide-y divide-neutral-100">
          {visible.map((member) => (
            <MemberRow key={member.userId} member={member} isCurrentUser={member.userId === currentUserId} />
          ))}
        </ul>
      )}
    </SectionCard>
  )
}

function MemberRow({ member, isCurrentUser }: { member: OrganisationMember; isCurrentUser: boolean }) {
  return (
    <li className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-3">
        <Avatar name={member.name} size="sm" />
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-medium text-neutral-900">
            <span className="truncate">{member.name}</span>
            {isCurrentUser && <Badge tone="muted">You</Badge>}
          </p>
          <p className="truncate text-xs text-neutral-500">{member.email}</p>
        </div>
      </div>
      <div className="pl-10 sm:pl-0">
        <Badge tone={member.organisationRole === 'ORGANISATION_MANAGER' ? 'solid' : 'outline'}>
          {ORGANISATION_ROLE_LABELS[member.organisationRole]}
        </Badge>
      </div>
    </li>
  )
}

function OrganisationSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading organisation">
      <div className="space-y-2 border-b border-neutral-200 pb-5">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-64 lg:col-span-2" />
        <Skeleton className="h-64" />
      </div>
    </div>
  )
}
