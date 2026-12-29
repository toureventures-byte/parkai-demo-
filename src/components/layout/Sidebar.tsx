import { NavLink, useLocation } from "react-router-dom";
import {
  Building2,
  LayoutDashboard,
  MessageSquare,
  UploadCloud,
  BarChart3,
  PhoneCall,
  Headset,
  Users,
  ChevronsLeft,
  ChevronsRight,
  X,
} from "lucide-react";
import clsx from "clsx";
import { useEffect, useRef, useState } from "react";
import { useDialogAccessibility } from "../intercom/useDialogAccessibility";
import type { AuthOrganization, ModuleKey } from "../../lib/backendApi";
import { isModuleEnabled } from "../../lib/organization";

const VOICE_DEMO_PATH = "/app/voice-demo";

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  /** Module requis pour afficher l'entree (un seul suffit s'il y en a plusieurs ; absent pour les pages coeur). */
  module?: ModuleKey | ModuleKey[];
}

interface NavSection {
  label: string;
  items: NavItem[];
}

const navSections: NavSection[] = [
  {
    label: "",
    items: [{ to: "/app", label: "Overview", icon: LayoutDashboard }],
  },
  {
    label: "Operations",
    items: [
      { to: "/app/intercom", label: "ParkGrid Voice", icon: PhoneCall, module: "voice_intercom" },
      { to: VOICE_DEMO_PATH, label: "Voice demo", icon: Headset },
      { to: "/app/monthly", label: "ParkGrid Monthly", icon: Building2, module: "monthly_parkers" },
    ],
  },
  {
    label: "Intelligence & Audit",
    items: [
      { to: "/app/insights", label: "ParkGrid Audit", icon: BarChart3, module: "audit_insights" },
      { to: "/app/data", label: "Upload data", icon: UploadCloud, module: ["audit_insights", "monthly_parkers"] },
      { to: "/app/assistant", label: "ParkGrid Intelligence", icon: MessageSquare, module: "ai_assistant" },
    ],
  },
];

const organizationSection: NavSection = {
  label: "Organization",
  items: [{ to: "/app/settings", label: "Team & properties", icon: Users }],
};

/** Filtre les sections du menu selon les droits Voice demo et les modules actives de l'organisation. */
function visibleSections(showVoiceDemo: boolean, activeOrganization: AuthOrganization | null) {
  return navSections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => {
        if (item.to === VOICE_DEMO_PATH && !showVoiceDemo) return false;
        if (item.module && ![item.module].flat().some((key) => isModuleEnabled(activeOrganization, key))) return false;
        return true;
      }),
    }))
    .filter((section) => section.items.length > 0);
}

interface NavProps {
  showVoiceDemo: boolean;
  showSettings: boolean;
  activeOrganization: AuthOrganization | null;
}

/** Liens de navigation partages entre la barre laterale desktop et le tiroir mobile. */
function NavLinks({
  showVoiceDemo,
  showSettings,
  activeOrganization,
  collapsed = false,
  onNavigate,
}: NavProps & { collapsed?: boolean; onNavigate?: () => void }) {
  const { search } = useLocation();
  const facilityParam = new URLSearchParams(search).get("facility");
  const suffix = facilityParam ? `?facility=${encodeURIComponent(facilityParam)}` : "";
  const sections = [
    ...visibleSections(showVoiceDemo, activeOrganization),
    ...(showSettings ? [organizationSection] : []),
  ];

  return (
    <>
      {sections.map((section) => (
        <div key={section.label} className={section.label ? "mb-5" : "mb-4"}>
          {!collapsed && section.label && (
            <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              {section.label}
            </p>
          )}
          <div className="space-y-0.5">
            {section.items.map((item) => (
              <NavLink
                key={item.to}
                to={`${item.to}${suffix}`}
                end={item.to === "/app"}
                onClick={onNavigate}
                className={({ isActive }) =>
                  clsx(
                    "relative flex min-h-[44px] items-center rounded-lg text-sm font-medium md:min-h-[40px] transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-electric-400",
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
    </>
  );
}

/** Barre laterale desktop/tablette en 2 groupes, sans icone prefixee en mode etendu. */
export function Sidebar({ showVoiceDemo, showSettings, activeOrganization }: NavProps) {
  const [collapsed, setCollapsed] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < 1024 : false,
  );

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
        <NavLinks
          showVoiceDemo={showVoiceDemo}
          showSettings={showSettings}
          activeOrganization={activeOrganization}
          collapsed={collapsed}
        />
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

/** Tiroir de navigation lateral pour ecrans mobiles (< 768px). */
export function MobileSidebar({
  open,
  onClose,
  showVoiceDemo,
  showSettings,
  activeOrganization,
}: NavProps & { open: boolean; onClose: () => void }) {
  const panelRef = useRef<HTMLElement>(null);
  useDialogAccessibility(open, panelRef, onClose);

  // Turning the phone or widening the window brings the desktop sidebar back.
  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia("(min-width: 768px)");
    desktop.addEventListener("change", onClose);
    return () => desktop.removeEventListener("change", onClose);
  }, [open, onClose]);

  return (
    <div className={clsx("fixed inset-0 z-40 md:hidden", open ? "visible" : "invisible transition-[visibility] duration-200 motion-reduce:transition-none")}>
      <div
        aria-hidden="true"
        onClick={onClose}
        className={clsx("absolute inset-0 bg-black/60 transition-opacity duration-200 motion-reduce:transition-none", open ? "opacity-100" : "opacity-0")}
      />
      <aside
        id="mobile-menu"
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        tabIndex={-1}
        className={clsx(
          "absolute inset-y-0 left-0 flex w-[280px] max-w-[85vw] flex-col border-r border-white/10 bg-navy-950 pb-[env(safe-area-inset-bottom)] transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 shrink-0 items-center gap-2.5 pl-4 pr-2">
          <img src="/parkgrid-mark.png" alt="" className="h-8 w-8 shrink-0 object-contain" />
          <p className="min-w-0 flex-1 truncate text-sm font-semibold text-white">ParkGrid</p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-400 hover:bg-white/[0.06] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-electric-400"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <nav aria-label="Mobile navigation" className="flex-1 overflow-y-auto overscroll-contain px-3 py-2">
          <NavLinks
            showVoiceDemo={showVoiceDemo}
            showSettings={showSettings}
            activeOrganization={activeOrganization}
            onNavigate={onClose}
          />
        </nav>
      </aside>
    </div>
  );
}
