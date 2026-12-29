import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { Button } from "../components/ui/Button";
import { useAuth } from "../context/AuthContext";
import { formatRoleLabel } from "../lib/intercomTypes";
import { acceptInvitation, joinOrganization, lookupInvitation, type InvitationInfo } from "../lib/organization";

const field = "mt-1 min-h-[44px] w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-3.5 py-2.5 text-sm text-slate-100 focus:border-electric-500/50 focus:outline-none";

/** Where the link in the invitation email leads. */
export default function Invite() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const navigate = useNavigate();
  const { isAuthenticated, email, login, logout, reloadProfile } = useAuth();
  const [info, setInfo] = useState<InvitationInfo | null>(null);
  const [problem, setProblem] = useState("");
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    lookupInvitation(token).then(setInfo, (e: unknown) =>
      setProblem(token.length >= 10 && e instanceof Error ? e.message : "This invitation link is not complete. Open it again from the email."));
  }, [token]);

  const act = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await action();
      navigate("/app", { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };
  const create = (e: FormEvent) => {
    e.preventDefault();
    void act(async () => { await acceptInvitation(token, name.trim(), password); login(); });
  };
  const sameAccount = info !== null && email.toLowerCase() === info.email;
  const signInLink = `/login?invite=${encodeURIComponent(token)}`;

  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-900 px-4 py-8">
      <div className="w-full max-w-sm">
        <Link to="/" className="mb-8 flex"><img src="/parkgrid-logo.png" alt="ParkGrid" className="h-7 w-auto" /></Link>
        {problem ? (
          <>
            <h1 className="text-2xl font-semibold text-white">This invitation can't be used</h1>
            <p className="mt-2 text-sm text-slate-400">{problem}</p>
            <Link to={isAuthenticated ? "/app" : "/login"} className="mt-6 inline-block text-sm font-medium text-electric-400 hover:text-electric-300">{isAuthenticated ? "Open ParkGrid" : "Go to sign in"}</Link>
          </>
        ) : !info ? (
          <p className="flex items-center gap-2 text-sm text-slate-400"><Loader2 className="h-4 w-4 animate-spin" /> Opening your invitation…</p>
        ) : (
          <>
            <h1 className="break-words text-2xl font-semibold text-white">Join {info.organization}</h1>
            <p className="mt-2 break-words text-sm text-slate-400">{info.invited_by} invited {info.email}. Your role: {formatRoleLabel(info.role)}.</p>
            {error && <p role="alert" className="mt-5 rounded-lg border border-rose-500/20 bg-rose-500/5 px-4 py-3 text-sm text-rose-200">{error}</p>}
            <div className="mt-6">
              {isAuthenticated ? (
                sameAccount ? (
                  <Button className="min-h-[44px] w-full" disabled={busy} onClick={() => void act(async () => { await joinOrganization(token); await reloadProfile(true); })}>
                    {busy && <Loader2 className="h-4 w-4 animate-spin" />} Join
                  </Button>
                ) : (
                  <>
                    <p className="mb-4 text-sm text-slate-300">You are signed in as {email}. Sign out to use this invitation.</p>
                    <Button className="min-h-[44px] w-full" onClick={() => void logout()}>Sign out</Button>
                  </>
                )
              ) : info.has_account ? (
                <Link to={signInLink} className="flex min-h-[44px] items-center justify-center rounded-lg bg-electric-200 px-4 text-sm font-semibold text-ink hover:bg-electric-100">Sign in to join</Link>
              ) : (
                <form onSubmit={create} className="space-y-4 text-xs text-slate-400">
                  <label className="block">Your name<input required maxLength={150} autoComplete="name" className={field} value={name} onChange={(e) => setName(e.target.value)} /></label>
                  <label className="block">Choose a password<input type="password" required minLength={8} maxLength={128} autoComplete="new-password" placeholder="At least 8 characters" className={field} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
                  <Button type="submit" className="min-h-[44px] w-full" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} Create account and join</Button>
                  <p className="text-center">or <Link to={signInLink} className="font-medium text-electric-400 hover:text-electric-300">use Google or an email code</Link></p>
                  <p className="text-center leading-relaxed">By continuing, you agree to the <Link to="/terms" className="underline">Terms</Link> and <Link to="/privacy" className="underline">Privacy Policy</Link>.</p>
                </form>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
