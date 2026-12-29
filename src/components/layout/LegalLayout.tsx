import type { ReactNode } from "react";
import { Link } from "react-router-dom";

interface LegalLayoutProps {
  title: string;
  lastUpdated: string;
  children: ReactNode;
}

/** En-tete sobre partage par les pages legales publiques. */
function LegalHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-navy-900/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
        <Link to="/" className="flex min-h-[44px] shrink-0 items-center">
          <img src="/parkgrid-logo.png" alt="ParkGrid" className="h-5 w-auto shrink-0 sm:h-6" />
        </Link>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <Link
            to="/"
            className="inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap px-2 text-sm font-medium text-slate-300 transition-colors hover:text-white"
          >
            <span className="sm:hidden">Home</span>
            <span className="hidden sm:inline">Back to home</span>
          </Link>
          <Link
            to="/login"
            className="inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap rounded-lg bg-electric-200 px-3 py-2 text-sm font-semibold text-ink transition-colors hover:bg-electric-100 sm:px-4"
          >
            Sign in
          </Link>
        </div>
      </div>
    </header>
  );
}

/** Pied de page sobre des documents legaux ParkGrid LLC avec cibles tactiles >= 44px. */
function LegalFooter() {
  return (
    <footer className="border-t border-white/[0.06] py-10">
      <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-4 px-4 text-sm text-slate-400 sm:flex-row sm:items-center sm:px-6">
        <p>© 2026 ParkGrid LLC. All rights reserved.</p>
        <nav aria-label="Legal navigation" className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Link
            to="/privacy"
            className="inline-flex min-h-[44px] items-center transition-colors hover:text-white"
          >
            Privacy Policy
          </Link>
          <Link
            to="/terms"
            className="inline-flex min-h-[44px] items-center transition-colors hover:text-white"
          >
            Terms of Service
          </Link>
          <a
            href="mailto:support@getparkgrid.com"
            className="inline-flex min-h-[44px] items-center transition-colors hover:text-white"
          >
            support@getparkgrid.com
          </a>
        </nav>
      </div>
    </footer>
  );
}

/** Gabarit commun des pages legales publiques (/privacy et /terms). */
export function LegalLayout({ title, lastUpdated, children }: LegalLayoutProps) {
  return (
    <div className="min-h-screen bg-navy-900 text-slate-200">
      <LegalHeader />

      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="border-b border-white/[0.08] pb-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-electric-400">
            ParkGrid LLC
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            {title}
          </h1>
          <p className="mt-3 text-sm text-slate-400">Last updated: {lastUpdated}</p>
        </div>

        <div className="mt-10 space-y-10 text-base leading-relaxed text-slate-300">
          {children}
        </div>
      </main>

      <LegalFooter />
    </div>
  );
}
