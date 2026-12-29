import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import {
  ApiError,
  getMe,
  getStoredAccessToken,
  getStoredOrgId,
  SESSION_ENDED_EVENT,
  getStoredUser,
  setStoredOrgId,
  clearAuthSession,
  logoutBackend,
  ACTIVE_ORG_KEY,
  type AuthUser,
  type UserMembership,
} from "../lib/backendApi";
import { rememberOrganization } from "../lib/organization";
import { formatRoleLabel, type OrgRole } from "../lib/intercomTypes";

interface AuthState {
  mode: "django" | "signed-out";
  isAuthenticated: boolean;
  userId: string | null;
  email: string;
  userName: string;
  userRole: string;
  activeOrgId: string | null;
  organizationName: string;
  /** Every organization of this account; null until the server has answered. */
  organizations: UserMembership[] | null;
  switchOrganization: (id: string) => Promise<void>;
  /** Reads name, role and organizations again; with `latest`, opens the organization just joined. */
  reloadProfile: (latest?: boolean) => Promise<void>;
  roleKnown: boolean;
  isOwner: boolean;
  canEditIntercom: boolean;
  /** Import files and change monthly parkers: every role but Viewer. */
  canEditData: boolean;
  logout: () => Promise<void>;
  /** Picks up the session just stored by a sign-in call. */
  login: () => void;
}

const AuthContext = createContext<AuthState | null>(null);
export const SESSION_ENDED_KEY = "parkgrid-session-ended";

const VALID_ORG_ROLES = new Set<OrgRole>(["OWNER", "MANAGER", "AUDITOR", "VIEWER"]);

/** Normalise un role brut retourne par /auth/me vers l'enum ferme OrgRole. */
function normalizeOrgRole(role?: string | null): OrgRole | null {
  if (!role) return null;
  const upper = role.trim().toUpperCase() as OrgRole;
  return VALID_ORG_ROLES.has(upper) ? upper : null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [backendUser, setBackendUser] = useState<AuthUser | null>(() => getStoredUser());
  const [backendToken, setBackendToken] = useState<string | null>(() => getStoredAccessToken());
  const [activeOrgId, setActiveOrgId] = useState<string | null>(() => getStoredOrgId());
  const [rawRole, setRawRole] = useState<OrgRole | null>(null);
  const [organizations, setOrganizations] = useState<UserMembership[] | null>(null);
  const syncBackendSession = () => {
    const token = getStoredAccessToken();
    const user = getStoredUser();
    const orgId = getStoredOrgId();
    setBackendToken(token);
    setBackendUser(user);
    setActiveOrgId(orgId);
    if (!token) {
      setRawRole(null);
    }
  };

  // The server ended the session: leave the app instead of showing errors on every card.
  useEffect(() => {
    const onEnded = () => {
      setBackendToken(null);
      setBackendUser(null);
      setActiveOrgId(null);
      setRawRole(null);
      try {
        sessionStorage.setItem(SESSION_ENDED_KEY, "true");
      } catch {
        // Storage unavailable: the sign-in page just shows no message.
      }
    };
    window.addEventListener(SESSION_ENDED_EVENT, onEnded);
    return () => window.removeEventListener(SESSION_ENDED_EVENT, onEnded);
  }, []);

  const reloadProfile = useCallback(async (latest = false) => {
    // Without a stored organization, the server answers with the one used last.
    if (latest) localStorage.removeItem(ACTIVE_ORG_KEY);
    const me = await getMe();
    setBackendUser({ id: me.id, email: me.email, full_name: me.full_name });
    setOrganizations(me.memberships);
    const org = me.active_organization ?? null;
    if (org) setStoredOrgId(org.id);
    else localStorage.removeItem(ACTIVE_ORG_KEY);
    setActiveOrgId(org?.id ?? null);
    setRawRole(normalizeOrgRole(org?.role));
  }, []);

  // Hydrate le role metier reel et l'organisation active depuis /auth/me des qu'un jeton Django est present.
  useEffect(() => {
    if (!backendToken) {
      setRawRole(null);
      setOrganizations(null);
      return;
    }
    reloadProfile().catch((err) => {
      if (err instanceof ApiError && err.status === 401) {
        clearAuthSession();
        setBackendToken(null);
        setBackendUser(null);
        setActiveOrgId(null);
        setRawRole(null);
      }
    });
  }, [backendToken, reloadProfile]);

  // The organization is shared by all tabs of this browser. If another tab changes it, this one
  // must follow: it would otherwise save its data in the wrong organization.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === ACTIVE_ORG_KEY && e.newValue && e.newValue !== activeOrgId) window.location.reload();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [activeOrgId]);

  const isAuthenticated = Boolean(backendToken);

  const value: AuthState = {
    mode: isAuthenticated ? "django" : "signed-out",
    isAuthenticated,
    userId: isAuthenticated ? backendUser?.id ?? "1" : null,
    email: backendUser?.email ?? "",
    userName: backendUser?.full_name || backendUser?.email?.split("@")[0] || "Operator",
    userRole: formatRoleLabel(rawRole),
    activeOrgId: isAuthenticated ? activeOrgId : null,
    organizationName: organizations?.find((m) => m.organization_id === activeOrgId)?.organization_name ?? "",
    organizations: isAuthenticated ? organizations : null,
    switchOrganization: async (id) => {
      const membership = organizations?.find((m) => m.organization_id === id);
      if (!membership || id === activeOrgId) return;
      await rememberOrganization(id);
      setStoredOrgId(id);
      setActiveOrgId(id);
      setRawRole(normalizeOrgRole(membership.role));
    },
    reloadProfile,
    roleKnown: rawRole !== null,
    isOwner: isAuthenticated && rawRole === "OWNER",
    canEditIntercom: isAuthenticated && (rawRole === "OWNER" || rawRole === "MANAGER"),
    canEditData: isAuthenticated && (rawRole === "OWNER" || rawRole === "MANAGER" || rawRole === "AUDITOR"),
    logout: async () => {
      await logoutBackend();
      setBackendToken(null);
      setBackendUser(null);
      setActiveOrgId(null);
      setRawRole(null);
    },
    login: syncBackendSession,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
