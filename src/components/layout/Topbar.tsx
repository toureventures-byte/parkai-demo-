import { Check, ChevronDown, Menu } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { Avatar } from "../ui/Avatar";
import { Badge } from "../ui/Badge";
import { useData } from "../../context/DataContext";
import { useFacility } from "./facilityContext";

/** En-tete global avec selecteur de propriete synchronise (?facility=), statut et role reel. */
export function Topbar({ menuOpen: navOpen, onOpenMenu }: { menuOpen: boolean; onOpenMenu: () => void }) {
  const { userName, userRole, mode, logout, organizationName, organizations, activeOrgId, switchOrganization } = useAuth();
  const [switchError, setSwitchError] = useState("");
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const { reports } = useData();
  const {
    facilities,
    selectedFacilityId,
    selectedFacility,
    setSelectedFacilityId,
    facilitiesLoading,
    facilitiesError,
  } = useFacility();

  return (
    <header className="sticky top-0 z-20 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] bg-navy-900/90 px-4 py-2.5 backdrop-blur-md md:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open menu"
          aria-expanded={navOpen}
          aria-controls="mobile-menu"
          className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-200 hover:bg-white/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-electric-400 md:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        {mode === "django" ? (
          facilitiesLoading ? (
            <div
              aria-hidden="true"
              className="h-9 w-48 max-w-full animate-pulse rounded-md bg-white/[0.06]"
            />
          ) : facilities.length > 0 ? (
            <div className="flex min-w-0 items-center gap-2.5">
              <label htmlFor="global-facility-select" className="sr-only">
                Active property
              </label>
              <select
                id="global-facility-select"
                value={selectedFacilityId}
                onChange={(e) => setSelectedFacilityId(e.target.value)}
                className="min-h-[38px] w-full max-w-[155px] truncate rounded-md border border-white/10 bg-navy-800 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:border-white/20 focus:border-electric-400 focus:outline-none min-[390px]:max-w-[210px] sm:max-w-[260px] sm:text-sm"
              >
                {facilities.map((facility) => (
                  <option key={facility.id} value={facility.id}>
                    {facility.name} ({facility.timezone})
                  </option>
                ))}
              </select>
              {selectedFacility && (
                <span className="hidden truncate text-xs text-slate-400 tabular-nums lg:inline">
                  {selectedFacility.timezone}
                </span>
              )}
            </div>
          ) : (
            <span className="truncate text-xs text-slate-400">No properties configured</span>
          )
        ) : (
          <span className="truncate text-xs text-slate-400">
            {reports.length
              ? `${reports.length} propert${reports.length > 1 ? "ies" : "y"} loaded`
              : "Operator console"}
          </span>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-3">
        {mode === "django" ? (
          <Badge
            tone={facilitiesError ? "warning" : "success"}
            dot
            className="hidden sm:inline-flex"
          >
            {facilitiesError ? "Connection issue" : "Live console"}
          </Badge>
        ) : (
          <Badge tone="neutral" dot className="hidden sm:inline-flex">
            {reports.length
              ? `${reports.length} propert${reports.length > 1 ? "ies" : "y"} loaded`
              : "No data loaded"}
          </Badge>
        )}

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="flex min-h-[40px] items-center gap-2 rounded-lg py-1 pl-1.5 pr-2 transition-colors hover:bg-white/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-electric-400"
          >
            <Avatar name={userName} size="sm" />
            <div className="hidden text-left leading-tight lg:block">
              <p className="text-xs font-medium text-white">{userName}</p>
              <p className="text-[11px] text-slate-400">{userRole}</p>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>

          {menuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
              <div
                role="menu"
                className="absolute right-0 z-20 mt-2 max-h-[70dvh] w-60 overflow-y-auto rounded-lg border border-white/[0.08] bg-navy-800 shadow-xl"
              >
                <div className="border-b border-white/[0.06] px-3.5 py-2.5 lg:hidden">
                  <p className="truncate text-xs font-medium text-white">{userName}</p>
                  <p className="text-[11px] text-slate-400">{userRole}</p>
                </div>
                {organizations && organizations.length > 1 ? (
                  <div className="border-b border-white/[0.06] py-1.5">
                    <p className="px-3.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Organization</p>
                    {organizations.map((o) => (
                      <button
                        key={o.organization_id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={o.organization_id === activeOrgId}
                        onClick={() => {
                          setSwitchError("");
                          switchOrganization(o.organization_id).then(
                            () => { setMenuOpen(false); if (o.organization_id !== activeOrgId) navigate("/app"); },
                            (e: unknown) => setSwitchError(e instanceof Error ? e.message : String(e)),
                          );
                        }}
                        className="flex min-h-[44px] w-full items-center gap-2 px-3.5 py-2 text-left text-sm text-slate-300 hover:bg-white/[0.06] hover:text-white"
                      >
                        <span className="min-w-0 flex-1 truncate">{o.organization_name}</span>
                        {o.organization_id === activeOrgId && <Check className="h-4 w-4 shrink-0 text-electric-300" />}
                      </button>
                    ))}
                    {switchError && <p className="px-3.5 py-1 text-xs text-rose-300">{switchError}</p>}
                  </div>
                ) : organizationName ? (
                  <p className="truncate border-b border-white/[0.06] px-3.5 py-2.5 text-xs text-slate-400">{organizationName}</p>
                ) : null}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    void logout().then(() => navigate("/login"));
                  }}
                  className="flex min-h-[44px] w-full items-center px-3.5 py-2.5 text-left text-sm text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white"
                >
                  Sign out
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
