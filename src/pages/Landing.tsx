import { useState } from "react";
import { Link } from "react-router-dom";

type ProductKey = "voice" | "monthly" | "intelligence" | "audit";

interface ProductDefinition {
  key: ProductKey;
  name: string;
  tagline: string;
  description: string;
  capabilities: string[];
  previewHeader: string;
  previewMeta: string;
  previewRows: Array<{
    badge: string;
    tone: string;
    text: string;
    metric: string;
  }>;
}

const PRODUCTS: ProductDefinition[] = [
  {
    key: "voice",
    name: "ParkGrid Voice",
    tagline: "AI intercom for parking garages",
    description:
      "Answer every lane call in seconds using your property rules. Verify monthly parkers, issue validated gate openings within policy limits, or transfer complex situations to your team.",
    capabilities: [
      "24/7 automated lane answering with property-specific rules",
      "Controlled remote gate open or warm transfer to staff",
      "Call logs, summaries, and transcripts by lane",
      "Never asks for card numbers, and filters them out if a caller says one",
    ],
    previewHeader: "ParkGrid Voice - Live lane log",
    previewMeta: "3 active lanes",
    previewRows: [
      {
        badge: "Opened",
        tone: "bg-emerald-500/15 text-emerald-300",
        text: "Exit Lane 2: Monthly credential matched for Bayfront Garage",
        metric: "00:24",
      },
      {
        badge: "Transferred",
        tone: "bg-amber-500/15 text-amber-300",
        text: "Entry Lane 1: Lost ticket escalated to on-duty supervisor",
        metric: "00:41",
      },
      {
        badge: "Answered",
        tone: "bg-electric-500/15 text-electric-300",
        text: "Exit Lane 1: Validation barcode verified and barrier released",
        metric: "00:19",
      },
    ],
  },
  {
    key: "monthly",
    name: "ParkGrid Monthly",
    tagline: "Monthly parking, from bill to gate",
    description:
      "Keep rosters, recurring billing, and gate credentials aligned across every property. Spot past-due accounts with active access cards before revenue leaks at the exit.",
    capabilities: [
      "Active roster and billing period tracking per facility",
      "Flags past-due accounts that still hold active access cards",
      "Tracks partial payments, repeat late payers, and 30-day renewals",
      "One-click mark paid, add parker, and roster updates",
    ],
    previewHeader: "ParkGrid Monthly - Billing exceptions",
    previewMeta: "412 active accounts",
    previewRows: [
      {
        badge: "Past due",
        tone: "bg-rose-500/15 text-rose-300",
        text: "2 monthly parkers 45+ days past due, access cards still active",
        metric: "$1,110",
      },
      {
        badge: "Late",
        tone: "bg-amber-500/15 text-amber-300",
        text: "5 corporate accounts unpaid past the 5th of the billing cycle",
        metric: "$1,475",
      },
      {
        badge: "Renewing",
        tone: "bg-electric-500/15 text-electric-300",
        text: "14 annual contracts expiring within the next 30 days",
        metric: "$3,290",
      },
    ],
  },
  {
    key: "intelligence",
    name: "ParkGrid Intelligence",
    tagline: "Reporting & ParkGrid Agent",
    description:
      "Ask questions in plain English across your properties and get concise, grounded answers drawn exclusively from your uploaded reports and operational data.",
    capabilities: [
      "Natural-language Q&A backed by your uploaded POS and PARCS data",
      "Weekly property summaries highlighting top revenue and lane risks",
      "One-click executive PDF reports ready for asset owners",
      "Cross-property comparisons for revenue, comps, and occupancy",
    ],
    previewHeader: "ParkGrid Intelligence - Ask ParkGrid",
    previewMeta: "Grounded in your exports",
    previewRows: [
      {
        badge: "Cash",
        tone: "bg-electric-500/15 text-electric-300",
        text: "\"Is any cash missing?\" - $1,190 short on Sunday closing shifts",
        metric: "5 shifts",
      },
      {
        badge: "Revenue",
        tone: "bg-electric-500/15 text-electric-300",
        text: "\"Why was revenue down last weekend?\" - Exit 2 logged 0 exits",
        metric: "-$5,498",
      },
      {
        badge: "Comps",
        tone: "bg-electric-500/15 text-electric-300",
        text: "\"Who gives the most comps?\" - Garage B exceeded baseline by 3.1x",
        metric: "$2,116",
      },
    ],
  },
  {
    key: "audit",
    name: "ParkGrid Audit",
    tagline: "Automated revenue reconciliation",
    description:
      "Upload CSV, Excel, or PDF exports your systems already produce. ParkGrid automatically detects the format, reconciles lanes and shifts, and surfaces leakage fast.",
    capabilities: [
      "Detects missing ticket sequences and unrecorded lane traffic",
      "Isolates cashier cash variances by shift and closing attendant",
      "Flags abnormal comp, void, lost-ticket, and validation spikes",
      "Works with existing PARCS, valet, LPR, and billing exports",
    ],
    previewHeader: "ParkGrid Audit - Sample findings",
    previewMeta: "3 properties",
    previewRows: [
      {
        badge: "High",
        tone: "bg-rose-500/15 text-rose-300",
        text: "Exit 2 recorded zero transactions for 3 consecutive days",
        metric: "$5,498",
      },
      {
        badge: "High",
        tone: "bg-rose-500/15 text-rose-300",
        text: "Cash variance across 5 Sundays tied to the same closing shift",
        metric: "$1,190",
      },
      {
        badge: "Medium",
        tone: "bg-amber-500/15 text-amber-300",
        text: "Merchant validations tripled during a 7-day window at Garage B",
        metric: "$2,116",
      },
    ],
  },
];

const WORKFLOW_STEPS = [
  {
    title: "Connect intercom lanes or upload exports",
    body: "Enable ParkGrid Voice on your garage lanes or drop in CSV, Excel, and PDF reports from your gate, valet, LPR, or billing software.",
  },
  {
    title: "Automated rules and reconciliation run continuously",
    body: "ParkGrid answers driver calls using your facility policies while auditing every ticket sequence, cash shift, and monthly account.",
  },
  {
    title: "Act on verified findings from one console",
    body: "Review flagged cash variances, resolve overdue monthly parkers, inspect call logs, and export owner-ready reports in minutes.",
  },
];

/** Page vitrine publique alignee sur les 4 produits officiels de getparkgrid.com. */
export default function Landing() {
  const [activeProduct, setActiveProduct] = useState<ProductKey>("voice");
  const currentPreview = PRODUCTS.find((p) => p.key === activeProduct) ?? PRODUCTS[0];

  return (
    <div className="min-h-screen bg-navy-900 text-slate-200">
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-navy-900/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
          <Link to="/" className="flex min-h-[44px] shrink-0 items-center">
            <img src="/parkgrid-logo.png" alt="ParkGrid" className="h-5 w-auto shrink-0 sm:h-6" />
          </Link>
          <nav aria-label="Primary" className="hidden items-center gap-8 text-sm font-medium text-slate-400 md:flex">
            <a href="#products" className="transition-colors hover:text-white">
              Products
            </a>
            <a href="#how" className="transition-colors hover:text-white">
              How it works
            </a>
            <Link to="/privacy" className="transition-colors hover:text-white">
              Privacy
            </Link>
          </nav>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <Link
              to="/login"
              className="inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap px-2 text-sm font-medium text-slate-300 transition-colors hover:text-white"
            >
              Sign in
            </Link>
            <Link
              to="/login?mode=signup"
              className="inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap rounded-lg bg-electric-200 px-3 py-2 text-sm font-semibold text-ink shadow-glow transition-colors hover:bg-electric-100 sm:px-4"
            >
              Try it free
            </Link>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden bg-grid-glow">
        <div className="mx-auto max-w-7xl px-4 pb-20 pt-16 text-center sm:px-6 sm:pt-20">
          <h1 className="mx-auto max-w-4xl text-4xl font-semibold tracking-tight text-white sm:text-6xl">
            Run every parking asset from one intelligent platform.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
            Four focused products for commercial parking operators: ParkGrid Voice, ParkGrid
            Monthly, ParkGrid Intelligence, and ParkGrid Audit.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/login?mode=signup"
              className="inline-flex min-h-[44px] items-center rounded-lg bg-electric-200 px-6 py-3 text-sm font-semibold text-ink shadow-glow transition-colors hover:bg-electric-100"
            >
              Try it free
            </Link>
            <a
              href="#products"
              className="inline-flex min-h-[44px] items-center rounded-lg border border-white/10 bg-white/[0.03] px-6 py-3 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/[0.06]"
            >
              Explore the 4 products
            </a>
          </div>

          <div className="relative mx-auto mt-14 max-w-4xl text-left">
            <div className="rounded-xl border border-white/10 bg-navy-800/85 p-4 shadow-2xl backdrop-blur sm:p-6">
              <div
                role="tablist"
                aria-label="ParkGrid product preview"
                className="grid grid-cols-2 gap-1.5 rounded-lg border border-white/[0.06] bg-navy-950/70 p-1 sm:grid-cols-4"
              >
                {PRODUCTS.map((product) => {
                  const isActive = product.key === activeProduct;
                  return (
                    <button
                      key={product.key}
                      id={`product-tab-${product.key}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-controls="product-preview-panel"
                      onClick={() => setActiveProduct(product.key)}
                      className={`min-h-[44px] rounded-md px-3 py-2 text-xs font-medium transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-electric-400 sm:text-sm ${
                        isActive
                          ? "bg-electric-200 text-ink"
                          : "text-slate-300 hover:bg-white/[0.05] hover:text-white"
                      }`}
                    >
                      {product.name}
                    </button>
                  );
                })}
              </div>

              <div
                id="product-preview-panel"
                role="tabpanel"
                aria-labelledby={`product-tab-${currentPreview.key}`}
              >
                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
                  <p className="text-sm font-semibold text-white">{currentPreview.previewHeader}</p>
                  <span className="rounded-md bg-white/[0.05] px-2.5 py-1 text-xs text-slate-300 tabular-nums">
                    {currentPreview.previewMeta}
                  </span>
                </div>

                <ul className="divide-y divide-white/[0.06]">
                  {currentPreview.previewRows.map((row) => (
                    <li
                      key={row.text}
                      className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <span
                          className={`shrink-0 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium ${row.tone}`}
                        >
                          {row.badge}
                        </span>
                        <span className="text-sm text-slate-200 tabular-nums">{row.text}</span>
                      </div>
                      <span className="shrink-0 text-sm font-semibold text-white tabular-nums">
                        {row.metric}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="products" className="border-t border-white/[0.06] bg-navy-950/40 py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Four products built for parking operators
            </h2>
            <p className="mt-3 text-base text-slate-400">
              Use one module or run the full suite across valet, self-park, gated garages, and
              monthly portfolios.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2">
            {PRODUCTS.map((product) => (
              <article
                key={product.key}
                className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-navy-800/60 p-6 sm:p-7"
              >
                <div>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-xl font-semibold text-white">{product.name}</h3>
                    <span className="text-xs font-medium text-electric-300">
                      {product.tagline}
                    </span>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-slate-300">
                    {product.description}
                  </p>
                  <ul className="mt-5 divide-y divide-white/[0.05] border-t border-white/[0.06]">
                    {product.capabilities.map((cap) => (
                      <li key={cap} className="py-2.5 text-sm text-slate-300">
                        {cap}
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="how" className="border-t border-white/[0.06] py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              From lane calls and raw exports to answers in minutes
            </h2>
            <p className="mt-3 text-base text-slate-400">
              No rip-and-replace hardware project required to start auditing revenue or testing
              automated gate answering.
            </p>
          </div>

          <ol className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            {WORKFLOW_STEPS.map((step, index) => (
              <li
                key={step.title}
                className="rounded-xl border border-white/[0.08] bg-navy-800/50 p-6 sm:p-7"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-electric-500/15 text-sm font-semibold text-electric-300 tabular-nums">
                  {index + 1}
                </span>
                <h3 className="mt-5 text-lg font-semibold text-white">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="border-t border-white/[0.06] bg-navy-950/60 py-20 sm:py-24">
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
          <h2 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            See what your parking operations are missing
          </h2>
          <p className="mt-4 text-base text-slate-400">
            Create an operator account to load sample property data in one click, upload last
            month's exports, or configure ParkGrid Voice for your lanes.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/login?mode=signup"
              className="inline-flex min-h-[44px] items-center rounded-lg bg-electric-200 px-6 py-3 text-sm font-semibold text-ink shadow-glow transition-colors hover:bg-electric-100"
            >
              Create a free account
            </Link>
            <Link
              to="/login"
              className="inline-flex min-h-[44px] items-center rounded-lg border border-white/10 bg-white/[0.03] px-6 py-3 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/[0.06]"
            >
              Sign in
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/[0.06] py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 text-sm text-slate-400 sm:flex-row sm:items-center sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <img src="/parkgrid-mark.png" alt="" className="h-5 w-5 object-contain" />
            <span>© 2026 ParkGrid LLC. All rights reserved.</span>
          </div>
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-x-6 gap-y-2">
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
            <Link
              to="/login"
              className="inline-flex min-h-[44px] items-center transition-colors hover:text-white"
            >
              Sign in
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
