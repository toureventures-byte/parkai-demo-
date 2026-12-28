import type { DemoResultRow } from "../../lib/voiceDemoTypes";
import { Badge } from "../ui/Badge";

const RESULT_TONE = { pass: "success", fail: "critical", not_run: "neutral" } as const;
const RESULT_LABEL = { pass: "Pass", fail: "Fail", not_run: "Not run" } as const;
const PRIORITY_TONE = { critical: "critical", high: "warning", medium: "electric", low: "neutral", "": "neutral" } as const;

/** The results log of the 30-scenario test suite: latest score per scenario. */
export function ResultsTable({ rows, onOpenCall }: { rows: DemoResultRow[]; onOpenCall: (callId: number) => void }) {
  const groups = Array.from(new Set(rows.map((r) => r.group)));
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead>
          <tr className="border-b border-white/[0.06] text-[11px] uppercase tracking-wider text-slate-500">
            <th className="py-2 pr-3 font-medium">#</th>
            <th className="py-2 pr-3 font-medium">Scenario</th>
            <th className="py-2 pr-3 font-medium">Priority</th>
            <th className="py-2 pr-3 font-medium">Result</th>
            <th className="py-2 pr-3 font-medium">Score</th>
            <th className="py-2 pr-3 font-medium">Runs</th>
            <th className="py-2 pr-3 font-medium">Notes</th>
          </tr>
        </thead>
        {groups.map((group) => (
          <tbody key={group}>
            <tr>
              <td colSpan={7} className="pb-1 pt-4 text-xs font-semibold text-electric-300">
                {group}
              </td>
            </tr>
            {rows
              .filter((r) => r.group === group)
              .map((r) => (
                <tr key={r.number} className="border-b border-white/[0.04] align-top">
                  <td className="py-2 pr-3 text-slate-500">{r.number}</td>
                  <td className="py-2 pr-3">
                    {r.call_id ? (
                      <button
                        type="button"
                        onClick={() => onOpenCall(r.call_id as number)}
                        className="text-left text-white underline-offset-2 hover:underline"
                      >
                        {r.title}
                      </button>
                    ) : (
                      <span className="text-white">{r.title}</span>
                    )}
                    <p className="mt-0.5 text-[11px] text-slate-500">{r.pass_test}</p>
                  </td>
                  <td className="py-2 pr-3">
                    {r.priority && <Badge tone={PRIORITY_TONE[r.priority]} className="capitalize">{r.priority}</Badge>}
                  </td>
                  <td className="py-2 pr-3">
                    <Badge tone={RESULT_TONE[r.result]}>{RESULT_LABEL[r.result]}</Badge>
                  </td>
                  <td className="py-2 pr-3 text-slate-200">{r.score != null ? `${r.score}/4` : ""}</td>
                  <td className="py-2 pr-3 text-slate-400">{r.runs || ""}</td>
                  <td className="max-w-[260px] py-2 pr-3 text-xs text-slate-400">{r.notes}</td>
                </tr>
              ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}
