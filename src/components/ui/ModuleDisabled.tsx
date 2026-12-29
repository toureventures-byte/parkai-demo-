import { Link } from "react-router-dom";
import { Card } from "./Card";

interface ModuleDisabledProps {
  /** Nom lisible du module desactive pour contextualiser l'en-tete. */
  moduleName?: string;
}

/** Ecran sobre affiche lorsqu'un utilisateur accede directement a un module desactive. */
export function ModuleDisabled({ moduleName }: ModuleDisabledProps) {
  return (
    <div className="mx-auto flex min-h-[55vh] max-w-xl items-center justify-center">
      <Card className="w-full p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          {moduleName ? `${moduleName} unavailable` : "Module unavailable"}
        </p>
        <h1 className="mt-2 text-xl font-semibold tracking-tight text-white">
          Module disabled
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">
          This module is disabled for your organization. Contact your administrator.
        </p>
        <div className="mt-6">
          <Link
            to="/app"
            className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-white/[0.06] px-4 py-2 text-sm font-medium text-slate-100 ring-1 ring-inset ring-white/10 transition-colors hover:bg-white/[0.1] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-electric-400"
          >
            Back to Overview
          </Link>
        </div>
      </Card>
    </div>
  );
}
