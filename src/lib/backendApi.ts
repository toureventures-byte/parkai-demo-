/**
 * Client API TypeScript pour la connexion au backend Django Ninja de ParkGrid.
 * Gere l'isolation multi-tenant fail-closed et l'authentification B2B SaaS 2026.
 */
import type {
  IntercomCallDetail,
  IntercomCallsPage,
  IntercomCallsQuery,
  IntercomLane,
  IntercomLaneCreate,
  IntercomLaneUpdate,
  IntercomPolicy,
  IntercomPolicyUpdate,
} from "./intercomTypes";
import type {
  DemoAgentConfig,
  DemoCall,
  DemoCallDetail,
  DemoInfo,
  DemoResultRow,
  DemoScoreInput,
} from "./voiceDemoTypes";

export class ApiError extends Error {
  status: number;
  detail: string;
  code?: string;

  constructor(status: number, detail: string, code?: string) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
    this.code = code;
  }
}

/** Extrait un message d'erreur structure sans exposer de trace technique brute. */
async function parseApiError(res: Response, fallbackMessage: string): Promise<ApiError> {
  const payload = await res.json().catch(() => null);
  let detail = fallbackMessage;
  let code: string | undefined;

  if (payload && typeof payload === "object") {
    const obj = payload as Record<string, unknown>;
    if (typeof obj.detail === "string" && obj.detail.trim()) {
      detail = obj.detail.trim();
    } else if (Array.isArray(obj.detail) && obj.detail.length > 0) {
      const first = obj.detail[0] as Record<string, unknown> | undefined;
      const loc = Array.isArray(first?.loc) ? first.loc.map(String).join(".") : "";
      const msg = typeof first?.msg === "string" ? first.msg : "";
      const combined = [loc, msg].filter(Boolean).join(": ");
      if (combined) {
        detail = combined;
      }
    } else if (typeof obj.message === "string" && obj.message.trim()) {
      detail = obj.message.trim();
    }
    if (typeof obj.code === "string") {
      code = obj.code;
    }
  }

  return new ApiError(res.status, detail, code);
}

/** Traduit toute erreur API ou reseau en message clair en anglais US sans jargon technique (TR-134). */
export function formatHumanApiError(
  error: unknown,
  fallback = "Something went wrong. Please try again.",
): string {
  if (error instanceof ApiError) {
    if (error.status === 401) {
      return "Your session has expired. Please sign in again.";
    }
    if (error.status === 403) {
      return "You do not have permission to view or update these settings.";
    }
    if (error.status === 404) {
      return "The requested property or record could not be found.";
    }
    if (error.status === 409) {
      if (/lane_code|code/i.test(error.detail)) {
        return "This lane code is already used on this property.";
      }
      if (/sip|did|routing/i.test(error.detail)) {
        return "This SIP phone number and extension are already assigned to an active lane.";
      }
      return "This update conflicts with an existing record.";
    }
    if (error.status === 422 || error.status === 400) {
      if (/transfer_phone_number|transfer/i.test(error.detail)) {
        return "Enter a valid E.164 transfer phone number (for example, +13055550100).";
      }
      if (/sip_did/i.test(error.detail)) {
        return "Enter a valid E.164 SIP phone number (for example, +13055550190).";
      }
      if (/parcs_timeout_ms|timeout/i.test(error.detail)) {
        return "Gate hardware timeout must be between 1,000 and 5,000 ms.";
      }
      if (/daily_auto_open_cap|cap/i.test(error.detail)) {
        return "Daily auto-open cap must be 0 or higher.";
      }
      if (/secret|password|token|api_key/i.test(error.detail)) {
        return "Partner credentials cannot be stored in lane settings.";
      }
      return "Please check the form fields and try again.";
    }
    if (error.status === 429) {
      return "Too many requests right now. Wait a moment and try again.";
    }
    if (error.status >= 500) {
      return "The server could not complete this request right now. Please try again.";
    }
  }

  if (error instanceof TypeError && /fetch|network|failed/i.test(error.message)) {
    return "Unable to reach the server. Check your connection and try again.";
  }

  if (error instanceof Error && error.message) {
    if (/failed to fetch|networkerror|load failed/i.test(error.message)) {
      return "Unable to reach the server. Check your connection and try again.";
    }
    return fallback;
  }

  return fallback;
}

export const DEMO_ORG_ID = "a0000000-0000-0000-0000-000000000001";
const API_BASE =
  import.meta.env.VITE_BACKEND_URL ||
  (import.meta.env.VITE_API_BASE_URL ? `${import.meta.env.VITE_API_BASE_URL}/api/v1` : "/api/v1");

const ACCESS_TOKEN_KEY = "parkgrid_access_token";
const REFRESH_TOKEN_KEY = "parkgrid_refresh_token";
const ACTIVE_ORG_KEY = "parkgrid_active_org_id";
const USER_KEY = "parkgrid_auth_user";

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
}

export interface AuthOrganization {
  id: string;
  name: string;
  slug: string;
  role: string;
}

export interface AuthTokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  user?: AuthUser;
  organization?: AuthOrganization;
}

export interface AuthMessageResponse {
  message: string;
  code?: string | null;
  reset_token?: string | null;
}

export interface UserMembership {
  organization_id: string;
  organization_name: string;
  organization_slug: string;
  role: string;
}

export interface UserMeResponse {
  id: string;
  email: string;
  full_name: string;
  is_active: boolean;
  active_organization?: {
    id: string;
    name: string;
    slug: string;
    role: string;
  } | null;
  memberships: UserMembership[];
}

export interface BackendFacility {
  id: string;
  name: string;
  code: string;
  facility_type: "VALET" | "SELF_PARK" | "MIXED";
  address: string;
  city: string;
  state: string;
  capacity: number;
  timezone: string;
  is_active: boolean;
}

export interface BackendKpis {
  facility_code: string;
  facility_name: string;
  total_revenue: number;
  total_transactions: number;
  average_ticket: number;
  total_comps: number;
  total_voids: number;
  active_monthly_parkers: number;
  total_overdue_45d: number;
  estimated_leakage_at_stake: number;
  open_findings_count: number;
}

export interface BackendAuditFinding {
  id: string;
  rule_code: string;
  severity: "INFO" | "WARNING" | "CRITICAL";
  title: string;
  detail: string;
  estimated_amount: number;
  is_resolved: boolean;
  metadata: Record<string, unknown>;
}

export interface BackendUploadResponse {
  job_id: string;
  status: string;
  filename: string;
  message: string;
}

export interface BackendChatResponse {
  answer: string;
  facility_code: string;
}

export interface SummaryResponse {
  summary: string;
  facility_code: string;
}

export function getStoredAccessToken(): string | null {
  try {
    return localStorage.getItem(ACCESS_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredRefreshToken(): string | null {
  try {
    return localStorage.getItem(REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredOrgId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_ORG_KEY);
  } catch {
    return null;
  }
}

/** Met a jour l'identifiant d'organisation actif en stockage local. */
export function setStoredOrgId(orgId: string): void {
  try {
    localStorage.setItem(ACTIVE_ORG_KEY, orgId);
  } catch {
    // Stockage local indisponible
  }
}

export function getStoredUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function storeAuthSession(tokens: AuthTokenResponse): void {
  try {
    localStorage.setItem(ACCESS_TOKEN_KEY, tokens.access_token);
    localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refresh_token);
    if (tokens.organization?.id) {
      localStorage.setItem(ACTIVE_ORG_KEY, tokens.organization.id);
    }
    if (tokens.user) {
      localStorage.setItem(USER_KEY, JSON.stringify(tokens.user));
    }
    sessionStorage.setItem("parkgrid-demo-authenticated", "true");
  } catch {
    // Local storage unavailable
  }
}

export function clearAuthSession(): void {
  try {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(ACTIVE_ORG_KEY);
    localStorage.removeItem(USER_KEY);
    sessionStorage.removeItem("parkgrid-demo-authenticated");
  } catch {
    // Ignore
  }
}

function getHeaders(orgId?: string, extraHeaders: HeadersInit = {}): HeadersInit {
  const token = getStoredAccessToken();
  const effectiveOrgId = orgId || getStoredOrgId() || DEMO_ORG_ID;
  const headers: Record<string, string> = {
    "X-Organization-ID": effectiveOrgId,
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return {
    ...headers,
    ...extraHeaders,
  };
}

/** Sent when the server refuses to renew the session (password changed, signed out elsewhere, expired). */
export const SESSION_ENDED_EVENT = "parkgrid:session-ended";

let refreshInFlight: Promise<void> | null = null;

async function refreshSessionOnce(): Promise<void> {
  if (!refreshInFlight) {
    const used = getStoredRefreshToken();
    refreshInFlight = refreshToken()
      .then(() => undefined)
      .catch((err) => {
        const current = getStoredRefreshToken();
        if (!current || current === used) throw err;
      })
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

export async function authFetch(
  path: string,
  init: Omit<RequestInit, "headers"> = {},
  orgId?: string,
  extraHeaders: HeadersInit = {},
): Promise<Response> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: getHeaders(orgId, extraHeaders),
  });
  if (res.status !== 401 || !getStoredRefreshToken()) {
    return res;
  }
  try {
    await refreshSessionOnce();
  } catch {
    if (!getStoredRefreshToken()) return res;
    // The session may still be valid, the server just could not renew it: report an outage, not a sign-out.
    return new Response(JSON.stringify({ detail: "Service temporarily unavailable." }), {
      status: 503,
      headers: { "Content-Type": "application/json" },
    });
  }
  return fetch(`${API_BASE}${path}`, {
    ...init,
    headers: getHeaders(orgId, extraHeaders),
  });
}

export async function login(email: string, password: string): Promise<AuthTokenResponse> {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim(), password }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Login failed (${res.status})`);
  }
  const data: AuthTokenResponse = await res.json();
  storeAuthSession(data);
  return data;
}

export async function register(input: {
  email: string;
  full_name: string;
  org_name: string;
  password: string;
}): Promise<AuthTokenResponse> {
  const res = await fetch(`${API_BASE}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: input.email.trim(),
      full_name: input.full_name.trim(),
      org_name: input.org_name.trim(),
      password: input.password,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Registration failed (${res.status})`);
  }
  const data: AuthTokenResponse = await res.json();
  storeAuthSession(data);
  return data;
}

export async function googleAuth(credential: string): Promise<AuthTokenResponse> {
  const res = await fetch(`${API_BASE}/auth/google`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ credential }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Google authentication failed (${res.status})`);
  }
  const data: AuthTokenResponse = await res.json();
  storeAuthSession(data);
  return data;
}

export async function magicLinkSend(email: string): Promise<AuthMessageResponse> {
  const res = await fetch(`${API_BASE}/auth/magic-link/send`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim() }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Failed to send magic link (${res.status})`);
  }
  return await res.json();
}

export async function magicLinkVerify(email: string, code: string): Promise<AuthTokenResponse> {
  const res = await fetch(`${API_BASE}/auth/magic-link/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim(), code: code.trim() }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Verification code failed (${res.status})`);
  }
  const data: AuthTokenResponse = await res.json();
  storeAuthSession(data);
  return data;
}

export async function forgotPassword(email: string): Promise<AuthMessageResponse> {
  const res = await fetch(`${API_BASE}/auth/forgot-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim() }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Request failed (${res.status})`);
  }
  return await res.json();
}

export async function resetPassword(token: string, new_password: string): Promise<AuthMessageResponse> {
  const res = await fetch(`${API_BASE}/auth/reset-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: token.trim(), new_password }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Reset failed (${res.status})`);
  }
  return await res.json();
}

export async function getMe(): Promise<UserMeResponse> {
  const res = await authFetch("/auth/me");
  if (!res.ok) {
    throw await parseApiError(res, "Unable to load your account profile.");
  }
  return await res.json();
}

export async function refreshToken(refreshTokenValue?: string): Promise<AuthTokenResponse> {
  const token = refreshTokenValue || getStoredRefreshToken();
  if (!token) throw new Error("No refresh token available");
  const res = await fetch(`${API_BASE}/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: token }),
  });
  if (!res.ok) {
    // Only a refusal ends the session: a server restarting (5xx) or busy (429) must not sign people out.
    // If the stored token changed meanwhile, another tab has already renewed the session.
    if ((res.status === 400 || res.status === 401) && getStoredRefreshToken() === token) {
      clearAuthSession();
      window.dispatchEvent(new Event(SESSION_ENDED_EVENT));
    }
    throw new Error("Session expired. Please log in again.");
  }
  const data: AuthTokenResponse = await res.json();
  storeAuthSession(data);
  return data;
}

export async function logoutBackend(): Promise<void> {
  const token = getStoredAccessToken();
  const refresh = getStoredRefreshToken();
  if (token || refresh) {
    try {
      await fetch(`${API_BASE}/auth/logout`, {
        method: "POST",
        headers: getHeaders(undefined, { "Content-Type": "application/json" }),
        body: JSON.stringify({ refresh_token: refresh }),
      });
    } catch {
      // Best-effort backend logout
    }
  }
  clearAuthSession();
}

export async function checkBackendHealth(): Promise<{ status: string; version: string } | null> {
  try {
    const res = await fetch(`${API_BASE}/health`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchFacilities(orgId?: string): Promise<BackendFacility[]> {
  const res = await authFetch("/facilities", {}, orgId);
  if (!res.ok) {
    throw await parseApiError(res, "Unable to load properties.");
  }
  return await res.json();
}

export async function uploadFileToBackend(
  facilityId: string,
  file: File,
  orgId?: string,
): Promise<BackendUploadResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const res = await authFetch(
    `/facilities/${facilityId}/upload`,
    { method: "POST", body: formData },
    orgId,
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Upload failed with status ${res.status}`);
  }
  return await res.json();
}

export async function fetchFacilityKpis(facilityId: string, orgId?: string): Promise<BackendKpis> {
  const res = await authFetch(`/facilities/${facilityId}/kpis`, {}, orgId);
  if (!res.ok) throw new Error(`Failed to fetch KPIs: ${res.statusText}`);
  return await res.json();
}

/**
 * The server facility that holds this property's data, or null. Files uploaded on the Upload page
 * stay in the browser, so the server may know the facility without any figures: its AI would then
 * answer "$0 revenue, nothing to report" next to a dashboard that says the opposite.
 */
export async function findFacilityWithData(property: string, orgId?: string): Promise<BackendFacility | null> {
  const name = property.trim().toLowerCase();
  const facility = (await fetchFacilities(orgId)).find(
    (f) => f.name.toLowerCase() === name || f.code.toLowerCase() === name,
  );
  if (!facility) return null;
  const kpis = await fetchFacilityKpis(facility.id, orgId);
  return kpis.total_transactions > 0 ? facility : null;
}

export async function fetchFacilityAudits(
  facilityId: string,
  orgId?: string,
): Promise<BackendAuditFinding[]> {
  const res = await authFetch(`/facilities/${facilityId}/audits`, {}, orgId);
  if (!res.ok) throw new Error(`Failed to fetch audits: ${res.statusText}`);
  return await res.json();
}

export async function resolveAuditFinding(findingId: string, orgId?: string): Promise<void> {
  const res = await authFetch(
    `/audits/${findingId}/resolve`,
    {
      method: "PATCH",
      body: JSON.stringify({ is_resolved: true }),
    },
    orgId,
    { "Content-Type": "application/json" },
  );
  if (!res.ok) throw new Error(`Failed to resolve finding: ${res.statusText}`);
}

export async function chatWithBackend(
  facilityId: string,
  question: string,
  history: Array<{ role: string; content: string }> = [],
  orgId?: string,
): Promise<BackendChatResponse> {
  const res = await authFetch(
    `/facilities/${facilityId}/chat`,
    {
      method: "POST",
      body: JSON.stringify({ question, history }),
    },
    orgId,
    { "Content-Type": "application/json" },
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Chat request failed: ${res.status}`);
  }
  return await res.json();
}

export async function fetchFacilitySummary(
  facilityId: string,
  orgId?: string,
): Promise<SummaryResponse> {
  const res = await authFetch(
    `/facilities/${facilityId}/summary`,
    { method: "POST" },
    orgId,
    { "Content-Type": "application/json" },
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Summary request failed: ${res.status}`);
  }
  return await res.json();
}

/** Recupere la politique Voice AI Intercom d'une propriete. */
export async function fetchIntercomPolicy(
  facilityId: string,
  orgId?: string,
): Promise<IntercomPolicy> {
  const res = await authFetch(`/facilities/${encodeURIComponent(facilityId)}/intercom/policy`, {}, orgId);
  if (!res.ok) {
    throw await parseApiError(res, "Unable to load intercom policy.");
  }
  return await res.json();
}

/** Met a jour la politique Voice AI Intercom d'une propriete (Owner/Manager). */
export async function updateIntercomPolicy(
  facilityId: string,
  payload: IntercomPolicyUpdate,
  orgId?: string,
): Promise<IntercomPolicy> {
  const res = await authFetch(
    `/facilities/${encodeURIComponent(facilityId)}/intercom/policy`,
    {
      method: "PUT",
      body: JSON.stringify(payload),
    },
    orgId,
    { "Content-Type": "application/json" },
  );
  if (!res.ok) {
    throw await parseApiError(res, "Unable to save intercom policy.");
  }
  return await res.json();
}

/** Liste les voies Intercom configurees pour une propriete. */
export async function fetchIntercomLanes(
  facilityId: string,
  orgId?: string,
): Promise<IntercomLane[]> {
  const res = await authFetch(`/facilities/${encodeURIComponent(facilityId)}/intercom/lanes`, {}, orgId);
  if (!res.ok) {
    throw await parseApiError(res, "Unable to load intercom lanes.");
  }
  return await res.json();
}

/** Cree une nouvelle voie Intercom et son routage SIP/PARCS. */
export async function createIntercomLane(
  facilityId: string,
  payload: IntercomLaneCreate,
  orgId?: string,
): Promise<IntercomLane> {
  const res = await authFetch(
    `/facilities/${encodeURIComponent(facilityId)}/intercom/lanes`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    orgId,
    { "Content-Type": "application/json" },
  );
  if (!res.ok) {
    throw await parseApiError(res, "Unable to create intercom lane.");
  }
  return await res.json();
}

/** Modifie une voie Intercom existante (activation, routage SIP ou controleur PARCS). */
export async function updateIntercomLane(
  facilityId: string,
  laneId: string,
  payload: IntercomLaneUpdate,
  orgId?: string,
): Promise<IntercomLane> {
  const res = await authFetch(
    `/facilities/${encodeURIComponent(facilityId)}/intercom/lanes/${encodeURIComponent(laneId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
    orgId,
    { "Content-Type": "application/json" },
  );
  if (!res.ok) {
    throw await parseApiError(res, "Unable to update intercom lane.");
  }
  return await res.json();
}

/** Recupere le journal pagine des appels Voice AI avec filtres et statistiques du jour. */
export async function fetchIntercomCalls(
  facilityId: string,
  query: IntercomCallsQuery = {},
  orgId?: string,
): Promise<IntercomCallsPage> {
  const params = new URLSearchParams();
  if (query.range) params.set("range", query.range);
  if (query.lane_id) params.set("lane_id", query.lane_id);
  if (query.motif) params.set("motif", query.motif);
  if (query.decision) params.set("decision", query.decision);
  if (query.q && query.q.trim()) params.set("q", query.q.trim());
  if (query.page && query.page > 0) params.set("page", String(query.page));
  if (query.page_size && query.page_size > 0) {
    params.set("page_size", String(Math.min(25, query.page_size)));
  }
  const qs = params.toString();
  const path = `/facilities/${encodeURIComponent(facilityId)}/intercom/calls${qs ? `?${qs}` : ""}`;
  const res = await authFetch(path, {}, orgId);
  if (!res.ok) {
    throw await parseApiError(res, "Unable to load call history.");
  }
  return await res.json();
}

/** Recupere le detail complet d'un appel (transcription et disponibilite audio). */
export async function fetchIntercomCallDetail(
  facilityId: string,
  callId: string,
  orgId?: string,
): Promise<IntercomCallDetail> {
  const res = await authFetch(
    `/facilities/${encodeURIComponent(facilityId)}/intercom/calls/${encodeURIComponent(callId)}`,
    {},
    orgId,
  );
  if (!res.ok) {
    throw await parseApiError(res, "Unable to load call details.");
  }
  return await res.json();
}

/** Telecharge le flux audio authentifie en Blob URL local (jamais de token en query string). */
export async function fetchIntercomCallAudioBlobUrl(
  facilityId: string,
  callId: string,
  orgId?: string,
): Promise<string> {
  const res = await authFetch(
    `/facilities/${encodeURIComponent(facilityId)}/intercom/calls/${encodeURIComponent(callId)}/audio`,
    {},
    orgId,
  );
  if (!res.ok) {
    throw await parseApiError(res, "Unable to load audio recording.");
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

/** Voice AI phone demo: line number, agent and scenarios. */
export async function fetchVoiceDemoInfo(orgId?: string): Promise<DemoInfo> {
  const res = await authFetch("/voice-demo/info", {}, orgId);
  if (!res.ok) {
    throw await parseApiError(res, "Unable to load the Voice AI demo.");
  }
  return await res.json();
}

/** Voice AI phone demo: latest calls, newest first. */
export async function fetchVoiceDemoCalls(orgId?: string, limit = 30): Promise<DemoCall[]> {
  const res = await authFetch(`/voice-demo/calls?limit=${Math.min(100, Math.max(1, limit))}`, {}, orgId);
  if (!res.ok) {
    throw await parseApiError(res, "Unable to load demo calls.");
  }
  return await res.json();
}

/** Voice AI phone demo: one call with its transcript. */
export async function fetchVoiceDemoCall(callId: number, orgId?: string): Promise<DemoCallDetail> {
  const res = await authFetch(`/voice-demo/calls/${encodeURIComponent(String(callId))}`, {}, orgId);
  if (!res.ok) {
    throw await parseApiError(res, "Unable to load the call.");
  }
  return await res.json();
}

/** Voice AI phone demo: prompt, first message and tool JSON for the ElevenLabs agent. */
export async function fetchVoiceDemoAgentConfig(orgId?: string): Promise<DemoAgentConfig> {
  const res = await authFetch("/voice-demo/agent-config", {}, orgId);
  if (!res.ok) {
    throw await parseApiError(res, "Unable to load the agent configuration.");
  }
  return await res.json();
}

/** Voice AI phone demo: results of the 30-scenario test suite (latest score per scenario). */
export async function fetchVoiceDemoResults(orgId?: string): Promise<DemoResultRow[]> {
  const res = await authFetch("/voice-demo/results", {}, orgId);
  if (!res.ok) {
    throw await parseApiError(res, "Unable to load test results.");
  }
  return await res.json();
}

/** Voice AI phone demo: score a call against one of the test scenarios. */
export async function scoreVoiceDemoCall(
  callId: number,
  payload: DemoScoreInput,
  orgId?: string,
): Promise<DemoCall> {
  const res = await authFetch(
    `/voice-demo/calls/${encodeURIComponent(String(callId))}/score`,
    { method: "PATCH", body: JSON.stringify(payload) },
    orgId,
    { "Content-Type": "application/json" },
  );
  if (!res.ok) {
    throw await parseApiError(res, "Unable to save the score.");
  }
  return await res.json();
}

/* =========================================================================
 * Monthly Parkers (PostgreSQL multi-tenant)
 * ========================================================================= */

/** Abonne mensuel persiste en base PostgreSQL. */
export interface ParkerRow {
  id: string;
  property: string;
  parker_code: string | null;
  name: string;
  company: string | null;
  email: string | null;
  vehicle: string | null;
  plate: string | null;
  space_type: string | null;
  rate: number | null;
  start_date: string | null;
  end_date: string | null;
  card: string | null;
  card_status: string | null;
  status: string;
}

/** Facture d'un abonne mensuel persistee en base PostgreSQL. */
export interface InvoiceRow {
  id: string;
  parker_id: string;
  period: string | null;
  amount_due: number;
  due_date: string;
  paid_date: string | null;
  amount_paid: number;
  method: string | null;
}

/** Charge utile de creation d'un abonne mensuel. */
export type NewParker = Omit<ParkerRow, "id">;

/** Charge utile de facture rattachee a un abonne par cle temporaire lors d'un import. */
export type MonthlyInvoiceWithKey = Omit<InvoiceRow, "id" | "parker_id"> & {
  parkerKey: string;
};

/** Reponse complete du store Monthly Parkers pour l'organisation active. */
export interface MonthlyStoreResponse {
  parkers: ParkerRow[];
  invoices: InvoiceRow[];
}

/** Charge utile de remplacement atomique des abonnes et factures d'une propriete. */
export interface MonthlyReplacePayload {
  property: string;
  parkers: NewParker[];
  invoices: MonthlyInvoiceWithKey[];
}

/** Reponse du remplacement atomique d'une propriete Monthly Parkers. */
export interface MonthlyReplaceResponse {
  parkers_count: number;
  invoices_count: number;
}

/** Reponse de suppression d'un abonne mensuel. */
export interface MonthlyDeleteResponse {
  deleted: boolean;
}

/** Reponse du marquage comme payees des factures ouvertes d'un abonne. */
export interface MonthlyMarkPaidResponse {
  updated_count: number;
}

/** Normalise un enregistrement abonne recu du backend (conversion numerique sure du tarif). */
function normalizeParkerRow(row: ParkerRow): ParkerRow {
  return {
    ...row,
    rate: row.rate === null || row.rate === undefined ? null : Number(row.rate),
  };
}

/** Execute une requete authentifiee JSON et traduit toute erreur via formatHumanApiError. */
async function requestMonthlyJson<T>(
  path: string,
  init: Omit<RequestInit, "headers">,
  fallback: string,
  orgId?: string,
  extraHeaders: HeadersInit = {},
): Promise<T> {
  try {
    const res = await authFetch(path, init, orgId, extraHeaders);
    if (!res.ok) {
      const apiErr = await parseApiError(res, fallback);
      throw new ApiError(apiErr.status, formatHumanApiError(apiErr, fallback), apiErr.code);
    }
    return (await res.json()) as T;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new Error(formatHumanApiError(error, fallback));
  }
}

/** Charge tous les abonnes mensuels et leurs factures pour l'organisation active. */
export async function fetchMonthlyStore(orgId?: string): Promise<MonthlyStoreResponse> {
  const data = await requestMonthlyJson<MonthlyStoreResponse>(
    "/monthly/store",
    {},
    "Unable to load monthly parkers.",
    orgId,
  );
  return {
    parkers: (data.parkers ?? []).map(normalizeParkerRow),
    invoices: (data.invoices ?? []).map((inv) => ({
      ...inv,
      amount_due: Number(inv.amount_due),
      amount_paid: Number(inv.amount_paid),
    })),
  };
}

/** Remplace atomiquement les abonnes et factures d'une propriete dans PostgreSQL. */
export async function replaceMonthlyProperty(
  payload: MonthlyReplacePayload,
  orgId?: string,
): Promise<MonthlyReplaceResponse> {
  return await requestMonthlyJson<MonthlyReplaceResponse>(
    "/monthly/properties/replace",
    {
      method: "PUT",
      body: JSON.stringify(payload),
    },
    "Unable to save imported monthly parkers.",
    orgId,
    { "Content-Type": "application/json" },
  );
}

/** Cree un nouvel abonne mensuel dans PostgreSQL pour l'organisation active. */
export async function createMonthlyParker(
  payload: NewParker,
  orgId?: string,
): Promise<ParkerRow> {
  const created = await requestMonthlyJson<ParkerRow>(
    "/monthly/parkers",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    "Unable to add the monthly parker.",
    orgId,
    { "Content-Type": "application/json" },
  );
  return normalizeParkerRow(created);
}

/** Supprime un abonne mensuel et ses factures associees dans PostgreSQL. */
export async function deleteMonthlyParker(
  parkerId: string,
  orgId?: string,
): Promise<MonthlyDeleteResponse> {
  return await requestMonthlyJson<MonthlyDeleteResponse>(
    `/monthly/parkers/${encodeURIComponent(parkerId)}`,
    { method: "DELETE" },
    "Unable to remove the monthly parker.",
    orgId,
  );
}

/** Marque comme payees les factures ouvertes d'un abonne mensuel a la date donnee. */
export async function markMonthlyParkerPaid(
  parkerId: string,
  paidDate: string,
  orgId?: string,
): Promise<MonthlyMarkPaidResponse> {
  return await requestMonthlyJson<MonthlyMarkPaidResponse>(
    `/monthly/parkers/${encodeURIComponent(parkerId)}/mark-paid`,
    {
      method: "POST",
      body: JSON.stringify({ paid_date: paidDate }),
    },
    "Unable to mark the monthly parker as paid.",
    orgId,
    { "Content-Type": "application/json" },
  );
}
