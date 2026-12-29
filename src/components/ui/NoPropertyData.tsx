import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { useFacility } from "../layout/facilityContext";

/** Shown when the chosen property has nothing on this page, with a way to the properties that do. */
export function NoPropertyData({ icon: Icon, product, title, detail, withData, children }: {
  icon: LucideIcon;
  product: string;
  title: string;
  detail: string;
  /** Data names of the properties that have something to show here. */
  withData: string[];
  children?: ReactNode;
}) {
  const { properties, selectProperty } = useFacility();
  const others = properties.filter((p) => p.dataName !== null && withData.includes(p.dataName));
  return (
    <div className="mx-auto max-w-xl py-16 text-center">
      <Icon className="mx-auto h-10 w-10 text-electric-400" />
      <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-electric-400">{product}</p>
      <h1 className="mt-1 text-xl font-semibold text-white">{title}</h1>
      <p className="mt-2 text-sm text-slate-400">{detail}</p>
      {children && <div className="mt-6 flex flex-wrap items-center justify-center gap-3">{children}</div>}
      {others.length > 0 && (
        <div className="mt-8">
          <p className="text-xs text-slate-500">Available for</p>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            {others.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => selectProperty(p.key)}
                className="min-h-[40px] rounded-md bg-white/[0.04] px-4 py-1.5 text-sm text-slate-200 ring-1 ring-inset ring-white/10 hover:bg-white/[0.08]"
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
