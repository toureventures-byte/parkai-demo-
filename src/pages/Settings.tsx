import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Loader2, Mail, Pencil, X } from "lucide-react";
import { PageHeader } from "../components/ui/PageHeader";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { useDialogAccessibility } from "../components/intercom/useDialogAccessibility";
import { useFacility } from "../components/layout/facilityContext";
import { useAuth } from "../context/AuthContext";
import type { BackendFacility } from "../lib/backendApi";
import { formatRoleLabel, type OrgRole } from "../lib/intercomTypes";
import {
  cancelInvitation, changeRole, createProperty, fetchTeam, inviteMember, removeMember, resendInvitation, ROLE_HELP, updateProperty,
  type PropertyInput, type TeamInvitation, type TeamMember,
} from "../lib/organization";

const ROLES: OrgRole[] = ["OWNER", "MANAGER", "AUDITOR", "VIEWER"];
const TYPES: Record<BackendFacility["facility_type"], string> = { SELF_PARK: "Self-park", VALET: "Valet", MIXED: "Self-park and valet" };
const TIME_ZONES: Record<string, string> = {
  "America/New_York": "Eastern", "America/Chicago": "Central", "America/Denver": "Mountain", "America/Phoenix": "Arizona",
  "America/Los_Angeles": "Pacific", "America/Anchorage": "Alaska", "Pacific/Honolulu": "Hawaii",
};
const field = "mt-1 min-h-[40px] w-full rounded-lg border border-white/10 bg-navy-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-electric-500/50 focus:outline-none disabled:opacity-60";
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const latest = useRef(onClose);
  latest.current = onClose;
  useDialogAccessibility(true, box, useCallback(() => latest.current(), []));
  return (
    <div className="fixed inset-0 z-50 !mt-0 flex items-center justify-center bg-black/60 p-4">
      <div ref={box} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className="max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-xl border border-white/10 bg-navy-800 p-5 shadow-2xl focus:outline-none sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-white/[0.06] hover:text-white"><X className="h-4 w-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function PropertyDialog({ property, onClose, onSaved }: { property: BackendFacility | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    name: property?.name ?? "", facility_type: property?.facility_type ?? "SELF_PARK", address: property?.address ?? "",
    city: property?.city ?? "", state: property?.state ?? "", capacity: property ? String(property.capacity) : "",
    timezone: property?.timezone ?? "America/New_York",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const body: PropertyInput = { ...form, facility_type: form.facility_type as PropertyInput["facility_type"], capacity: Number(form.capacity) || 0 };
    try {
      await (property ? updateProperty(property.id, body) : createProperty(body));
      onSaved();
    } catch (err) {
      setError(message(err));
      setBusy(false);
    }
  };

  return (
    <Dialog title={property ? "Edit property" : "Add a property"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4 text-xs text-slate-400">
        <label className="block">Name<input required maxLength={255} className={field} value={form.name} onChange={set("name")} placeholder="Harbor Street Garage" /></label>
        <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2">
          <label className="block">Type
            <select className={field} value={form.facility_type} onChange={set("facility_type")}>
              {Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="block">Spaces<input type="number" min={0} max={100000} required className={field} value={form.capacity} onChange={set("capacity")} placeholder="450" /></label>
        </div>
        <label className="block">Address<input maxLength={255} className={field} value={form.address} onChange={set("address")} autoComplete="off" /></label>
        <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2">
          <label className="block">City<input maxLength={100} className={field} value={form.city} onChange={set("city")} /></label>
          <label className="block">State<input maxLength={50} pattern="[A-Za-z .\-]*" title="Letters only" className={field} value={form.state} onChange={set("state")} placeholder="FL" /></label>
        </div>
        <label className="block">Time zone
          <select className={field} value={form.timezone} onChange={set("timezone")}>
            {!TIME_ZONES[form.timezone] && <option value={form.timezone}>{form.timezone}</option>}
            {Object.entries(TIME_ZONES).map(([k, v]) => <option key={k} value={k}>{v} ({k})</option>)}
          </select>
        </label>
        {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} {property ? "Save" : "Add property"}</Button>
        </div>
      </form>
    </Dialog>
  );
}

function InviteDialog({ onClose, onSent }: { onClose: () => void; onSent: (email: string, sent: boolean) => void }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<OrgRole>("MANAGER");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { email_sent } = await inviteMember(email.trim(), role);
      onSent(email.trim(), email_sent);
    } catch (err) {
      setError(message(err));
      setBusy(false);
    }
  };
  return (
    <Dialog title="Invite someone" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4 text-xs text-slate-400">
        <label className="block">Work email<input type="email" required maxLength={254} className={field} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" autoComplete="off" /></label>
        <fieldset>
          <legend>Role</legend>
          <div className="mt-1 space-y-2">
            {ROLES.map((r) => (
              <label key={r} className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-lg border border-white/10 px-3 py-2 has-[:checked]:border-electric-500/50 has-[:checked]:bg-electric-500/10">
                <input type="radio" name="role" checked={role === r} onChange={() => setRole(r)} className="accent-electric-400" />
                <span><span className="block text-sm text-white">{formatRoleLabel(r)}</span>{ROLE_HELP[r]}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />} Send invitation</Button>
        </div>
      </form>
    </Dialog>
  );
}

export default function Settings() {
  const { organizationName, isOwner, canEditIntercom: canManage, roleKnown } = useAuth();
  const { facilities, facilitiesLoading, reloadFacilities } = useFacility();
  const [team, setTeam] = useState<{ members: TeamMember[]; invitations: TeamInvitation[] } | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState<BackendFacility | "new" | null>(null);
  const [inviting, setInviting] = useState(false);
  const [removing, setRemoving] = useState<TeamMember | null>(null);
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    try {
      setTeam(await fetchTeam());
      setError("");
    } catch (e) {
      setError(message(e));
    }
  }, []);
  useEffect(() => {
    if (canManage) void load();
  }, [canManage, load]);

  /** Runs one change, then shows the team as the server has it. */
  const run = async (id: string, action: () => Promise<unknown>, done = "") => {
    setBusyId(id);
    setNotice("");
    let failed = "";
    try {
      await action();
      setNotice(done);
    } catch (e) {
      failed = message(e);
    }
    await load();
    if (failed) setError(failed);
    setBusyId("");
  };
  const told = (email: string, sent: boolean) =>
    sent ? setNotice(`Invitation sent to ${email}. The link works for 7 days.`)
      : setError(`The invitation for ${email} is saved, but the email could not be sent. Try "Resend" in a moment.`);

  if (!roleKnown) return <p className="flex items-center gap-2 text-sm text-slate-400"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>;
  if (!canManage) return <Card><p className="text-sm text-slate-300">Only owners and managers can open this page.</p></Card>;

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader eyebrow="Organization" title={organizationName || "Your organization"} description="Properties and people of this organization." />
      {notice && <p role="status" className="mb-4 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-4 py-3 text-sm text-emerald-200">{notice}</p>}
      {error && <p role="alert" className="mb-4 rounded-lg border border-rose-500/20 bg-rose-500/5 px-4 py-3 text-sm text-rose-200">{error}</p>}

      <Card padded={false}>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <h2 className="text-sm font-semibold text-white">Properties</h2>
          <Button size="sm" onClick={() => setEditing("new")}>Add property</Button>
        </div>
        <ul className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
          {facilities.map((f) => (
            <li key={f.id} className="flex items-center gap-3 px-5 py-3">
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-medium text-white">{f.name}</p>
                <p className="text-xs text-slate-400">{[TYPES[f.facility_type], `${f.capacity.toLocaleString()} spaces`, [f.city, f.state].filter(Boolean).join(", "), TIME_ZONES[f.timezone] ?? f.timezone].filter(Boolean).join(" · ")}</p>
              </div>
              <Button size="sm" variant="secondary" onClick={() => setEditing(f)} aria-label={`Edit ${f.name}`}><Pencil className="h-3.5 w-3.5" /> Edit</Button>
            </li>
          ))}
          {!facilities.length && <li className="px-5 py-8 text-center text-sm text-slate-400">{facilitiesLoading ? "Loading…" : "No property yet. Add the first one."}</li>}
        </ul>
      </Card>

      <Card padded={false} className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-white">Team</h2>
            {!isOwner && <p className="mt-0.5 text-xs text-slate-400">Only owners can change the team.</p>}
          </div>
          {isOwner && <Button size="sm" onClick={() => setInviting(true)}>Invite someone</Button>}
        </div>
        <ul className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
          {team?.members.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <div className="min-w-0 flex-1 basis-48">
                <p className="break-words text-sm font-medium text-white">{m.name}{m.is_you && <span className="ml-2 text-xs font-normal text-slate-400">You</span>}</p>
                <p className="break-all text-xs text-slate-400">{m.email}</p>
              </div>
              {isOwner && !m.is_you ? (
                <div className="flex items-center gap-2">
                  <select
                    aria-label={`Role of ${m.name}`} value={m.role} disabled={busyId === m.id}
                    onChange={(e) => { const role = e.target.value as OrgRole; void run(m.id, () => changeRole(m.id, role), `${m.name} is now ${formatRoleLabel(role)}.`); }}
                    className="min-h-[40px] rounded-lg border border-white/10 bg-navy-900 px-2 text-xs text-slate-100"
                  >
                    {ROLES.map((r) => <option key={r} value={r}>{formatRoleLabel(r)}</option>)}
                  </select>
                  <Button size="sm" variant="ghost" disabled={busyId === m.id} onClick={() => setRemoving(m)} aria-label={`Remove ${m.name}`}>Remove</Button>
                </div>
              ) : <Badge tone="neutral">{formatRoleLabel(m.role)}</Badge>}
            </li>
          ))}
          {team?.invitations.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <div className="min-w-0 flex-1 basis-48">
                <p className="break-all text-sm text-slate-200">{i.email}</p>
                <p className="text-xs text-slate-400">Invited as {formatRoleLabel(i.role)} · {i.expired ? "link expired" : `link works until ${new Date(i.expires_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`}</p>
              </div>
              <Badge tone={i.expired ? "warning" : "electric"}>{i.expired ? "Expired" : "Waiting"}</Badge>
              {isOwner && (
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="secondary" disabled={busyId === i.id} onClick={() => {
                    let sent = true;
                    void run(i.id, async () => { sent = (await resendInvitation(i.id)).email_sent; }).then(() => told(i.email, sent));
                  }}>Resend</Button>
                  <Button size="sm" variant="ghost" disabled={busyId === i.id} onClick={() => void run(i.id, () => cancelInvitation(i.id), "Invitation cancelled. Its link no longer works.")}>Cancel</Button>
                </div>
              )}
            </li>
          ))}
          {!team && !error && <li className="px-5 py-8 text-center text-sm text-slate-400">Loading…</li>}
        </ul>
      </Card>

      {editing && (
        <PropertyDialog
          property={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setNotice(editing === "new" ? "Property added." : "Property saved."); setError(""); setEditing(null); reloadFacilities(); }}
        />
      )}
      {inviting && (
        <InviteDialog onClose={() => setInviting(false)} onSent={(email, sent) => { setInviting(false); setNotice(""); void load().then(() => told(email, sent)); }} />
      )}
      {removing && (
        <ConfirmDialog
          title={`Remove ${removing.name}?`}
          detail="They lose access to this organization right away. Files they uploaded stay."
          onCancel={() => setRemoving(null)}
          onConfirm={async () => { await run(removing.id, () => removeMember(removing.id), `${removing.name} was removed.`); setRemoving(null); }}
        />
      )}
    </div>
  );
}
