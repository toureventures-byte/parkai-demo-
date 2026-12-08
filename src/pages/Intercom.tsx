import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import clsx from "clsx";
import { fetchIntercomLanes, fetchIntercomPolicy } from "../lib/backendApi";
import type { IntercomLane, IntercomPolicy } from "../lib/intercomTypes";
import { useAuth } from "../context/AuthContext";
import { useFacility } from "../components/layout/facilityContext";
import { Badge } from "../components/ui/Badge";
import { Card } from "../components/ui/Card";
import { ErrorNotice } from "../components/ui/ErrorNotice";
import { PageHeader } from "../components/ui/PageHeader";
import { CallLogTab } from "../components/intercom/CallLogTab";
import { LanesTab } from "../components/intercom/LanesTab";
import { PolicyTab } from "../components/intercom/PolicyTab";

type IntercomTabKey = "calls" | "lanes" | "policy";

const TABS: Array<{ key: IntercomTabKey; label: string }> = [
  { key: "calls", label: "Call log" },
  { key: "lanes", label: "Lanes & routing" },
  { key: "policy", label: "Policy & limits" },
];

function parseTabParam(raw: string | null): IntercomTabKey {
  if (raw === "lanes" || raw === "policy" || raw === "calls") return raw;
  return "calls";
}

/** Page principale Voice AI Intercom (/app/intercom) avec onglets Call log, Lanes et Policy. */
export default function Intercom() {
  const { mode, canEditIntercom, activeOrgId } = useAuth();
  const {
    facilities,
    selectedFacilityId,
    selectedFacility,
    setSelectedFacilityId,
    facilitiesLoading,
    facilitiesError,
    reloadFacilities,
  } = useFacility();
  const [searchParams, setSearchParams] = useSearchParams();

  const activeTab = parseTabParam(searchParams.get("tab"));

  const [policy, setPolicy] = useState<IntercomPolicy | null>(null);
  const [policyLoading, setPolicyLoading] = useState(false);
  const [policyError, setPolicyError] = useState<unknown>(null);

  const [lanes, setLanes] = useState<IntercomLane[]>([]);
  const [lanesLoading, setLanesLoading] = useState(false);
  const [lanesError, setLanesError] = useState<unknown>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const switchTab = useCallback(
    (tab: IntercomTabKey) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set("tab", tab);
          return next;
        },
        { replace: false },
      );
    },
    [setSearchParams],
  );

  // Charge la politique et les voies pour la propriete selectionnee.
  useEffect(() => {
    if (mode !== "django" || !selectedFacilityId) {
      setPolicy(null);
      setLanes([]);
      return;
    }

    let cancelled = false;
    setPolicyLoading(true);
    setPolicyError(null);
    setLanesLoading(true);
    setLanesError(null);

    void fetchIntercomPolicy(selectedFacilityId, activeOrgId ?? undefined)
      .then((res) => {
        if (!cancelled) setPolicy(res);
      })
      .catch((err) => {
        if (!cancelled) setPolicyError(err);
      })
      .finally(() => {
        if (!cancelled) setPolicyLoading(false);
      });

    void fetchIntercomLanes(selectedFacilityId, activeOrgId ?? undefined)
      .then((res) => {
        if (!cancelled) setLanes(res);
      })
      .catch((err) => {
        if (!cancelled) setLanesError(err);
      })
      .finally(() => {
        if (!cancelled) setLanesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [mode, selectedFacilityId, activeOrgId, reloadTick]);

  const reloadAll = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  if (facilitiesLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-6" aria-label="Loading intercom settings">
        <div className="h-16 w-72 animate-pulse rounded-lg bg-white/[0.05]" />
        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-[104px] animate-pulse rounded-xl border border-white/[0.06] bg-navy-800/60"
            />
          ))}
        </div>
        <div className="space-y-2 rounded-xl border border-white/[0.06] bg-navy-800/60 p-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-14 animate-pulse rounded bg-white/[0.04]" />
          ))}
        </div>
      </div>
    );
  }

  if (facilitiesError) {
    return (
      <div className="mx-auto max-w-4xl">
        <ErrorNotice
          error={facilitiesError}
          title="Unable to load intercom settings"
          message="Unable to load intercom settings. Check your connection and try again."
          onRetry={reloadFacilities}
        />
      </div>
    );
  }

  if (mode !== "django" || facilities.length === 0 || !selectedFacility) {
    return (
      <div className="mx-auto max-w-3xl">
        <PageHeader
          eyebrow="Voice AI Intercom"
          title="Automated gate answering"
          description="Connect a backend property to manage SIP lanes, answering policies, and call logs."
        />
        <Card>
          <p className="text-sm text-slate-300">
            No properties configured yet. Add a property or contact your administrator.
          </p>
        </Card>
      </div>
    );
  }

  const serviceStatusBadge = policyLoading && !policy ? null : policy?.is_enabled ? (
    <Badge tone="success" dot>
      Service active
    </Badge>
  ) : (
    <Badge tone="warning" dot>
      Service paused
    </Badge>
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="space-y-4">
        <PageHeader
          eyebrow="Voice AI Intercom"
          title={selectedFacility.name}
          description={`Timezone: ${selectedFacility.timezone}`}
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              {serviceStatusBadge}

              {facilities.length > 1 && (
                <select
                  aria-label="Switch property"
                  value={selectedFacilityId}
                  onChange={(e) => setSelectedFacilityId(e.target.value)}
                  className="min-h-[40px] max-w-[220px] truncate rounded-md border border-white/10 bg-navy-800 px-3 py-1.5 text-xs font-medium text-white focus:border-electric-400 focus:outline-none md:hidden"
                >
                  {facilities.map((facility) => (
                    <option key={facility.id} value={facility.id}>
                      {facility.name}
                    </option>
                  ))}
                </select>
              )}

              <div
                role="tablist"
                aria-label="Intercom sections"
                className="flex flex-wrap items-center gap-1 rounded-md border border-white/[0.08] bg-navy-950/70 p-1"
              >
                {TABS.map((tab) => {
                  const isActive = activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => switchTab(tab.key)}
                      className={clsx(
                        "min-h-[38px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-electric-400 sm:text-sm",
                        isActive
                          ? "bg-electric-200 text-ink"
                          : "text-slate-300 hover:bg-white/[0.05] hover:text-white",
                      )}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>
          }
        />

        {!canEditIntercom && (activeTab === "lanes" || activeTab === "policy") && (
          <div
            role="status"
            className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-xs text-slate-300"
          >
            View-only access. Contact an Owner or Manager to edit lanes or intercom rules.
          </div>
        )}
      </div>

      {activeTab === "calls" && (
        <CallLogTab
          facilityId={selectedFacility.id}
          facilityTimezone={selectedFacility.timezone}
          lanes={lanes}
          policy={policy}
          onSwitchToLanes={() => switchTab("lanes")}
        />
      )}

      {activeTab === "lanes" && (
        <LanesTab
          facilityId={selectedFacility.id}
          lanes={lanes}
          loading={lanesLoading}
          error={lanesError}
          onRetry={reloadAll}
          onLanesChange={setLanes}
        />
      )}

      {activeTab === "policy" && (
        <PolicyTab
          facilityId={selectedFacility.id}
          facilityTimezone={selectedFacility.timezone}
          policy={policy}
          loading={policyLoading}
          error={policyError}
          onRetry={reloadAll}
          onPolicySaved={setPolicy}
        />
      )}
    </div>
  );
}
