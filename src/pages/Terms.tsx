import { LegalLayout } from "../components/layout/LegalLayout";

/** Page publique /terms presentant les conditions d'utilisation B2B de ParkGrid LLC. */
export default function Terms() {
  return (
    <LegalLayout title="Terms of Service" lastUpdated="December 28, 2026">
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
              3. Operator Responsibilities, Call Recording Compliance, and Non-Emergency Notice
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
              <li>
                <strong className="font-medium text-white">No Emergency or 911 Service:</strong>{" "}
                ParkGrid Voice is strictly an operational parking assistance tool and is not an
                emergency dispatch or 911 service. It does not replace required emergency call
                boxes, fire alarms, elevator phones, or direct police, fire, and medical emergency
                systems on the property.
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
              7. Disclaimers, AI Limitations, and Limitation of Liability
            </h2>
            <p className="mt-3">
              Audit findings, revenue variance alerts, and ParkGrid Intelligence answers are
              operational decision-support tools derived from Customer-supplied files and do not
              constitute formal financial audits or legal advice. To the maximum extent permitted by
              law, the Service is provided "as is" and "as available", without implied warranties of
              merchantability or fitness for a particular purpose.
            </p>
            <p className="mt-3">
              AI-generated voice responses, call transcripts, and automated summaries may contain
              inaccuracies, misinterpretations, or omissions caused by background noise, accents,
              audio quality, or model limitations. ParkGrid Voice and ParkGrid Intelligence do not
              replace operator judgment, escalation staff, or on-site operational supervision.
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
            <h2 className="text-xl font-semibold text-white">8. Indemnification</h2>
            <p className="mt-3">
              The Customer agrees to defend, indemnify, and hold harmless ParkGrid LLC, its
              officers, employees, and suppliers from and against any third-party claims, class
              actions, damages, fines, and reasonable legal fees arising out of: (a) the Customer's
              failure to comply with applicable call recording, wiretapping, two-party consent
              (including California Invasion of Privacy Act / CIPA), or telecommunications laws
              (including TCPA); (b) missing or inaccurate on-site signage or pre-recording notices;
              or (c) property rules, automated gate-opening policies, or instructions configured by
              the Customer within the Service.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">9. Suspension and Termination</h2>
            <p className="mt-3">
              Either party may terminate an account or subscription upon notice in accordance with
              its commercial agreement. ParkGrid may suspend access immediately if an account poses
              a security risk, violates acceptable use rules, or exposes ParkGrid or third parties
              to legal liability. Upon termination, Customer Data may be exported or deleted in
              accordance with our Privacy Policy.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">10. Contact</h2>
            <p className="mt-3">
              Questions regarding these Terms of Service may be sent to:
            </p>
            <p className="mt-3 text-slate-200">
              ParkGrid LLC
              <br />
              Legal Inquiries:{" "}
              <a
                href="mailto:support@getparkgrid.com"
                className="text-electric-300 underline underline-offset-2 hover:text-white"
              >
                support@getparkgrid.com
              </a>
            </p>
          </section>
    </LegalLayout>
  );
}
