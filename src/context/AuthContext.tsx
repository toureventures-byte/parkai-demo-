import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, hasBackend } from "../lib/supabase";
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
  /** "django" = Django Ninja API; "supabase" = real supabase; "demo" = demo login. */
  mode: "django" | "supabase" | "demo";
  ready: boolean;
  isAuthenticated: boolean;
  userId: string | null;
  email: string;
  userName: string;
  userRole: string;
  activeOrgId: string | null;
  canEditIntercom: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: { email: string; password: string; fullName: string; company: string }) => Promise<{ needsConfirmation: boolean }>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  /** true after arriving from a password-reset email */
  recovering: boolean;
  setNewPassword: (password: string) => Promise<void>;
  /** sync / login trigger */
  login: () => void;
}

const AuthContext = createContext<AuthState | null>(null);
const DEMO_KEY = "parkgrid-demo-authenticated";
export const SESSION_ENDED_KEY = "parkgrid-session-ended";

function friendly(message: string): string {
  if (/invalid login credentials/i.test(message)) return "That email and password don't match an account.";
  if (/email not confirmed/i.test(message)) return "Please confirm your email first. Check your inbox for the link.";
  if (/already registered/i.test(message)) return "There's already an account with that email. Sign in instead.";
  if (/password should be at least/i.test(message)) return "Use a password with at least 8 characters.";
  if (/rate limit/i.test(message)) return "Too many attempts. Wait a minute and try again.";
  return message;
}

const VALID_ORG_ROLES = new Set<OrgRole>(["OWNER", "MANAGER", "AUDITOR", "VIEWER"]);

/** Normalise un role brut retourne par /auth/me vers l'enum ferme OrgRole. */
function normalizeOrgRole(role?: string | null): OrgRole | null {
  if (!role) return null;
  const upper = role.trim().toUpperCase() as OrgRole;
  return VALID_ORG_ROLES.has(upper) ? upper : null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!hasBackend);
  const [recovering, setRecovering] = useState(false);
  const [backendUser, setBackendUser] = useState<AuthUser | null>(() => getStoredUser());
  const [backendToken, setBackendToken] = useState<string | null>(() => getStoredAccessToken());
  const [activeOrgId, setActiveOrgId] = useState<string | null>(() => getStoredOrgId());
  const [rawRole, setRawRole] = useState<OrgRole | null>(null);
  const [demoAuthed, setDemoAuthed] = useState(() => {
    try {
      return sessionStorage.getItem(DEMO_KEY) === "true";
    } catch {
      return false;
    }
  });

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
    if (token) {
      sessionStorage.setItem(DEMO_KEY, "true");
      setDemoAuthed(true);
    }
  };

  // The server ended the session: leave the app instead of showing errors on every card.
  useEffect(() => {
    const onEnded = () => {
      setBackendToken(null);
      setBackendUser(null);
      setActiveOrgId(null);
      setRawRole(null);
      setDemoAuthed(false);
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
          setDemoAuthed(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [backendToken]);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const meta = (session?.user.user_metadata ?? {}) as { full_name?: string; company?: string };

  const isDjangoAuthed = Boolean(backendToken);
  const isSupabaseAuthed = Boolean(session);
  const canEditIntercom = isDjangoAuthed && (rawRole === "OWNER" || rawRole === "MANAGER");

  const value: AuthState = isDjangoAuthed
    ? {
        mode: "django",
        ready: true,
        isAuthenticated: true,
        userId: backendUser?.id ?? "1",
        email: backendUser?.email ?? "operator@getparkgrid.com",
        userName: backendUser?.full_name || backendUser?.email?.split("@")[0] || "Operator",
        userRole: formatRoleLabel(rawRole),
        activeOrgId,
        canEditIntercom,
        signIn: async () => {},
        signUp: async () => ({ needsConfirmation: false }),
        resetPassword: async () => {},
        logout: async () => {
          await logoutBackend();
          setBackendToken(null);
          setBackendUser(null);
          setActiveOrgId(null);
          setRawRole(null);
          setDemoAuthed(false);
          if (supabase) await supabase.auth.signOut();
        },
        recovering: false,
        setNewPassword: async () => {},
        login: syncBackendSession,
      }
    : hasBackend
    ? {
        mode: "supabase",
        ready,
        isAuthenticated: isSupabaseAuthed || demoAuthed,
        userId: session?.user.id ?? (demoAuthed ? "demo" : null),
        email: session?.user.email ?? (demoAuthed ? "demo@getparkgrid.com" : ""),
        userName: meta.full_name || session?.user.email?.split("@")[0] || (demoAuthed ? "Demo Operator" : ""),
        userRole: meta.company || (demoAuthed ? "Demo account" : "Operator"),
        activeOrgId: null,
        canEditIntercom: false,
        signIn: async (email, password) => {
          const { error } = await supabase!.auth.signInWithPassword({ email: email.trim(), password });
          if (error) throw new Error(friendly(error.message));
        },
        signUp: async ({ email, password, fullName, company }) => {
          const { data, error } = await supabase!.auth.signUp({
            email: email.trim(),
            password,
            options: { data: { full_name: fullName.trim(), company: company.trim() }, emailRedirectTo: window.location.origin },
          });
          if (error) throw new Error(friendly(error.message));
          return { needsConfirmation: !data.session };
        },
        resetPassword: async (email) => {
          const { error } = await supabase!.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin });
          if (error) throw new Error(friendly(error.message));
        },
        logout: async () => {
          clearAuthSession();
          setBackendToken(null);
          setBackendUser(null);
          setDemoAuthed(false);
          await supabase!.auth.signOut();
        },
        recovering,
        setNewPassword: async (password) => {
          const { error } = await supabase!.auth.updateUser({ password });
          if (error) throw new Error(friendly(error.message));
          setRecovering(false);
        },
        login: syncBackendSession,
      }
    : {
        mode: "demo",
        ready: true,
        isAuthenticated: demoAuthed,
        userId: demoAuthed ? "demo" : null,
        email: "demo@getparkgrid.com",
        userName: "Demo Operator",
        userRole: "Demo account",
        activeOrgId: null,
        canEditIntercom: false,
        signIn: async () => {
          sessionStorage.setItem(DEMO_KEY, "true");
          setDemoAuthed(true);
        },
        signUp: async () => {
          sessionStorage.setItem(DEMO_KEY, "true");
          setDemoAuthed(true);
          return { needsConfirmation: false };
        },
        resetPassword: async () => {},
        logout: async () => {
          clearAuthSession();
          sessionStorage.removeItem(DEMO_KEY);
          setDemoAuthed(false);
        },
        recovering: false,
        setNewPassword: async () => {},
        login: () => {
          syncBackendSession();
          sessionStorage.setItem(DEMO_KEY, "true");
          setDemoAuthed(true);
        },
      };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
