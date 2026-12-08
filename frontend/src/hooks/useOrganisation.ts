import { useMutation, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useAuth } from '@/hooks/useAuth'
import { organisationApi } from '@/services/api/organisationApi'
import { queryKeys } from '@/services/queryKeys'

/** The current user's organisation. Organisation details rarely change, so cache them longer. */
export function useOrganisation() {
  return useQuery({
    queryKey: queryKeys.organisation.details(),
    queryFn: organisationApi.details,
    staleTime: 5 * 60_000,
  })
}

export function useOrganisationMembers() {
  return useQuery({
    queryKey: queryKeys.organisation.members(),
    queryFn: organisationApi.members,
  })
}

/** Leaves the organisation and swaps in the new role-less session (guards then redirect). */
export function useLeaveOrganisation() {
  const { leaveOrganisation } = useAuth()
  return useMutation({
    mutationFn: organisationApi.leave,
    onSuccess: (data) => {
      toast.success('You have left the organisation')
      leaveOrganisation(data)
    },
  })
}
