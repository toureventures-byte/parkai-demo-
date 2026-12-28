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
          <Link to="/privacy" className="transition-colors hover:text-white">
            Privacy Policy
          </Link>
          <a href="mailto:moctar@getparkgrid.com" className="transition-colors hover:text-white">
            moctar@getparkgrid.com
          </a>
        </nav>
      </div>
    </footer>
  );
}

/** Page publique /terms presentant les conditions d'utilisation B2B de ParkGrid LLC. */
export default function Terms() {
  return (
    <div className="min-h-screen bg-navy-900 text-slate-200">
      <LegalHeader />

      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="border-b border-white/[0.08] pb-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-electric-400">
            ParkGrid LLC
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Terms of Service
          </h1>
          <p className="mt-3 text-sm text-slate-400">
            Last updated: December 28, 2026
          </p>
        </div>

        <div className="mt-10 space-y-10 text-base leading-relaxed text-slate-300">
          <section>
            <h2 className="text-xl font-semibold text-white">1. Scope of the B2B Service</h2>
            <p className="mt-3">
              These Terms of Service ("Terms") govern your organization's access to and use of the
              commercial parking software platform provided by ParkGrid LLC ("ParkGrid", "we", or
              "us"), including ParkGrid Voice, ParkGrid Monthly, ParkGrid Intelligence, and ParkGrid
              Audit (collectively, the "Service"). By creating an account or accessing the Service,
              you represent that you are authorized to bind the commercial parking operator or
              business entity you represent ("Customer" or "Operator").
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">2. Operator Accounts and Roles</h2>
            <p className="mt-3">
              Operators must provide accurate registration details and maintain the confidentiality
              of login credentials and session tokens. Organization administrators are responsible
              for assigning appropriate access roles (such as Owner, Manager, or Viewer), revoking
              access when personnel depart, and reviewing all activity performed under their
              organization's accounts.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">
              3. Operator Responsibilities and Call Recording Compliance
            </h2>
            <ul className="mt-3 list-disc space-y-2.5 pl-5">
              <li>
                <strong className="font-medium text-white">Property Rules and Gate Actions:</strong>{" "}
                The Operator defines property-specific answering policies, lane routing, daily gate
                open limits, and escalation contacts in ParkGrid Voice. The Operator remains solely
                responsible for on-site physical safety, signage, barrier hardware operation, and
                determining when automated gate openings are permitted.
              </li>
              <li>
                <strong className="font-medium text-white">
                  Two-Party Consent and Call Recording Disclosures:
                </strong>{" "}
                Where ParkGrid Voice records or transcribes intercom audio, the Operator is solely
                responsible for ensuring compliance with all applicable federal, state, and local
                wiretapping, eavesdropping, and two-party consent laws, including configuring clear
                pre-recording audio announcements and on-site signage at each garage lane.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">4. Acceptable Use</h2>
            <p className="mt-3">
              You agree not to misuse the Service, attempt unauthorized access to other tenants'
              data, perform unapproved security scanning or stress testing, upload malicious files,
              or use ParkGrid Voice to collect payment card numbers or sensitive personal data
              prohibited by our Privacy Policy.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">
              5. Third-Party PARCS and Telephony Integrations
            </h2>
            <p className="mt-3">
              The Service may connect with third-party PARCS hardware, license plate recognition
              (LPR), telephony carriers, and billing systems selected by the Operator. ParkGrid is
              not responsible for outages, hardware failures, carrier disruptions, or configuration
              changes in third-party products or services outside our control.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">
              6. Customer Data Ownership and Intellectual Property
            </h2>
            <p className="mt-3">
              The Customer retains all right, title, and interest in its uploaded exports, monthly
              parker rosters, property configurations, and intercom records ("Customer Data").
              Customer grants ParkGrid LLC a limited license to host, process, and display Customer
              Data solely to provide and support the Service. ParkGrid LLC retains all rights to the
              Service software, user interfaces, audit logic, and documentation.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">
              7. Disclaimers and Limitation of Liability
            </h2>
            <p className="mt-3">
              Audit findings, revenue variance alerts, and ParkGrid Intelligence answers are
              operational decision-support tools derived from Customer-supplied files and do not
              constitute formal financial audits or legal advice. To the maximum extent permitted by
              law, the Service is provided "as is" and "as available", without implied warranties of
              merchantability or fitness for a particular purpose.
            </p>
            <p className="mt-3">
              To the maximum extent permitted by applicable law, neither ParkGrid LLC nor its
              suppliers will be liable for any indirect, incidental, consequential, or special
              damages, or loss of revenue, and ParkGrid LLC's aggregate liability arising out of or
              related to the Service will not exceed the fees paid by the Customer to ParkGrid LLC
              for the Service during the twelve (12) months preceding the claim.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">8. Suspension and Termination</h2>
            <p className="mt-3">
              Either party may terminate an account or subscription upon notice in accordance with
              its commercial agreement. ParkGrid may suspend access immediately if an account poses
              a security risk, violates acceptable use rules, or exposes ParkGrid or third parties
              to legal liability. Upon termination, Customer Data may be exported or deleted in
              accordance with our Privacy Policy.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">9. Contact</h2>
            <p className="mt-3">
              Questions regarding these Terms of Service may be sent to:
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
