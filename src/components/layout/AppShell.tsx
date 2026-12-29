import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, Outlet, useSearchParams } from "react-router-dom";
import { Sidebar, MobileBottomNav } from "./Sidebar";
import { Topbar } from "./Topbar";
import { FacilityContext } from "./facilityContext";
import { useAuth } from "../../context/AuthContext";
import { fetchFacilities, fetchVoiceDemoInfo, type BackendFacility } from "../../lib/backendApi";

/** Coque applicative responsive : sidebar desktop, topbar globale et barre mobile fixe. */
export function AppShell() {
  const { isAuthenticated, ready, mode, activeOrgId } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [facilities, setFacilities] = useState<BackendFacility[]>([]);
  const [facilitiesLoading, setFacilitiesLoading] = useState(mode === "django");
  const [facilitiesError, setFacilitiesError] = useState<unknown>(null);
  const [reloadTick, setReloadTick] = useState(0);
  // Organization confirmed by the server as allowed to open the Voice AI demo.
  const [demoOrgId, setDemoOrgId] = useState<string | null>(null);

  const reloadFacilities = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!isAuthenticated || mode !== "django") {
      setFacilities([]);
      setFacilitiesLoading(false);
      setFacilitiesError(null);
      return;
    }

    let cancelled = false;
    setFacilitiesLoading(true);
    setFacilitiesError(null);

    void fetchFacilities(activeOrgId ?? undefined)
      .then((list) => {
        if (cancelled) return;
        setFacilities(list);
      })
      .catch((err) => {
        if (cancelled) return;
        setFacilitiesError(err);
      })
      .finally(() => {
        if (!cancelled) setFacilitiesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, mode, activeOrgId, reloadTick]);

  useEffect(() => {
    if (!isAuthenticated || mode !== "django" || !activeOrgId) return;
    let cancelled = false;
    fetchVoiceDemoInfo(activeOrgId)
      .then(() => {
        if (!cancelled) setDemoOrgId(activeOrgId);
      })
      .catch(() => {
        if (!cancelled) setDemoOrgId(null);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, mode, activeOrgId]);

  const showVoiceDemo = mode === "django" && activeOrgId !== null && demoOrgId === activeOrgId;

  const urlFacilityId = searchParams.get("facility") ?? "";

  const selectedFacility = useMemo(() => {
    if (!facilities.length) return null;
    if (urlFacilityId) {
      const matched = facilities.find((f) => f.id === urlFacilityId);
      if (matched) return matched;
    }
    return facilities.find((f) => f.is_active) ?? facilities[0];
  }, [facilities, urlFacilityId]);

  const selectedFacilityId = selectedFacility?.id ?? "";

  // Synchronise ?facility= des que la propriete active est connue si l'URL est absente ou obsolete.
  useEffect(() => {
    if (!selectedFacilityId) return;
    if (urlFacilityId === selectedFacilityId) return;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("facility", selectedFacilityId);
        return next;
      },
      { replace: true },
    );
  }, [selectedFacilityId, urlFacilityId, setSearchParams]);

  const setSelectedFacilityId = useCallback(
    (facilityId: string) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (facilityId) {
            next.set("facility", facilityId);
          } else {
            next.delete("facility");
          }
          return next;
        },
        { replace: false },
      );
    },
    [setSearchParams],
  );

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-navy-900 text-sm text-slate-400">
        Loading workspace...
      </div>
    );
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <FacilityContext.Provider
      value={{
        facilities,
        selectedFacilityId,
        selectedFacility,
        setSelectedFacilityId,
        facilitiesLoading,
        facilitiesError,
        reloadFacilities,
      }}
    >
      <div className="flex min-h-screen bg-navy-900 text-slate-100">
        <Sidebar showVoiceDemo={showVoiceDemo} />
        <div className="flex min-h-screen min-w-0 flex-1 flex-col">
          <Topbar />
          <main className="flex-1 px-4 py-5 pb-24 md:px-6 md:py-6 lg:px-8 lg:py-8">
            <Outlet />
          </main>
        </div>
        <MobileBottomNav showVoiceDemo={showVoiceDemo} />
      </div>
    </FacilityContext.Provider>
  );
}
