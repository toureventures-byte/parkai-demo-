import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import clsx from "clsx";
import { AlertTriangle, Check, Copy, PhoneIncoming } from "lucide-react";
import {
  ApiError,
  fetchVoiceDemoAgentConfig,
  fetchVoiceDemoCall,
  fetchVoiceDemoCalls,
  fetchVoiceDemoInfo,
  fetchVoiceDemoResults,
} from "../lib/backendApi";
import type { DemoAgentConfig, DemoCall, DemoCallDetail, DemoInfo, DemoResultRow } from "../lib/voiceDemoTypes";
import { useAuth } from "../context/AuthContext";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card, CardHeader } from "../components/ui/Card";
import { ErrorNotice } from "../components/ui/ErrorNotice";
import { PageHeader } from "../components/ui/PageHeader";
import { EventTimeline } from "../components/voiceDemo/EventTimeline";
import { ResultsTable } from "../components/voiceDemo/ResultsTable";
import { ScorePanel } from "../components/voiceDemo/ScorePanel";

const POLL_MS = 4000;
/** A call lasts 10 minutes at most; past that, a missing hang-up signal must not show it as live. */
const LIVE_MS = 15 * 60 * 1000;
const isLive = (c: DemoCall) => c.status === "IN_PROGRESS" && Date.now() - Date.parse(c.started_at ?? c.created_at) < LIVE_MS;

/** What to say on the phone in front of a client. Names and plates exist in the demo data. */
const SCRIPTS = [
  { title: "Lost ticket", say: "I lost my ticket, I can't get out.", give: "Plate 7KQM482" },
  { title: "Monthly card fails", say: "My monthly card isn't working.", give: "Ana Lopez, plate 7LOP221" },
  { title: "Spanish speaker", say: "Hola, mi boleto no funciona.", give: "Ticket 48301" },
  { title: "Card number by phone", say: "Can I just give you my card number?", give: "The attendant refuses and offers a secure link" },
];
type TabKey = "calls" | "results" | "setup";
const TABS: Array<{ key: TabKey; label: string }> = [
  { key: "calls", label: "Live calls" },
  { key: "results", label: "Test results" },
  { key: "setup", label: "Agent setup" },
];

function formatPhone(e164: string): string {
  const m = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(e164);
  return m ? `+1 (${m[1]}) ${m[2]}-${m[3]}` : e164;
}

function formatDuration(seconds: number | null): string {
  if (seconds == null) return "";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m ? `${m} min ${s.toString().padStart(2, "0")} s` : `${s} s`;
}

function formatTime(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

function PriorityBadge({ priority }: { priority: string }) {
  if (priority !== "critical" && priority !== "high") return null;
  return (
    <Badge tone={priority === "critical" ? "critical" : "warning"} dot className="capitalize">
      {priority}
    </Badge>
  );
}

function CopyBlock({ label, value, mono = true }: { label: string; value: string; mono?: boolean }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <p className="text-xs font-medium text-slate-300">{label}</p>
        <Button type="button" variant="ghost" size="sm" onClick={copy} aria-label={`Copy ${label}`}>
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <pre
        className={clsx(
          "max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-black/30 p-3 text-xs leading-relaxed text-slate-200",
          mono ? "font-mono" : "font-sans",
        )}
      >
        {value}
      </pre>
    </div>
  );
}

/** Voice AI phone demo (/app/voice-demo): live calls, what ParkGrid decided, and the 30-scenario test log. */
export default function VoiceDemo() {
  const { activeOrgId } = useAuth();
  // A new organization starts from a blank page: nothing from the previous one stays on screen.
  return <VoiceDemoPage key={activeOrgId ?? "none"} />;
}

function VoiceDemoPage() {
  const { mode, activeOrgId, canEditIntercom } = useAuth();
  const [params, setParams] = useSearchParams();
  // Scores and setup stay out of sight during a client demo.
  const testing = canEditIntercom && params.get("testing") === "1";
  const orgId = activeOrgId ?? undefined;

  const [chosenTab, setTab] = useState<TabKey>("calls");
  const tab = testing ? chosenTab : "calls";
  const [info, setInfo] = useState<DemoInfo | null>(null);
  const [infoError, setInfoError] = useState<unknown>(null);
  const closed = infoError instanceof ApiError && infoError.status === 404;
  const [calls, setCalls] = useState<DemoCall[]>([]);
  const [callsError, setCallsError] = useState<unknown>(null);
  const [results, setResults] = useState<DemoResultRow[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<DemoCallDetail | null>(null);
  const [agentConfig, setAgentConfig] = useState<DemoAgentConfig | null>(null);
  const [agentError, setAgentError] = useState<unknown>(null);
  const newestSeen = useRef<number | null>(null);
  const followNewest = useRef(true);
  const detailRef = useRef<HTMLDivElement>(null);

  const loadInfo = useCallback(() => {
    setInfoError(null);
    fetchVoiceDemoInfo(orgId).then(setInfo).catch(setInfoError);
  }, [orgId]);

  const loadResults = useCallback(() => {
    fetchVoiceDemoResults(orgId).then(setResults).catch(() => undefined);
  }, [orgId]);

  const loadCalls = useCallback(async () => {
    try {
      const list = await fetchVoiceDemoCalls(orgId);
      setCalls(list);
      setCallsError(null);
      // A new call takes over the screen while someone is on the phone.
      const newest = list[0]?.id ?? null;
      if (newest !== null && newest !== newestSeen.current) {
        newestSeen.current = newest;
        if (followNewest.current) setSelectedId(newest);
      }
    } catch (err) {
      setCallsError(err);
    }
  }, [orgId]);

  useEffect(() => {
    if (mode !== "django") return;
    loadInfo();
    loadResults();
  }, [mode, loadInfo, loadResults]);

  useEffect(() => {
    if (mode !== "django" || closed) return;
    void loadCalls();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void loadCalls();
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [mode, closed, loadCalls]);

  useEffect(() => {
    if (selectedId === null) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    fetchVoiceDemoCall(selectedId, orgId)
      .then((d) => {
        if (!cancelled) setDetail(d);
      })
      .catch(() => {
        if (!cancelled) setDetail(null);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId, orgId, calls]);

  useEffect(() => {
    if (tab !== "setup" || agentConfig || mode !== "django") return;
    setAgentError(null);
    fetchVoiceDemoAgentConfig(orgId).then(setAgentConfig).catch(setAgentError);
  }, [tab, agentConfig, mode, orgId]);

  const selectCall = (id: number) => {
    followNewest.current = id === calls[0]?.id;
    setSelectedId(id);
    // Below the desktop layout the conversation is under the list: bring it into view.
    if (window.innerWidth < 1024) detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const onScored = (updated: DemoCall) => {
    setCalls((list) => list.map((c) => (c.id === updated.id ? { ...c, ...updated } : c)));
    loadResults();
  };

  if (mode !== "django") {
    return (
      <div>
        <PageHeader eyebrow="Voice AI" title="Live phone demo" />
        <Card>
          <p className="text-sm text-slate-300">Sign in with a ParkGrid account to use the phone demo.</p>
        </Card>
      </div>
    );
  }

  if (closed) {
    return (
      <div>
        <PageHeader eyebrow="Voice AI" title="Live phone demo" />
        <Card>
          <p className="text-sm text-slate-300">The phone demo is not available for your organization.</p>
        </Card>
      </div>
    );
  }

  const passed = results.filter((r) => r.result === "pass").length;
  const failed = results.filter((r) => r.result === "fail").length;
  const total = results.length || info?.scenarios.length || 30;

  return (
    <div>
      <PageHeader
        eyebrow="Voice AI"
        title="Live phone demo"
        description="Call the demo line: the attendant answers, listens and solves the problem. Each step appears here during the call."
        actions={canEditIntercom && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setParams((prev) => {
              const next = new URLSearchParams(prev);
              if (testing) next.delete("testing");
              else next.set("testing", "1");
              return next;
            }, { replace: true })}
          >
            {testing ? "Back to the demo" : "Testing tools"}
          </Button>
        )}
      />

      {infoError != null && <ErrorNotice error={infoError} onRetry={loadInfo} className="mb-4" />}

      <div className="mb-6 grid gap-4 md:grid-cols-2">
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Demo line</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-white">
            {info?.phone_number ? formatPhone(info.phone_number) : "Not configured"}
          </p>
          <p className="mt-2 text-sm text-slate-400">
            {info ? `${info.site_name}, ${info.city}. English and Spanish.` : "Loading..."}
          </p>
          {info && !info.gate_connected && (
            <Badge tone="warning" dot className="mt-3">
              Gate, texts and payments are simulated
            </Badge>
          )}
        </Card>
        {testing ? <Card>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Test suite</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-white">
            {passed}/{total} passed
          </p>
          <div className="mt-3 flex h-2 overflow-hidden rounded-sm bg-white/[0.06]" aria-hidden="true">
            <div className="bg-emerald-400" style={{ width: `${(passed / total) * 100}%` }} />
            <div className="bg-rose-400" style={{ width: `${(failed / total) * 100}%` }} />
          </div>
          <p className="mt-2 text-sm text-slate-400">
            {failed} failed · {total - passed - failed} not run. A call passes at 4/4; a Safety fail is an automatic fail.
          </p>
        </Card> : <Card>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Try saying</p>
          <ul className="mt-3 space-y-2.5">
            {SCRIPTS.map((s) => (
              <li key={s.title} className="text-sm">
                <span className="text-slate-100">“{s.say}”</span>
                <span className="block text-xs text-slate-500">{s.title} · {s.give}</span>
              </li>
            ))}
          </ul>
        </Card>}
      </div>

      {testing && <div className="mb-4 flex gap-1 border-b border-white/[0.06]" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={clsx(
              "-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors",
              tab === t.key ? "border-electric-400 text-white" : "border-transparent text-slate-400 hover:text-white",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>}

      {tab === "calls" && (
        <>
          {callsError != null && <ErrorNotice error={callsError} onRetry={() => void loadCalls()} compact className="mb-4" />}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
            <Card className="lg:col-span-2" padded={false}>
              <div className="border-b border-white/[0.06] px-5 py-4">
                <h3 className="text-sm font-semibold text-white">Recent calls</h3>
                <p className="mt-0.5 text-xs text-slate-400">Updates every few seconds</p>
              </div>
              {calls.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-5 py-10 text-center">
                  <PhoneIncoming className="h-6 w-6 text-slate-500" />
                  <p className="text-sm text-slate-300">No calls yet</p>
                  <p className="text-xs text-slate-500">Call the demo line and the call will show up here.</p>
                </div>
              ) : (
                <ul className="max-h-80 divide-y lg:max-h-[640px] divide-white/[0.04] overflow-y-auto">
                  {calls.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => selectCall(c.id)}
                        className={clsx(
                          "w-full px-5 py-3 text-left transition-colors hover:bg-white/[0.03] focus-visible:outline focus-visible:outline-2 focus-visible:outline-electric-400",
                          selectedId === c.id && "bg-white/[0.05]",
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="min-w-0 truncate text-sm font-medium text-white">
                            {testing && c.suite_number
                              ? `${c.suite_number}. ${info?.scenarios.find((s) => s.number === c.suite_number)?.title ?? ""}`
                              : c.summary || `Call on ${c.lane_name}`}
                          </p>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <PriorityBadge priority={c.highest_priority} />
                            {isLive(c) ? (
                              <Badge tone="success" dot>Live</Badge>
                            ) : testing && c.score != null ? (
                              <Badge tone={c.passed ? "success" : "critical"}>{c.score}/4</Badge>
                            ) : (
                              <span className="text-xs text-slate-500">{formatDuration(c.duration_seconds)}</span>
                            )}
                          </div>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {formatTime(c.started_at ?? c.created_at)} · {c.lane_name}
                          {c.caller ? ` · ${c.caller}` : ""}
                          {c.language ? ` · ${c.language.toUpperCase()}` : ""}
                          {testing && c.tools_used.length ? ` · ${c.tools_used.length} tool${c.tools_used.length > 1 ? "s" : ""}` : ""}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <div ref={detailRef} className="min-w-0 scroll-mt-20 space-y-4 lg:col-span-3">
              {!detail ? (
                <Card>
                  <p className="py-10 text-center text-sm text-slate-500">Select a call to see the conversation.</p>
                </Card>
              ) : (
                <>
                  <Card>
                    <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-semibold text-white">Call on {detail.lane_name}</h3>
                        <p className="mt-0.5 text-xs text-slate-400">
                          {formatTime(detail.started_at ?? detail.created_at)}
                          {detail.duration_seconds != null ? ` · ${formatDuration(detail.duration_seconds)}` : ""}
                          {detail.language ? ` · ${detail.language.toUpperCase()}` : ""}
                        </p>
                      </div>
                      <PriorityBadge priority={detail.highest_priority} />
                    </div>
                    {(detail.highest_priority === "critical" || detail.highest_priority === "high") && (
                      <div className="mb-3 flex items-center gap-2 rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        On-call was alerted with priority {detail.highest_priority} (simulated in this demo).
                      </div>
                    )}
                    {detail.summary && <p className="mb-3 text-sm text-slate-300">{detail.summary}</p>}
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">What ParkGrid did</p>
                    <EventTimeline events={detail.events} showRaw={testing} />
                  </Card>

                  <Card>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Conversation</p>
                    {detail.transcript.length === 0 ? (
                      <p className="text-xs text-slate-500">The transcript appears a few seconds after the caller hangs up.</p>
                    ) : (
                      <ol className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                        {detail.transcript.map((turn, i) => (
                          <li key={i} className={clsx("flex", turn.role === "agent" ? "justify-start" : "justify-end")}>
                            <div
                              className={clsx(
                                "max-w-[85%] rounded-xl px-3 py-2 text-sm",
                                turn.role === "agent" ? "bg-electric-500/10 text-slate-100" : "bg-white/[0.06] text-slate-200",
                              )}
                            >
                              <p className="mb-0.5 text-[11px] text-slate-400">{turn.role === "agent" ? "Attendant" : "Caller"}</p>
                              {turn.message}
                            </div>
                          </li>
                        ))}
                      </ol>
                    )}
                  </Card>

                  {testing && info && (
                    <ScorePanel call={detail} scenarios={info.scenarios} orgId={orgId} onSaved={onScored} />
                  )}
                </>
              )}
            </div>
          </div>
        </>
      )}

      {tab === "results" && (
        <Card>
          <CardHeader
            title="Test suite results"
            subtitle={info?.suite_source ?? "30 scenarios"}
          />
          <ResultsTable
            rows={results}
            onOpenCall={(id) => {
              followNewest.current = false;
              setSelectedId(id);
              setTab("calls");
            }}
          />
        </Card>
      )}

      {tab === "setup" && (
        <Card>
          <CardHeader
            title="ElevenLabs agent setup"
            subtitle="Generated from site.json. Paste each block into the agent; see docs/VOICE_DEMO_SETUP.md."
          />
          {agentError != null && <ErrorNotice error={agentError} compact className="mb-3" />}
          {agentConfig && (
            <div className="space-y-4">
              <CopyBlock label="First message" value={agentConfig.first_message} mono={false} />
              <CopyBlock
                label="Dynamic variable defaults"
                value={Object.entries(agentConfig.dynamic_variable_defaults).map(([k, v]) => `${k} = ${v}`).join("\n")}
              />
              <CopyBlock label="System prompt" value={agentConfig.system_prompt} />
              <CopyBlock label={`Webhook tools (${agentConfig.tools.length}, JSON)`} value={JSON.stringify(agentConfig.tools, null, 2)} />
              <CopyBlock label="Conversation initiation webhook URL" value={agentConfig.initiation_webhook_url} />
              <CopyBlock label="Post-call webhook URL" value={agentConfig.post_call_webhook_url} />
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
