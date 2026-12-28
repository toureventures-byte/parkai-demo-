import { Link } from "react-router-dom";

/** En-tete sobre partage par les pages legales publiques. */
function LegalHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-navy-900/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link to="/" className="flex min-h-[44px] items-center">
          <img src="/parkgrid-logo.png" alt="ParkGrid" className="h-6 w-auto" />
        </Link>
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center px-2 text-sm font-medium text-slate-300 transition-colors hover:text-white"
          >
            Back to home
          </Link>
          <Link
            to="/login"
            className="inline-flex min-h-[44px] items-center rounded-lg bg-electric-200 px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-electric-100"
          >
            Sign in
          </Link>
        </div>
      </div>
    </header>
  );
}

/** Pied de page sobre des documents legaux ParkGrid LLC. */
function LegalFooter() {
  return (
    <footer className="border-t border-white/[0.06] py-10">
      <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-4 px-4 text-sm text-slate-400 sm:flex-row sm:items-center sm:px-6">
        <p>© 2026 ParkGrid LLC. All rights reserved.</p>
        <nav aria-label="Legal navigation" className="flex flex-wrap items-center gap-6">
          <Link to="/terms" className="transition-colors hover:text-white">
            Terms of Service
          </Link>
          <a href="mailto:moctar@getparkgrid.com" className="transition-colors hover:text-white">
            moctar@getparkgrid.com
          </a>
        </nav>
      </div>
    </footer>
  );
}

/** Page publique /privacy presentant la politique de confidentialite de ParkGrid LLC. */
export default function Privacy() {
  return (
    <div className="min-h-screen bg-navy-900 text-slate-200">
      <LegalHeader />

      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="border-b border-white/[0.08] pb-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-electric-400">
            ParkGrid LLC
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Privacy Policy
          </h1>
          <p className="mt-3 text-sm text-slate-400">
            Last updated: December 28, 2026
          </p>
        </div>

        <div className="mt-10 space-y-10 text-base leading-relaxed text-slate-300">
          <section>
            <h2 className="text-xl font-semibold text-white">1. Overview and Scope</h2>
            <p className="mt-3">
              ParkGrid LLC ("ParkGrid", "we", "our", or "us") provides commercial parking software
              and voice operations tools, including ParkGrid Voice, ParkGrid Monthly, ParkGrid
              Intelligence, and ParkGrid Audit (collectively, the "Service"). This Privacy Policy
              explains what information we collect, how we use and protect it, and what choices you
              have when you visit getparkgrid.com or use app.getparkgrid.com.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">2. Information We Collect</h2>
            <ul className="mt-3 list-disc space-y-2.5 pl-5">
              <li>
                <strong className="font-medium text-white">Account and Organization Data:</strong>{" "}
                Your name, work email address, organization name, and assigned operator role (such as
                Owner, Manager, or Viewer) when you create or join a workspace.
              </li>
              <li>
                <strong className="font-medium text-white">Uploaded POS and Operational Exports:</strong>{" "}
                CSV, Excel, and PDF files you upload from your PARCS, valet, LPR, or billing
                systems, including transaction summaries, lane counts, validation logs, and monthly
                parker rosters.
              </li>
              <li>
                <strong className="font-medium text-white">Intercom Call Logs and Transcripts:</strong>{" "}
                Call metadata, timestamps, lane identifiers, routing decisions, audio recordings
                (when enabled by the operator), and transcripts generated through ParkGrid Voice.
              </li>
              <li>
                <strong className="font-medium text-white">Service and Security Telemetry:</strong>{" "}
                Authentication tokens, IP addresses, browser user-agent details, and error logs
                strictly necessary to keep your workspace secure and reliable.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">3. Google Sign-In and OAuth Data</h2>
            <p className="mt-3">
              If you sign in with Google, ParkGrid requests only basic profile attributes needed to
              verify your identity and provision your session: your name, email address, and email
              verification status. We do not request access to Gmail, Google Drive, Google
              Calendar, contacts, or any other Google Workspace content.
            </p>
            <p className="mt-3">
              ParkGrid's use and transfer to any other app of information received from Google APIs
              adheres to the Google API Services User Data Policy, including the Limited Use
              requirements.
            </p>
          </section>

          <section className="rounded-xl border border-electric-500/20 bg-navy-800/60 p-6">
            <h2 className="text-xl font-semibold text-white">
              4. Payment Card Non-Scope Statement (PCI DSS)
            </h2>
            <p className="mt-3">
              ParkGrid is designed to operate strictly outside PCI DSS cardholder data scope. Our
              ParkGrid Voice AI intercom never requests, collects, processes, or stores payment
              card numbers (PAN), card verification codes (CVV/CVC), PINs, or bank account
              credentials. Any driver payments or billing settlements are handled exclusively by
              PCI-DSS compliant third-party payment processors or the parking operator's existing
              gate and billing systems.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">5. How We Use Information</h2>
            <p className="mt-3">
              We use collected data strictly to deliver and maintain the Service for your
              organization: generating audit findings, powering ParkGrid Intelligence queries from
              your own exports, managing monthly parker rosters, routing gate intercom calls, and
              providing technical support. We do not sell customer data, and we do not use one
              operator's proprietary business data to train models for competing operators.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">
              6. Multi-Tenant Isolation and Encryption in Transit
            </h2>
            <p className="mt-3">
              Each operator organization is logically isolated in our backend so users can access
              only the properties, reports, monthly rosters, and voice logs belonging to their
              authorized organization. All communications between your browser, telephony gateways,
              and ParkGrid servers are protected with encryption in transit (HTTPS/TLS).
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">7. Data Retention and Deletion</h2>
            <p className="mt-3">
              We retain account details, uploaded operational exports, and intercom call logs for as
              long as your organization account remains active or as required to deliver the
              Service. Organization administrators may request export or permanent deletion of
              stored organization data at any time by writing to{" "}
              <a
                href="mailto:moctar@getparkgrid.com"
                className="text-electric-300 underline decoration-electric-400/40 underline-offset-4 hover:text-electric-200"
              >
                moctar@getparkgrid.com
              </a>
              . Upon verified deletion requests, we remove active records within a reasonable
              operational window except where retention is required by law.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">8. Your Rights</h2>
            <p className="mt-3">
              Depending on your jurisdiction, you may request access to, correction of, portability
              of, or deletion of your personal information, or revoke Google Sign-In authorization
              through your Google Account security settings. To exercise any privacy right, contact
              us directly at the email below.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">9. Updates and Contact</h2>
            <p className="mt-3">
              We may update this Privacy Policy from time to time and will revise the "Last
              updated" date at the top of this page. For privacy questions or data requests, contact:
            </p>
            <p className="mt-3 text-slate-200">
              ParkGrid LLC
              <br />
              Email:{" "}
              <a
                href="mailto:moctar@getparkgrid.com"
                className="text-electric-300 underline decoration-electric-400/40 underline-offset-4 hover:text-electric-200"
              >
                moctar@getparkgrid.com
              </a>
            </p>
          </section>
        </div>
      </main>

      <LegalFooter />
    </div>
  );
}
