import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ChevronRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useData } from "../context/DataContext";
import { useFacility } from "../components/layout/facilityContext";
import { Badge } from "../components/ui/Badge";
import { Card } from "../components/ui/Card";
import { LoadingData } from "../components/ui/LoadingData";
import { PageHeader } from "../components/ui/PageHeader";
import { fetchCallsToday } from "../lib/organization";
import { SEVERITY_LABEL, SEVERITY_TONE } from "../lib/format";
import { money, sum } from "../lib/values";
import type { PropertyReport } from "../lib/types";

const RANK = { high: 0, medium: 1, low: 2 };
const plural = (n: number, one: string, many: string) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

/** Late rent is counted in "Owed by monthly parkers", so it is left out here. */
const flagsIn = (r: PropertyReport) => r.findings.filter((f) => f.severity !== "low" && f.category !== "Monthly collections");
const flaggedIn = (r: PropertyReport) => sum(flagsIn(r).map((f) => f.amount ?? 0));
const owedIn = (r: PropertyReport) => sum((r.monthly?.parkers ?? []).map((p) => p.balance));

type Calls = { calls: number; opened: number } | "loading" | "error";

function useCallsToday(orgId: string | null, enabled: boolean): Calls {
  const [calls, setCalls] = useState<Calls>("loading");
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    setCalls("loading");
    fetchCallsToday()
      .then((today) => { if (!cancelled) setCalls(today); })
      .catch(() => { if (!cancelled) setCalls("error"); });
    return () => { cancelled = true; };
  }, [orgId, enabled]);
  return calls;
}

export default function Overview() {
  const { organizationName, activeOrgId, canEditData, canEditIntercom, hasModule } = useAuth();
  const auditOn = hasModule("audit_insights");
  const monthlyOn = hasModule("monthly_parkers");
  const voiceOn = hasModule("voice_intercom");
  const filesOn = auditOn || monthlyOn;
  /** Page of a property: the first one this organization can open. */
  const propertyPage = auditOn ? "/app/insights" : monthlyOn ? "/app/monthly" : voiceOn ? "/app/intercom" : null;
  const { reports, filesStatus, filesError, monthlyStatus, monthlyError } = useData();
  const { properties, facilities, facilitiesLoading, facilitiesError, linkTo } = useFacility();
  const calls = useCallsToday(activeOrgId, voiceOn);

  const attention = useMemo(
    () => reports
      .flatMap((r) => r.findings.filter((f) => f.severity !== "low").map((f) => ({ ...f, property: r.property })))
      .sort((a, b) => RANK[a.severity] - RANK[b.severity] || (b.amount ?? 0) - (a.amount ?? 0)),
    [reports],
  );
  const nameOf = (dataName: string) => properties.find((p) => p.dataName === dataName)?.name ?? dataName;

  const loading = facilitiesLoading || filesStatus === "loading" || (monthlyStatus === "loading" && !reports.length);
  if (loading && !reports.length) return <LoadingData />;

  const error = filesError || monthlyError || (facilitiesError ? "Couldn't load your properties." : "");
  const behind = sum(reports.map((r) => (r.monthly?.parkers ?? []).filter((p) => p.balance > 0).length));
  const flags = sum(reports.map((r) => flagsIn(r).length));
  const cards = [
    { on: auditOn, label: "Flagged by the audit", value: money(sum(reports.map(flaggedIn))), sub: reports.length ? plural(flags, "point to check", "points to check") : "No files yet" },
    { on: monthlyOn, label: "Owed by monthly parkers", value: money(sum(reports.map(owedIn))), sub: behind ? `${plural(behind, "parker", "parkers")} behind` : "Nobody is behind" },
    { on: voiceOn, label: "Calls today", value: typeof calls === "string" ? "-" : calls.calls.toLocaleString(), sub: calls === "error" ? "Couldn't load. Refresh the page." : calls === "loading" ? "Loading…" : `${plural(calls.opened, "gate", "gates")} opened` },
    { on: true, label: "Properties", value: properties.length.toLocaleString(), sub: filesOn ? `${reports.length.toLocaleString()} with data` : "" },
  ].filter((c) => c.on);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader eyebrow="Overview" title={organizationName ?? "Your properties"} description="What needs your attention across all your properties." />

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-rose-500/20 bg-rose-500/5 px-4 py-2.5 text-sm text-rose-200">
          <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      {!reports.length && !error && filesOn && (
        <Card className="mb-6">
          <h2 className="text-sm font-semibold text-white">Start with your files</h2>
          <p className="mt-1 text-sm text-slate-400">
            {canEditData
              ? auditOn && monthlyOn
                ? "Upload a ticket export, a daily report or your monthly roster. ParkGrid shows missing money and late payers here."
                : auditOn
                  ? "Upload a ticket export or a daily report. ParkGrid shows missing money here."
                  : "Upload your monthly roster. ParkGrid shows late payers here."
              : "Nothing has been uploaded yet. Ask an owner or a manager to add your files."}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            {canEditData && <Link to="/app/data" className="inline-flex min-h-[40px] items-center rounded-lg bg-electric-200 px-4 py-2 text-sm font-medium text-ink hover:bg-electric-100">Upload files</Link>}
            {canEditIntercom && !facilities.length && <Link to="/app/settings" className="inline-flex min-h-[40px] items-center rounded-lg bg-white/[0.06] px-4 py-2 text-sm font-medium text-slate-100 ring-1 ring-inset ring-white/10 hover:bg-white/[0.1]">Add a property</Link>}
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-4 lg:grid-cols-4">
        {cards.map((c) => (
          <Card key={c.label} className="p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-400">{c.label}</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight text-white tabular-nums">{c.value}</p>
            <p className="mt-1 text-xs text-slate-500">{c.sub}</p>
          </Card>
        ))}
      </div>

      {attention.length > 0 && (
        <Card className="mt-6" padded={false}>
          <h2 className="border-b border-white/[0.06] px-4 py-4 text-sm font-semibold text-white sm:px-5">Look at these first</h2>
          <ul className="divide-y divide-white/[0.05]">
            {attention.slice(0, 5).map((f) => (
              <li key={`${f.property}-${f.id}`}>
                <Link to={linkTo(auditOn ? "/app/insights" : "/app/monthly", f.property)} className="flex items-center gap-3 px-4 py-3 hover:bg-white/[0.03] sm:px-5">
                  <Badge tone={SEVERITY_TONE[f.severity]} dot className="hidden sm:inline-flex">{SEVERITY_LABEL[f.severity]}</Badge>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm text-white">{f.title}</span>
                    <span className="block text-xs text-slate-500">{nameOf(f.property)}</span>
                  </span>
                  {f.amount ? <span className="shrink-0 text-sm font-semibold text-white tabular-nums">{money(f.amount)}</span> : null}
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {properties.length > 0 && (
        <Card className="mt-6" padded={false}>
          <h2 className="border-b border-white/[0.06] px-4 py-4 text-sm font-semibold text-white sm:px-5">Your properties</h2>
          <ul className="divide-y divide-white/[0.05]">
            {properties.map((p) => {
              const report = reports.find((r) => r.property === p.dataName);
              const revenue = report?.kpis.find((k) => k.key === "revenue")?.value;
              const facts = report ? [
                revenue ? `${money(revenue)} revenue` : "",
                report.monthly ? plural(report.monthly.activeCount, "monthly parker", "monthly parkers") : "",
              ].filter(Boolean) : [];
              const flagged = report ? flaggedIn(report) : 0;
              const owed = report ? owedIn(report) : 0;
              const row = (
                <>
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-sm font-medium text-white">{p.name}</span>
                      <span className="block text-xs text-slate-500 tabular-nums">{report ? facts.join(" · ") || "Files uploaded" : filesOn ? "No files yet" : [p.facility?.city, p.facility?.state].filter(Boolean).join(", ")}</span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-2">
                      {flagged > 0 && <Badge tone="critical">{money(flagged)} flagged</Badge>}
                      {owed > 0 && <Badge tone="warning">{money(owed)} owed</Badge>}
                    </span>
                    {propertyPage && <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />}
                </>
              );
              return (
                <li key={p.key}>
                  {propertyPage ? (
                    <Link to={`${propertyPage}?facility=${encodeURIComponent(p.key)}`} className="flex items-center gap-3 px-4 py-3 sm:px-5 hover:bg-white/[0.03]">{row}</Link>
                  ) : (
                    <div className="flex items-center gap-3 px-4 py-3 sm:px-5">{row}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
