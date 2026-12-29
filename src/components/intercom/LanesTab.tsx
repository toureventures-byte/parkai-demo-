import { useState } from "react";
import clsx from "clsx";
import { updateIntercomLane } from "../../lib/backendApi";
import {
  DIRECTION_LABELS,
  formatParcsProvider,
  formatPhoneDisplay,
  type IntercomLane,
} from "../../lib/intercomTypes";
import { useAuth } from "../../context/AuthContext";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { ErrorNotice } from "../ui/ErrorNotice";
import { LaneFormModal } from "./LaneFormModal";

/** Onglet de gestion des voies Intercom, routages SIP et controleurs PARCS. */
export function LanesTab({
  facilityId,
  lanes,
  loading,
  error,
  onRetry,
  onLanesChange,
}: {
  facilityId: string;
  lanes: IntercomLane[];
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  onLanesChange: (nextLanes: IntercomLane[]) => void;
}) {
  const { canEditIntercom, activeOrgId } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingLane, setEditingLane] = useState<IntercomLane | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [toggleError, setToggleError] = useState<unknown>(null);

  const openAddModal = () => {
    setEditingLane(null);
    setModalOpen(true);
  };

  const openEditModal = (lane: IntercomLane) => {
    setEditingLane(lane);
    setModalOpen(true);
  };

  const handleToggleActive = async (lane: IntercomLane) => {
    if (!canEditIntercom || togglingId === lane.id) return;
    setTogglingId(lane.id);
    setToggleError(null);
    try {
      const updated = await updateIntercomLane(
        facilityId,
        lane.id,
        { is_active: !lane.is_active },
        activeOrgId ?? undefined,
      );
      onLanesChange(lanes.map((item) => (item.id === updated.id ? updated : item)));
    } catch (err) {
      setToggleError(err);
    } finally {
      setTogglingId(null);
    }
  };

  const handleSaved = (saved: IntercomLane) => {
    const exists = lanes.some((item) => item.id === saved.id);
    const next = exists
      ? lanes.map((item) => (item.id === saved.id ? saved : item))
      : [...lanes, saved];
    onLanesChange(next);
    setModalOpen(false);
    setEditingLane(null);
  };

  return (
    <div className="space-y-4">
      {toggleError ? (
        <ErrorNotice error={toggleError} title="Could not update lane status" compact />
      ) : null}

      <Card padded={false} className="overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.06] p-4 sm:p-5">
          <div>
            <h2 className="text-sm font-semibold text-white">Intercom lanes</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Calls from unrecognized or paused numbers never open a gate.
            </p>
          </div>

          {canEditIntercom && (
            <Button type="button" variant="primary" size="sm" onClick={openAddModal}>
              Add lane
            </Button>
          )}
        </div>

        {loading ? (
          <div className="divide-y divide-white/[0.05] px-4 sm:px-5" aria-label="Loading lanes">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="flex h-14 items-center gap-4 py-3 animate-pulse">
                <div className="h-4 w-36 rounded bg-white/[0.06]" />
                <div className="h-4 w-32 rounded bg-white/[0.05]" />
                <div className="ml-auto h-6 w-16 rounded bg-white/[0.06]" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="p-4 sm:p-5">
            <ErrorNotice
              error={error}
              title="Could not load intercom lanes"
              onRetry={onRetry}
            />
          </div>
        ) : lanes.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm text-slate-300">No intercom lanes configured for this property.</p>
            {canEditIntercom && (
              <div className="mt-4">
                <Button type="button" variant="primary" size="sm" onClick={openAddModal}>
                  Add first lane
                </Button>
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Tableau Desktop/Tablet : 5 colonnes sur 2 niveaux, zero zebrage */}
            <div className="hidden md:block">
              <table className="w-full table-fixed border-collapse text-left">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <th className="w-[26%] px-5 py-3">Lane</th>
                    <th className="w-[24%] px-4 py-3">SIP routing</th>
                    <th className="w-[24%] px-4 py-3">Hardware</th>
                    <th className="w-[16%] px-4 py-3">Status</th>
                    <th className="w-[10%] px-5 py-3 text-right">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {lanes.map((lane) => {
                    const isBusy = togglingId === lane.id;
                    return (
                      <tr key={lane.id} className="transition-colors hover:bg-white/[0.03]">
                        <td className="px-5 py-3.5 align-top">
                          <p className="truncate text-sm font-medium text-white">{lane.name}</p>
                          <p className="mt-0.5 truncate text-xs text-slate-400">
                            {lane.lane_code} - {DIRECTION_LABELS[lane.direction] ?? lane.direction}
                          </p>
                        </td>

                        <td className="px-4 py-3.5 align-top">
                          <p className="text-sm text-slate-100 tabular-nums whitespace-nowrap">
                            {formatPhoneDisplay(lane.sip_did)}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
                            {lane.sip_extension ? `Ext. ${lane.sip_extension}` : "Direct DID"}
                          </p>
                        </td>

                        <td className="px-4 py-3.5 align-top">
                          <p className="text-sm text-slate-100">
                            {formatParcsProvider(lane.parcs_provider)}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-slate-400 tabular-nums">
                            Gate ID: {lane.parcs_lane_id}
                          </p>
                        </td>

                        <td className="px-4 py-3.5 align-middle">
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={lane.is_active}
                              aria-label={`Toggle ${lane.name}`}
                              disabled={!canEditIntercom || isBusy}
                              onClick={() => void handleToggleActive(lane)}
                              className={clsx(
                                "relative inline-flex h-6 w-11 shrink-0 after:absolute after:-inset-2.5 after:content-[''] items-center rounded-md border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-electric-400 disabled:cursor-not-allowed disabled:opacity-50",
                                lane.is_active
                                  ? "border-electric-400/50 bg-electric-500/30"
                                  : "border-white/15 bg-navy-700",
                              )}
                            >
                              <span
                                className={clsx(
                                  "inline-block h-4 w-4 rounded-sm bg-white transition-transform duration-150",
                                  lane.is_active ? "translate-x-5" : "translate-x-1",
                                )}
                              />
                            </button>
                            <span
                              className={clsx(
                                "text-xs font-medium",
                                lane.is_active ? "text-emerald-300" : "text-slate-400",
                              )}
                            >
                              {lane.is_active ? "Active" : "Paused"}
                            </span>
                          </div>
                        </td>

                        <td className="px-5 py-3.5 text-right align-middle">
                          {canEditIntercom ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => openEditModal(lane)}
                            >
                              Edit
                            </Button>
                          ) : (
                            <span className="text-xs text-slate-500">View only</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Cartes empilees Mobile (< 768px) */}
            <div className="divide-y divide-white/[0.06] md:hidden">
              {lanes.map((lane) => {
                const isBusy = togglingId === lane.id;
                return (
                  <div key={lane.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-white">{lane.name}</p>
                        <p className="mt-0.5 text-xs text-slate-400">
                          {lane.lane_code} - {DIRECTION_LABELS[lane.direction] ?? lane.direction}
                        </p>
                      </div>
                      <span
                        className={clsx(
                          "rounded-md px-2 py-0.5 text-xs font-medium",
                          lane.is_active
                            ? "bg-emerald-500/10 text-emerald-300 ring-1 ring-inset ring-emerald-500/25"
                            : "bg-slate-500/10 text-slate-300 ring-1 ring-inset ring-slate-500/20",
                        )}
                      >
                        {lane.is_active ? "Active" : "Paused"}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <p className="text-slate-400">SIP routing</p>
                        <p className="mt-0.5 text-slate-100 tabular-nums">
                          {formatPhoneDisplay(lane.sip_did)}
                        </p>
                        <p className="text-slate-400 tabular-nums">
                          {lane.sip_extension ? `Ext. ${lane.sip_extension}` : "Direct DID"}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400">Hardware</p>
                        <p className="mt-0.5 text-slate-100">
                          {formatParcsProvider(lane.parcs_provider)}
                        </p>
                        <p className="truncate text-slate-400 tabular-nums">
                          Gate ID: {lane.parcs_lane_id}
                        </p>
                      </div>
                    </div>

                    {canEditIntercom && (
                      <div className="flex items-center justify-between gap-3 pt-1">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={lane.is_active}
                          aria-label={`Toggle ${lane.name}`}
                          disabled={isBusy}
                          onClick={() => void handleToggleActive(lane)}
                          className="flex min-h-[44px] items-center gap-2.5 text-xs font-medium text-slate-200"
                        >
                          <span
                            className={clsx(
                              "relative inline-flex h-6 w-11 shrink-0 after:absolute after:-inset-2.5 after:content-[''] items-center rounded-md border transition-colors",
                              lane.is_active
                                ? "border-electric-400/50 bg-electric-500/30"
                                : "border-white/15 bg-navy-700",
                            )}
                          >
                            <span
                              className={clsx(
                                "inline-block h-4 w-4 rounded-sm bg-white transition-transform duration-150",
                                lane.is_active ? "translate-x-5" : "translate-x-1",
                              )}
                            />
                          </span>
                          <span>{lane.is_active ? "Accepting calls" : "Paused"}</span>
                        </button>

                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => openEditModal(lane)}
                          className="min-h-[44px] px-4"
                        >
                          Edit
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </Card>

      <LaneFormModal
        isOpen={modalOpen}
        facilityId={facilityId}
        lane={editingLane}
        onClose={() => {
          setModalOpen(false);
          setEditingLane(null);
        }}
        onSaved={handleSaved}
      />
    </div>
  );
}
