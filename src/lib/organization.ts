import {
  ApiError,
  authFetch,
  parseApiError,
  storeAuthSession,
  type AuthTokenResponse,
  type BackendFacility,
  type EnabledModulesConfig,
  type ModuleKey,
} from "./backendApi";
import type { OrgRole } from "./intercomTypes";

export type { ModuleKey } from "./backendApi";

export interface OrganizationModuleState {
  enabled_modules?: EnabledModulesConfig | null;
}

/**
 * Verifie si un module donne est active pour l'organisation active.
 * Retrocompatibilite : retourne true si enabled_modules est absent ou undefined.
 */
export function isModuleEnabled(
  org: OrganizationModuleState | null | undefined,
  key: ModuleKey,
): boolean {
  if (!org || org.enabled_modules === undefined || org.enabled_modules === null) {
    return true;
  }
  if (Array.isArray(org.enabled_modules)) {
    return org.enabled_modules.includes(key);
  }
  if (typeof org.enabled_modules === "object") {
    const value = (org.enabled_modules as Record<string, unknown>)[key];
    return value === undefined ? true : Boolean(value);
  }
  return true;
}

/** Team, invitations and properties of the organization. */

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: OrgRole;
  is_you: boolean;
}

export interface TeamInvitation {
  id: string;
  email: string;
  role: OrgRole;
  invited_by: string;
  expires_at: string;
  expired: boolean;
}

export interface InvitationInfo {
  organization: string;
  email: string;
  role: OrgRole;
  invited_by: string;
  has_account: boolean;
}

export type PropertyInput = Pick<BackendFacility, "name" | "facility_type" | "address" | "city" | "state" | "capacity" | "timezone">;

export const ROLE_HELP: Record<OrgRole, string> = {
  OWNER: "Everything, including the team",
  MANAGER: "Properties, voice rules, files and parkers",
  AUDITOR: "Files, audit findings and parkers",
  VIEWER: "Can look, not change",
};

async function request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await authFetch(
      path,
      { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) },
      undefined,
      body === undefined ? {} : { "Content-Type": "application/json" },
    );
  } catch {
    throw new Error("Can't reach ParkGrid. Check your connection and try again.");
  }
  if (res.ok) return (await res.json()) as T;
  const error = await parseApiError(res, "Please try again.");
  let message = error.detail;
  if (res.status === 401) message = "Your session has expired. Please sign in again.";
  else if (res.status === 422) message = "Some details are not valid. Please check the fields.";
  else if (res.status >= 500) message = "The server had a problem. Please try again.";
  else if (/^Access denied/.test(message)) message = "Your role does not allow this.";
  throw new ApiError(res.status, message, error.code);
}

export const fetchTeam = () => request<{ members: TeamMember[]; invitations: TeamInvitation[] }>("/team");
export const inviteMember = (email: string, role: OrgRole) =>
  request<{ email_sent: boolean }>("/team/invitations", "POST", { email, role });
export const resendInvitation = (id: string) => request<{ email_sent: boolean }>(`/team/invitations/${id}/resend`, "POST");
export const cancelInvitation = (id: string) => request(`/team/invitations/${id}`, "DELETE");
export const changeRole = (id: string, role: OrgRole) => request<TeamMember>(`/team/members/${id}`, "PATCH", { role });
export const removeMember = (id: string) => request(`/team/members/${id}`, "DELETE");

export const lookupInvitation = (token: string) => request<InvitationInfo>("/invitations/lookup", "POST", { token });
export const joinOrganization = (token: string) => request("/invitations/join", "POST", { token });
export async function acceptInvitation(token: string, fullName: string, password: string): Promise<void> {
  storeAuthSession(await request<AuthTokenResponse>("/invitations/accept", "POST", { token, full_name: fullName, password }));
}
/** Calls answered and gates opened today, over every property. */
export const fetchCallsToday = () => request<{ calls: number; opened: number }>("/intercom/today");

export const rememberOrganization = (id: string) => request("/auth/switch-organization", "POST", { organization_id: id });

export const createProperty = (p: PropertyInput) => request<BackendFacility>("/facilities", "POST", p);
export const updateProperty = (id: string, p: PropertyInput) => request<BackendFacility>(`/facilities/${id}`, "PATCH", p);
