import { useCallback, useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import clsx from "clsx";
import { fetchIntercomCalls } from "../../lib/backendApi";
import {
  INTERCOM_DECISIONS,
  INTERCOM_MOTIFS,
  LANGUAGE_LABELS,
  formatDurationClock,
  formatFacilityTimestamp,
  formatMotifLabel,
  formatNumberUS,
  formatPhoneDisplay,
  getDecisionMeta,
  type IntercomCallsPage,
  type IntercomDateRange,
  type IntercomDecision,
  type IntercomLane,
  type IntercomMotif,
  type IntercomPolicy,
} from "../../lib/intercomTypes";
import { useAuth } from "../../context/AuthContext";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { ErrorNotice } from "../ui/ErrorNotice";
import { CallDetailDrawer } from "./CallDetailDrawer";

const PAGE_SIZE = 25;
const DEFAULT_RANGE: IntercomDateRange = "7d";

/** Vue principale du journal d'appels Voice AI avec KPI du jour, filtres inline et tiroir detail. */
export function CallLogTab({
  facilityId,
  facilityTimezone,
  lanes,
  policy,
  onSwitchToLanes,
}: {
  facilityId: string;
  facilityTimezone: string;
  lanes: IntercomLane[];
  policy: IntercomPolicy | null;
  onSwitchToLanes: () => void;
}) {
  const { activeOrgId } = useAuth();

  const [range, setRange] = useState<IntercomDateRange>(DEFAULT_RANGE);
  const [laneFilter, setLaneFilter] = useState("");
  const [motifFilter, setMotifFilter] = useState<IntercomMotif | "">("");
  const [decisionFilter, setDecisionFilter] = useState<IntercomDecision | "">("");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [page, setPage] = useState(1);

  const [data, setData] = useState<IntercomCallsPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [selectedCallId, setSelectedCallId] = useState<string | null>(null);

  const [prevFacilityId, setPrevFacilityId] = useState(facilityId);
  if (facilityId !== prevFacilityId) {
    setPrevFacilityId(facilityId);
    setPage(1);
    setLaneFilter("");
    setSelectedCallId(null);
  }

  // Temporise la recherche textuelle pour eviter les requetes redondantes a chaque frappe.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    void fetchIntercomCalls(
      facilityId,
      {
        range,
        lane_id: laneFilter || undefined,
        motif: motifFilter || undefined,
        decision: decisionFilter || undefined,
        q: debouncedQuery || undefined,
        page,
        page_size: PAGE_SIZE,
      },
      activeOrgId ?? undefined,
    )
      .then((res) => {
        if (cancelled) return;
        setData(res);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    facilityId,
    activeOrgId,
    range,
    laneFilter,
    motifFilter,
    decisionFilter,
    debouncedQuery,
    page,
    reloadTick,
  ]);

  const hasActiveFilters = useMemo(
    () =>
      range !== DEFAULT_RANGE ||
      laneFilter !== "" ||
      motifFilter !== "" ||
      decisionFilter !== "" ||
      searchInput.trim() !== "",
    [range, laneFilter, motifFilter, decisionFilter, searchInput],
  );

  const resetFilters = useCallback(() => {
    setRange(DEFAULT_RANGE);
    setLaneFilter("");
    setMotifFilter("");
    setDecisionFilter("");
    setSearchInput("");
    setDebouncedQuery("");
    setPage(1);
  }, []);

  const stats = data?.today_stats;
  const opensToday = stats?.opens_today ?? policy?.opens_today ?? 0;
  const dailyCap = stats?.daily_auto_open_cap ?? policy?.daily_auto_open_cap ?? 25;
  const capPct =
    dailyCap > 0
      ? Math.min(100, Math.round((opensToday / dailyCap) * 100))
      : opensToday > 0
      ? 100
      : 0;
  const capBarTone =
    capPct >= 100 ? "bg-rose-400" : capPct >= 80 ? "bg-amber-400" : "bg-electric-400";
  const capReached = dailyCap > 0 && opensToday >= dailyCap;

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const currentPage = data?.page ?? page;
  const pageSize = data?.page_size ?? PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const rangeStart = total === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const rangeEnd = Math.min(total, currentPage * pageSize);

  return (
    <div className="space-y-5">
      {/* Bandeau de 4 KPI du jour avec hauteur fixe pour limiter le CLS */}
      {loading && !data ? (
        <div
          aria-label="Loading daily intercom metrics"
          className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-4 lg:grid-cols-4"
        >
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-[108px] animate-pulse rounded-xl border border-white/[0.06] bg-navy-800/60 p-4"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-4 lg:grid-cols-4">
          <Card className="p-4">
            <p className="text-xs font-medium text-slate-400">Today's auto-opens</p>
            <p className="mt-1.5 text-2xl font-semibold text-white tabular-nums">
              {formatNumberUS(opensToday)} / {formatNumberUS(dailyCap)}
            </p>
            <div
              aria-hidden="true"
              className="mt-2.5 h-1.5 w-full overflow-hidden rounded-sm bg-navy-700"
            >
              <div
                className={clsx("h-full transition-[width] duration-150", capBarTone)}
                style={{ width: `${capPct}%` }}
              />
            </div>
            <p className="mt-2 truncate text-xs text-slate-400">
              {capReached
                ? "Cap reached - calls transfer to team"
                : `Resets 00:00 ${facilityTimezone}`}
            </p>
          </Card>

          <Card className="p-4">
            <p className="text-xs font-medium text-slate-400">Autonomous resolution</p>
            <p className="mt-1.5 text-2xl font-semibold text-white tabular-nums">
              {stats && stats.autonomous_resolution_rate !== null
                ? `${stats.autonomous_resolution_rate.toFixed(1)}%`
                : "-"}
            </p>
            <p className="mt-2 text-xs text-slate-400 tabular-nums">
              {stats && stats.eligible_calls_today > 0
                ? `${formatNumberUS(stats.opens_today)} of ${formatNumberUS(stats.eligible_calls_today)} eligible calls`
                : "No calls today"}
            </p>
          </Card>

          <Card className="p-4">
            <p className="text-xs font-medium text-slate-400">Human transfers</p>
            <p className="mt-1.5 text-2xl font-semibold text-white tabular-nums">
              {stats ? formatNumberUS(stats.human_transfers_today) : "0"}
            </p>
            <p className="mt-2 text-xs text-slate-400">Requested agent or policy limit</p>
          </Card>

          <Card className="p-4">
            <p className="text-xs font-medium text-slate-400">Gate response (p95)</p>
            <p className="mt-1.5 text-2xl font-semibold text-white tabular-nums">
              {stats && stats.parcs_p95_latency_ms !== null
                ? `${formatNumberUS(stats.parcs_p95_latency_ms)} ms`
                : "-"}
            </p>
            <p
              className={clsx(
                "mt-2 text-xs tabular-nums",
                stats && stats.hardware_errors_today > 0 ? "text-rose-300" : "text-slate-400",
              )}
            >
              {stats
                ? `${formatNumberUS(stats.hardware_errors_today)} hardware error${
                    stats.hardware_errors_today === 1 ? "" : "s"
                  } today`
                : "0 hardware errors today"}
            </p>
          </Card>
        </div>
      )}

      {/* Card unifiee filtres + tableau (TR-127 : zero double carte, zero zebrage) */}
      <Card padded={false} className="overflow-hidden">
        <div className="border-b border-white/[0.06] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-baseline gap-2.5">
              <h2 className="text-sm font-semibold text-white">Recent calls</h2>
              <span className="text-xs text-slate-400 tabular-nums">
                {formatNumberUS(total)} call{total === 1 ? "" : "s"}
              </span>
            </div>
            {hasActiveFilters && (
              <Button type="button" variant="ghost" size="sm" onClick={resetFilters}>
                Reset
              </Button>
            )}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <div className="relative col-span-2 sm:w-64">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                aria-label="Search calls"
                placeholder="Search caller, lane, or reference..."
                className="min-h-[40px] w-full rounded-md border border-white/10 bg-navy-900 pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-electric-400 focus:outline-none sm:text-sm"
              />
            </div>

            <select
              aria-label="Date range"
              value={range}
              onChange={(e) => {
                setRange(e.target.value as IntercomDateRange);
                setPage(1);
              }}
              className="min-h-[40px] rounded-md border border-white/10 bg-navy-900 px-3 py-1.5 text-xs text-slate-200 focus:border-electric-400 focus:outline-none sm:text-sm"
            >
              <option value="today">Today</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
            </select>

            <select
              aria-label="Filter by lane"
              value={laneFilter}
              onChange={(e) => {
                setLaneFilter(e.target.value);
                setPage(1);
              }}
              className="min-h-[40px] rounded-md border border-white/10 bg-navy-900 px-3 py-1.5 text-xs text-slate-200 focus:border-electric-400 focus:outline-none sm:text-sm"
            >
              <option value="">All lanes</option>
              {lanes.map((lane) => (
                <option key={lane.id} value={lane.id}>
                  {lane.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by reason"
              value={motifFilter}
              onChange={(e) => {
                setMotifFilter(e.target.value as IntercomMotif | "");
                setPage(1);
              }}
              className="min-h-[40px] rounded-md border border-white/10 bg-navy-900 px-3 py-1.5 text-xs text-slate-200 focus:border-electric-400 focus:outline-none sm:text-sm"
            >
              <option value="">All reasons</option>
              {INTERCOM_MOTIFS.map((motif) => (
                <option key={motif} value={motif}>
                  {formatMotifLabel(motif)}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by decision"
              value={decisionFilter}
              onChange={(e) => {
                setDecisionFilter(e.target.value as IntercomDecision | "");
                setPage(1);
              }}
              className="min-h-[40px] rounded-md border border-white/10 bg-navy-900 px-3 py-1.5 text-xs text-slate-200 focus:border-electric-400 focus:outline-none sm:text-sm"
            >
              <option value="">All decisions</option>
              {INTERCOM_DECISIONS.map((decision) => (
                <option key={decision} value={decision}>
                  {getDecisionMeta(decision).label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="divide-y divide-white/[0.05] px-4 sm:px-5" aria-label="Loading call log">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="flex h-14 items-center gap-4 py-3 animate-pulse">
                <div className="h-4 w-36 rounded bg-white/[0.06]" />
                <div className="h-4 w-28 rounded bg-white/[0.05]" />
                <div className="hidden h-4 w-24 rounded bg-white/[0.05] sm:block" />
                <div className="ml-auto h-6 w-20 rounded-md bg-white/[0.06]" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="p-4 sm:p-5">
            <ErrorNotice
              error={error}
              title="Could not load call history"
              onRetry={() => setReloadTick((t) => t + 1)}
            />
          </div>
        ) : items.length === 0 ? (
          <div className="px-5 py-10 text-center">
            {hasActiveFilters ? (
              <>
                <p className="text-sm text-slate-300">No calls match your current filters.</p>
                <div className="mt-4">
                  <Button type="button" variant="secondary" size="sm" onClick={resetFilters}>
                    Clear filters
                  </Button>
                </div>
              </>
            ) : (
              <>
                <p className="mx-auto max-w-md text-sm text-slate-300">
                  No intercom calls recorded yet for this property. Once a lane is active, calls
                  appear here automatically.
                </p>
                <div className="mt-4">
                  <Button type="button" variant="secondary" size="sm" onClick={onSwitchToLanes}>
                    Review lane setup
                  </Button>
                </div>
              </>
            )}
          </div>
        ) : (
          <>
            {/* Tableau Desktop : 6 colonnes max sur 2 niveaux, zero zebrage */}
            <div className="hidden lg:block">
              <table className="w-full table-fixed border-collapse text-left">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <th className="w-[24%] px-5 py-3">Time &amp; lane</th>
                    <th className="w-[21%] px-4 py-3">Caller</th>
                    <th className="w-[16%] px-4 py-3">Reason</th>
                    <th className="w-[17%] px-4 py-3">Decision</th>
                    <th className="w-[12%] px-4 py-3 text-right">Duration</th>
                    <th className="w-[10%] px-5 py-3 text-right">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {items.map((call) => {
                    const meta = getDecisionMeta(call.decision);
                    return (
                      <tr
                        key={call.id}
                        onClick={() => setSelectedCallId(call.id)}
                        className="cursor-pointer transition-colors hover:bg-white/[0.03]"
                      >
                        <td className="px-5 py-3.5 align-top">
                          <p className="text-sm font-medium text-white tabular-nums">
                            {formatFacilityTimestamp(call.started_at, facilityTimezone)}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-slate-400">
                            {call.lane_name || "Unknown lane"}
                            {call.lane_code ? ` (${call.lane_code})` : ""}
                          </p>
                        </td>

                        <td className="px-4 py-3.5 align-top">
                          <p className="text-sm text-slate-100 tabular-nums whitespace-nowrap">
                            {formatPhoneDisplay(call.caller_number)}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-400">
                            {LANGUAGE_LABELS[call.language] ?? "English"}
                          </p>
                        </td>

                        <td className="px-4 py-3.5 align-top">
                          <p className="truncate text-sm text-slate-200">
                            {formatMotifLabel(call.motif)}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">-</p>
                        </td>

                        <td className="px-4 py-3.5 align-top">
                          <Badge tone={meta.tone} dot>
                            {meta.label}
                          </Badge>
                          <p className="mt-1 truncate text-xs text-slate-400 tabular-nums">
                            {call.parcs_reference_id ? `Ref #${call.parcs_reference_id}` : "-"}
                          </p>
                        </td>

                        <td className="px-4 py-3.5 text-right align-top">
                          <p className="text-sm text-slate-100 tabular-nums">
                            {formatDurationClock(call.duration_seconds)}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
                            {call.parcs_latency_ms !== null
                              ? `${formatNumberUS(call.parcs_latency_ms)} ms gate`
                              : "-"}
                          </p>
                        </td>

                        <td className="px-5 py-3.5 text-right align-middle">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedCallId(call.id);
                            }}
                          >
                            Inspect
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Liste empilee Mobile/Tablet (< 1024px) : zero scroll horizontal */}
            <div className="divide-y divide-white/[0.06] lg:hidden">
              {items.map((call) => {
                const meta = getDecisionMeta(call.decision);
                return (
                  <div key={call.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white tabular-nums">
                          {formatFacilityTimestamp(call.started_at, facilityTimezone)}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-400">
                          {call.lane_name || "Unknown lane"}
                          {call.lane_code ? ` (${call.lane_code})` : ""}
                        </p>
                      </div>
                      <Badge tone={meta.tone} dot>
                        {meta.label}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <p className="text-slate-400">Caller</p>
                        <p className="mt-0.5 text-slate-100 tabular-nums">
                          {formatPhoneDisplay(call.caller_number)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400">Reason</p>
                        <p className="mt-0.5 text-slate-100">{formatMotifLabel(call.motif)}</p>
                      </div>
                      <div>
                        <p className="text-slate-400">Duration</p>
                        <p className="mt-0.5 text-slate-100 tabular-nums">
                          {formatDurationClock(call.duration_seconds)}
                          {call.parcs_latency_ms !== null
                            ? ` (${formatNumberUS(call.parcs_latency_ms)} ms)`
                            : ""}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400">Language</p>
                        <p className="mt-0.5 text-slate-100">
                          {LANGUAGE_LABELS[call.language] ?? "English"}
                        </p>
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setSelectedCallId(call.id)}
                      className="min-h-[44px] w-full"
                    >
                      Inspect
                    </Button>
                  </div>
                );
              })}
            </div>

            {/* Pagination serveur bornee a 25 lignes par page */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] px-4 py-3 sm:px-5">
              <p className="text-xs text-slate-400 tabular-nums">
                Showing {formatNumberUS(rangeStart)}-{formatNumberUS(rangeEnd)} of{" "}
                {formatNumberUS(total)}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="min-h-[40px]"
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="min-h-[40px]"
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>

      <CallDetailDrawer
        facilityId={facilityId}
        facilityTimezone={facilityTimezone}
        callId={selectedCallId}
        onClose={() => setSelectedCallId(null)}
      />
    </div>
  );
}
