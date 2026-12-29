import { NavLink, useLocation } from "react-router-dom";
import {
  Building2,
  MessageSquare,
  UploadCloud,
  BarChart3,
  PhoneCall,
  Headset,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import clsx from "clsx";
import { useState } from "react";

const VOICE_DEMO_PATH = "/app/voice-demo";

const navSections = [
  {
    label: "Operations",
    items: [
      { to: "/app/intercom", mobileLabel: "Voice", label: "ParkGrid Voice", icon: PhoneCall },
      { to: VOICE_DEMO_PATH, mobileLabel: "Demo", label: "Voice demo", icon: Headset },
      { to: "/app/monthly", mobileLabel: "Monthly", label: "ParkGrid Monthly", icon: Building2 },
    ],
  },
  {
    label: "Intelligence & Audit",
    items: [
      { to: "/app/insights", mobileLabel: "Audit", label: "ParkGrid Audit", icon: BarChart3 },
      { to: "/app/data", mobileLabel: "Upload", label: "Upload data", icon: UploadCloud },
      { to: "/app/assistant", mobileLabel: "Intel", label: "ParkGrid Intelligence", icon: MessageSquare },
    ],
  },
];

/** Menu entries; "Voice demo" only appears for organizations allowed to open it. */
function visibleSections(showVoiceDemo: boolean) {
  if (showVoiceDemo) return navSections;
  return navSections.map((section) => ({
    ...section,
    items: section.items.filter((item) => item.to !== VOICE_DEMO_PATH),
  }));
}

/** Barre laterale desktop/tablette en 2 groupes, sans icone prefixee en mode etendu. */
export function Sidebar({ showVoiceDemo }: { showVoiceDemo: boolean }) {
  const [collapsed, setCollapsed] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < 1024 : false,
  );
  const { search } = useLocation();
  const facilityParam = new URLSearchParams(search).get("facility");
  const suffix = facilityParam ? `?facility=${encodeURIComponent(facilityParam)}` : "";

  return (
    <aside
      aria-label="Primary navigation"
      className={clsx(
        "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-white/[0.06] bg-navy-950/90 transition-[width] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none md:flex",
        collapsed ? "w-[72px]" : "w-[248px]",
      )}
    >
      <div className="flex h-16 items-center gap-2.5 px-4">
        <img
          src="/parkgrid-mark.png"
          alt="ParkGrid"
          className="h-8 w-8 shrink-0 object-contain"
        />
        {!collapsed && (
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">ParkGrid</p>
            <p className="truncate text-[11px] text-slate-400">Operator console</p>
          </div>
        )}
      </div>

      <nav className="scrollbar-none flex-1 overflow-y-auto px-3 py-2">
        {visibleSections(showVoiceDemo).map((section) => (
          <div key={section.label} className="mb-5">
            {!collapsed && (
              <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                {section.label}
              </p>
            )}
            <div className="space-y-0.5">
              {section.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={`${item.to}${suffix}`}
                  className={({ isActive }) =>
                    clsx(
                      "relative flex min-h-[40px] items-center rounded-lg text-sm font-medium transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-electric-400",
                      collapsed ? "justify-center px-2 py-2" : "px-3 py-2",
                      isActive
                        ? "bg-white/[0.06] text-white"
                        : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-100",
                    )
                  }
                  title={collapsed ? item.label : undefined}
                  aria-label={item.label}
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-y-1.5 left-0 w-0.5 rounded-sm bg-electric-400"
                        />
                      )}
                      {collapsed ? (
                        <item.icon className="h-4 w-4 shrink-0" strokeWidth={2} />
                      ) : (
                        <span className="truncate">{item.label}</span>
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/[0.06] p-3">
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-400 transition-colors hover:bg-white/[0.04] hover:text-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-electric-400"
        >
          {collapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
          {!collapsed && <span>Collapse</span>}
        </button>
      </div>
    </aside>
  );
}

/** Barre de navigation basse fixe sur mobile (< 768px) a 5 ou 6 entrees textuelles compactes (TR-025). */
export function MobileBottomNav({ showVoiceDemo }: { showVoiceDemo: boolean }) {
  const mobileItems = visibleSections(showVoiceDemo).flatMap((section) => section.items);
  const { search } = useLocation();
  const facilityParam = new URLSearchParams(search).get("facility");
  const suffix = facilityParam ? `?facility=${encodeURIComponent(facilityParam)}` : "";

  return (
    <nav
      aria-label="Mobile navigation"
      className={clsx(
        "fixed inset-x-0 bottom-0 z-30 grid h-16 border-t border-white/10 bg-navy-950 md:hidden",
        mobileItems.length === 6 ? "grid-cols-6" : "grid-cols-5",
      )}
    >
      {mobileItems.map((item) => (
        <NavLink
          key={item.to}
          to={`${item.to}${suffix}`}
          className={({ isActive }) =>
            clsx(
              "relative flex min-h-[44px] items-center justify-center px-0.5 text-center text-[10px] font-medium transition-colors min-[390px]:text-[11px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-electric-400",
              isActive ? "text-white" : "text-slate-400 hover:text-slate-200",
            )
          }
        >
          {({ isActive }) => (
            <>
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-2 top-0 h-0.5 rounded-sm bg-electric-400"
                />
              )}
              <span className="truncate">{item.mobileLabel}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
