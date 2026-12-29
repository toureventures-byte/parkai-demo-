import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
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
  type AuthUser,
} from "../lib/backendApi";
import { formatRoleLabel, type OrgRole } from "../lib/intercomTypes";

interface AuthState {
  mode: "django" | "signed-out";
  isAuthenticated: boolean;
  userId: string | null;
  email: string;
  userName: string;
  userRole: string;
  activeOrgId: string | null;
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

  // Hydrate le role metier reel et l'organisation active depuis /auth/me des qu'un jeton Django est present.
  useEffect(() => {
    if (!backendToken) {
      setRawRole(null);
      return;
    }

    let cancelled = false;
    void getMe()
      .then((me) => {
        if (cancelled) return;
        setBackendUser({
          id: me.id,
          email: me.email,
          full_name: me.full_name,
        });
        const storedOrg = getStoredOrgId();
        const orgId =
          me.active_organization?.id ??
          storedOrg ??
          me.memberships[0]?.organization_id ??
          null;
        if (orgId) {
          setStoredOrgId(orgId);
          setActiveOrgId(orgId);
        }
        const matchedMembership = orgId
          ? me.memberships.find((m) => m.organization_id === orgId)
          : undefined;
        const resolvedRole = normalizeOrgRole(
          me.active_organization?.role ?? matchedMembership?.role ?? me.memberships[0]?.role,
        );
        setRawRole(resolvedRole);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          clearAuthSession();
          setBackendToken(null);
          setBackendUser(null);
          setActiveOrgId(null);
          setRawRole(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [backendToken]);

  const isAuthenticated = Boolean(backendToken);

  const value: AuthState = {
    mode: isAuthenticated ? "django" : "signed-out",
    isAuthenticated,
    userId: isAuthenticated ? backendUser?.id ?? "1" : null,
    email: backendUser?.email ?? "",
    userName: backendUser?.full_name || backendUser?.email?.split("@")[0] || "Operator",
    userRole: formatRoleLabel(rawRole),
    activeOrgId: isAuthenticated ? activeOrgId : null,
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
