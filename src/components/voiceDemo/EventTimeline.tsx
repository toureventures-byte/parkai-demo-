import clsx from "clsx";
import type { DemoEvent } from "../../lib/voiceDemoTypes";
import { Badge } from "../ui/Badge";

const TOOL_LABEL: Record<string, string> = {
  lookup_ticket: "Ticket lookup",
  lookup_monthly: "Monthly roster",
  check_access_list: "Access list",
  send_pay_link: "Pay link",
  open_gate: "Gate",
  apply_validation: "Validation",
  notify_oncall: "On-call alert",
  transfer_to_human: "Transfer",
  log_incident: "Incident log",
};

type Tone = "success" | "warning" | "critical" | "electric" | "neutral";

function str(value: unknown): string {
  return value == null ? "" : String(value);
}

function money(value: unknown): string {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? `$${n.toFixed(2)}` : "";
}

/** One readable line per tool call, from what ParkGrid answered. */
function describeEvent(e: DemoEvent): { text: string; tone: Tone; badge: string } {
  const r = e.result;
  if (r.ok === false) return { text: str(r.error), tone: "critical", badge: "Bad request" };
  switch (e.tool) {
    case "lookup_ticket":
      return r.found
        ? {
            text: `Ticket ${str(r.ticket_number)} · ${str(r.plate)} · entered ${str(r.entered_at)} · due ${money(r.amount_due_usd)}`,
            tone: r.payment_status === "paid" ? "success" : "neutral",
            badge: str(r.payment_status).replace(/_/g, " "),
          }
        : { text: `No match for "${str(r.searched)}" · lost ticket fee ${money(r.lost_ticket_fee_usd)}`, tone: "neutral", badge: "not found" };
    case "lookup_monthly":
      return r.found
        ? {
            text: `${str(r.name)} · balance ${money(r.balance_usd)} · matched on ${(r.matched_on as string[] | undefined)?.join(" + ") ?? ""}`,
            tone: r.status === "active" ? "success" : "warning",
            badge: str(r.status).replace("_", " "),
          }
        : { text: "Not on the monthly roster", tone: "neutral", badge: "not found" };
    case "check_access_list":
      return r.match
        ? { text: `Match: ${str(r.guest || r.reservation || r.company || r.unit)}`, tone: "success", badge: "match" }
        : { text: str(r.problem || r.note || "No match").replace(/_/g, " "), tone: "warning", badge: "no match" };
    case "send_pay_link":
      return r.sent
        ? { text: `${str(r.for)} ${money(r.amount_usd)} texted to ${str(r.to)}`.trim(), tone: "electric", badge: "sent" }
        : { text: str(r.reason).replace(/_/g, " "), tone: "neutral", badge: "not sent" };
    case "open_gate":
      if (r.opened) return { text: `${str(r.lane)} · reason ${str(r.reason_code)}`, tone: "success", badge: r.simulated ? "opening (simulated)" : "opening" };
      if (r.status === "no_response") return { text: `${str(r.lane)} did not respond. ${str(r.next_step)}`, tone: "warning", badge: "no response" };
      return { text: str(r.why), tone: "critical", badge: "refused" };
    case "apply_validation":
      return r.applied
        ? { text: `${str(r.tenant_credited)} credited · due ${money(r.amount_due_usd)}`, tone: "success", badge: "applied" }
        : { text: str(r.why), tone: "critical", badge: "refused" };
    case "notify_oncall":
      return {
        text: `${(r.who as string[] | undefined)?.join(", ") ?? ""} · ${str(r.how)}`,
        tone: r.priority === "critical" || r.priority === "high" ? "critical" : "warning",
        badge: str(r.priority),
      };
    case "transfer_to_human":
      return { text: str(r.target), tone: "electric", badge: r.transfer ? "transfer" : "callback" };
    case "log_incident":
      return { text: `${str(r.type).replace(/_/g, " ")} · ref ${str(r.reference)}`, tone: "neutral", badge: "logged" };
    default:
      return { text: e.outcome, tone: "neutral", badge: e.outcome };
  }
}

/** What ParkGrid did during the call, in order: each tool call the agent made and the answer. */
export function EventTimeline({ events, showRaw = false }: { events: DemoEvent[]; showRaw?: boolean }) {
  if (events.length === 0) {
    return <p className="text-xs text-slate-500">Nothing yet: the attendant is still listening.</p>;
  }
  return (
    <ol className="space-y-2">
      {events.map((e, i) => {
        const d = describeEvent(e);
        return (
          <li key={`${e.created_at}-${i}`} className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-300">
                  {TOOL_LABEL[e.tool] ?? e.tool}
                  <span className="ml-2 font-normal text-slate-500">
                    {new Date(e.created_at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit" })}
                  </span>
                </p>
                <p className={clsx("mt-0.5 text-sm", d.tone === "critical" ? "text-rose-200" : "text-slate-100")}>{d.text}</p>
              </div>
              <Badge tone={d.tone} className="shrink-0 capitalize">
                {d.badge}
              </Badge>
            </div>
            {showRaw && <details className="mt-1">
              <summary className="cursor-pointer text-[11px] text-slate-500 hover:text-slate-300">Raw data</summary>
              <pre className="mt-1 max-h-48 overflow-auto rounded bg-black/30 p-2 font-mono text-[11px] text-slate-300">
                {JSON.stringify({ args: e.args, result: e.result }, null, 2)}
              </pre>
            </details>}
          </li>
        );
      })}
    </ol>
  );
}
