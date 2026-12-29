import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, Outlet, useSearchParams } from "react-router-dom";
import { Sidebar, MobileSidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { FacilityContext } from "./facilityContext";
import { Button } from "../ui/Button";
import { useAuth } from "../../context/AuthContext";
import { useData } from "../../context/DataContext";
import { listProperties } from "../../lib/properties";
import { fetchFacilities, fetchVoiceDemoInfo, type BackendFacility } from "../../lib/backendApi";

/** Coque applicative responsive : sidebar desktop, topbar globale et menu lateral sur mobile. */
export function AppShell() {
  const {
    isAuthenticated,
    mode,
    activeOrgId,
    activeOrganization,
    canEditIntercom,
    organizations,
    organizationName,
    switchOrganization,
    email,
    logout,
  } = useAuth();
  const { reports, filesStatus, monthlyStatus } = useData();
  const [searchParams, setSearchParams] = useSearchParams();
  const [facilities, setFacilities] = useState<BackendFacility[]>([]);
  const [facilitiesLoading, setFacilitiesLoading] = useState(mode === "django");
  const [facilitiesError, setFacilitiesError] = useState<unknown>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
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

  const properties = useMemo(() => listProperties(facilities, reports.map((r) => r.property)), [facilities, reports]);
  const urlKey = searchParams.get("facility") ?? "";
  // Links without a property keep the last one chosen.
  const [lastKey, setLastKey] = useState("");
  const loaded = !facilitiesLoading && filesStatus !== "loading" && monthlyStatus !== "loading";

  const selectedProperty = useMemo(() => {
    const byKey = (key: string) => (key ? properties.find((p) => p.key === key) : undefined);
    return byKey(urlKey) ?? byKey(lastKey) ?? properties.find((p) => p.dataName) ?? properties[0] ?? null;
  }, [properties, urlKey, lastKey]);
  const selectedKey = selectedProperty?.key ?? "";
  const selectedFacility = selectedProperty?.facility ?? null;

  // Puts the property in the address once everything is known, so the page can be shared or reloaded.
  useEffect(() => {
    if (!loaded || !selectedKey) return;
    setLastKey(selectedKey);
    if (urlKey === selectedKey) return;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("facility", selectedKey);
        return next;
      },
      { replace: true },
    );
  }, [loaded, selectedKey, urlKey, setSearchParams]);

  const selectProperty = useCallback(
    (key: string) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set("facility", key);
        return next;
      });
    },
    [setSearchParams],
  );

  const linkTo = useCallback(
    (path: string, dataName: string) => {
      const key = properties.find((p) => p.dataName === dataName)?.key ?? `file:${dataName}`;
      return `${path}?facility=${encodeURIComponent(key)}`;
    },
    [properties],
  );

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (organizations && organizations.length === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-navy-900 px-4">
        <div className="max-w-sm text-center">
          <img src="/parkgrid-mark.png" alt="ParkGrid" className="mx-auto h-10 w-10 object-contain" />
          <h1 className="mt-4 text-xl font-semibold text-white">You are not in an organization</h1>
          <p className="mt-2 text-sm text-slate-400">Ask an owner to invite {email}, then open the link in the email.</p>
          <Button variant="secondary" className="mt-6" onClick={() => void logout()}>Sign out</Button>
        </div>
      </div>
    );
  }

  if (organizations?.find((o) => o.organization_id === activeOrgId)?.paused) {
    const open = organizations.filter((o) => !o.paused);
    return (
      <div className="flex min-h-screen items-center justify-center bg-navy-900 px-4">
        <div className="max-w-sm text-center">
          <img src="/parkgrid-mark.png" alt="ParkGrid" className="mx-auto h-10 w-10 object-contain" />
          <h1 className="mt-4 text-xl font-semibold text-white">{organizationName} is paused</h1>
          <p className="mt-2 text-sm text-slate-400">
            Your data is safe. To open it again, write to{" "}
            <a href="mailto:support@getparkgrid.com" className="text-electric-300 hover:text-electric-200">support@getparkgrid.com</a>.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {open.map((o) => <Button key={o.organization_id} onClick={() => void switchOrganization(o.organization_id)}>Open {o.organization_name}</Button>)}
            <Button variant="secondary" onClick={() => void logout()}>Sign out</Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <FacilityContext.Provider
      value={{
        facilities,
        properties,
        selectedProperty,
        selectProperty,
        linkTo,
        selectedFacilityId: selectedFacility?.id ?? "",
        selectedFacility,
        facilitiesLoading,
        facilitiesError,
        reloadFacilities,
      }}
    >
      <div className="flex min-h-screen bg-navy-900 text-slate-100">
        <Sidebar
          showVoiceDemo={showVoiceDemo}
          showSettings={canEditIntercom}
          activeOrganization={activeOrganization}
        />
        <div className="flex min-h-screen min-w-0 flex-1 flex-col">
          <Topbar menuOpen={menuOpen} onOpenMenu={() => setMenuOpen(true)} />
          <main className="flex-1 px-4 py-5 md:px-6 md:py-6 lg:px-8 lg:py-8">
            <Outlet />
          </main>
        </div>
        <MobileSidebar
          open={menuOpen}
          onClose={closeMenu}
          showVoiceDemo={showVoiceDemo}
          showSettings={canEditIntercom}
          activeOrganization={activeOrganization}
        />
      </div>
    </FacilityContext.Provider>
  );
}
