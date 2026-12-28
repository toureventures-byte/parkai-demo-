import { LegalLayout } from "../components/layout/LegalLayout";

/** Page publique /privacy presentant la politique de confidentialite de ParkGrid LLC. */
export default function Privacy() {
  return (
    <LegalLayout title="Privacy Policy" lastUpdated="December 28, 2026">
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
            <p className="mt-3">
              Information obtained through Google APIs is never used to train, retrain, or improve
              foundational or generalized artificial intelligence or machine learning models.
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
            <h2 className="text-xl font-semibold text-white">6. Third-Party Subprocessors</h2>
            <p className="mt-3">
              To deliver the Service reliably, ParkGrid LLC relies on carefully vetted third-party
              subprocessors bound by contractual confidentiality and data protection obligations,
              including:
            </p>
            <ul className="mt-3 list-disc space-y-2.5 pl-5">
              <li>
                <strong className="font-medium text-white">Cloud Infrastructure and Hosting:</strong>{" "}
                Secure application servers, managed databases, and encrypted storage.
              </li>
              <li>
                <strong className="font-medium text-white">VoIP and Telephony Carriers:</strong>{" "}
                SIP trunking and telephone routing used to receive and forward intercom calls.
              </li>
              <li>
                <strong className="font-medium text-white">
                  Speech Recognition, Voice Synthesis, and AI Providers:
                </strong>{" "}
                Real-time transcription, natural voice generation, and language processing used
                solely to execute immediate call flows and ParkGrid Intelligence queries.
              </li>
              <li>
                <strong className="font-medium text-white">Transactional Email Services:</strong>{" "}
                Delivery of login verification codes, password reset messages, and operational
                notifications.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">
              7. US State Privacy (CCPA/CPRA) and No Biometric Voiceprints
            </h2>
            <p className="mt-3">
              For purposes of the California Consumer Privacy Act as amended by the California
              Privacy Rights Act (CCPA/CPRA) and similar US state privacy laws, ParkGrid LLC acts
              as a "Service Provider" processing personal information solely on behalf of the
              Customer. We do not sell personal information, and we do not share personal
              information for cross-context behavioral advertising.
            </p>
            <p className="mt-3">
              ParkGrid Voice does not create, extract, store, or sell biometric voiceprints or
              speaker-identification templates from caller audio.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">
              8. Multi-Tenant Isolation and Encryption in Transit
            </h2>
            <p className="mt-3">
              Each operator organization is logically isolated in our backend so users can access
              only the properties, reports, monthly rosters, and voice logs belonging to their
              authorized organization. All communications between your browser, telephony gateways,
              and ParkGrid servers are protected with encryption in transit (HTTPS/TLS).
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">9. Data Retention and Deletion</h2>
            <p className="mt-3">
              We retain account details, uploaded operational exports, and intercom call logs for as
              long as your organization account remains active or as required to deliver the
              Service. Organization administrators may request export or permanent deletion of
              stored organization data at any time through our official ParkGrid support channel.
              Upon verified deletion requests, we remove active records within a reasonable
              operational window except where retention is required by law.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">10. Your Rights</h2>
            <p className="mt-3">
              Depending on your jurisdiction, you may request access to, correction of, portability
              of, or deletion of your personal information, or revoke Google Sign-In authorization
              through your Google Account security settings. To exercise any privacy right, contact
              us directly at the email below.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">11. Updates and Contact</h2>
            <p className="mt-3">
              We may update this Privacy Policy from time to time and will revise the "Last
              updated" date at the top of this page. For privacy questions or data requests, contact:
            </p>
            <p className="mt-3 text-slate-200">
              ParkGrid LLC
              <br />
              Privacy &amp; Data Requests: Official contact email to be configured before
              production launch.
            </p>
          </section>
    </LegalLayout>
  );
}
