import type { ApiResponse } from '@/types/api'
import type {
  CreateOrganisationRequest,
  JoinOrganisationRequest,
  LeaveOrganisationResponse,
  OrganisationAuthData,
  OrganisationDetails,
  OrganisationMember,
} from '@/types/organisation'
import axiosInstance, { unwrap } from './axiosInstance'

export const organisationApi = {
  /** Creates an organisation; the caller becomes ORGANISATION_MANAGER. Returns a new token. */
  create(body: CreateOrganisationRequest): Promise<OrganisationAuthData> {
    return unwrap(axiosInstance.post<ApiResponse<OrganisationAuthData>>('/organisation/register', body))
  },

  /** Joins by code; the caller becomes EMPLOYEE. Returns a new token. */
  join(body: JoinOrganisationRequest): Promise<OrganisationAuthData> {
    return unwrap(axiosInstance.post<ApiResponse<OrganisationAuthData>>('/organisation/join', body))
  },

  /** The caller's organisation (name, code, creator, member count). */
  details(): Promise<OrganisationDetails> {
    return unwrap(axiosInstance.get<ApiResponse<OrganisationDetails>>('/organisation'))
  },

  /** Everyone in the caller's organisation. */
  members(): Promise<OrganisationMember[]> {
    return unwrap(axiosInstance.get<ApiResponse<OrganisationMember[]>>('/organisation/members'))
  },

  /** Employees only. Returns a NEW role-less token that must replace the old one. */
  leave(): Promise<LeaveOrganisationResponse> {
    return unwrap(axiosInstance.post<ApiResponse<LeaveOrganisationResponse>>('/organisation/leave'))
  },
}
