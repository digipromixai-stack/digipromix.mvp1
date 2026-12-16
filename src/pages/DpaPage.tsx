import { Link } from 'react-router-dom'
import { ShieldCheck, ArrowLeft } from 'lucide-react'
import { openCookieSettings } from '../components/ui/CookieConsent'

export function DpaPage() {
  const lastUpdated = '16 December 2026'

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="border-b border-gray-100 bg-white/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 text-gray-700 hover:text-gray-900">
            <ArrowLeft size={16} />
            <span className="text-sm font-medium">Back to home</span>
          </Link>
          <Link to="/">
            <img src="/digipromix-logo.png" alt="DigiPromix AI" className="h-8 w-auto object-contain" />
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-12">
        {/* Title */}
        <div className="mb-10">
          <div className="inline-flex items-center gap-2 mb-4 px-3 py-1.5 rounded-full bg-indigo-50 border border-indigo-100">
            <ShieldCheck size={13} className="text-indigo-600" />
            <span className="text-xs font-semibold text-indigo-700">Art. 28 GDPR · Data Processing Agreement</span>
          </div>
          <h1 className="text-4xl font-black text-gray-900 tracking-tight mb-2">
            Data Processing Agreement (Art. 28 GDPR)
          </h1>
          <p className="text-sm font-medium text-gray-700">DigiPromix AI · Version 1.1</p>
          <p className="text-sm text-gray-500 mt-1">Last updated: {lastUpdated}</p>
        </div>

        <div className="prose prose-sm max-w-none text-gray-700 leading-relaxed space-y-6">
          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">1. Parties and scope</h2>
            <p>
              <strong>1.1</strong> This Data Processing Agreement (&quot;DPA&quot;) is concluded between the
              customer of DigiPromix AI (&quot;Controller&quot;) and{' '}
              <strong>Glyco IT UG (haftungsbeschränkt)</strong>, Kolonnenstraße 8, 10827 Berlin, Germany
              (&quot;Processor&quot;). It forms part of the contract on the use of DigiPromix AI under our{' '}
              <Link to="/terms" className="text-blue-600 hover:underline">
                Terms of Service (www.digipromix.com/terms)
              </Link>
              .
            </p>
            <p className="mt-2">
              <strong>1.2</strong> This DPA applies to all personal data that the Processor processes on
              behalf of the Controller when providing DigiPromix, as described in Annex 1. It does not apply
              where the Processor acts as a controller itself, for example for customer accounts and billing;
              our{' '}
              <Link to="/privacy" className="text-blue-600 hover:underline">
                Privacy Policy (www.digipromix.com/privacy)
              </Link>{' '}
              applies to that processing.
            </p>
            <p className="mt-2">
              <strong>1.3</strong> This DPA takes effect when the Controller accepts the Terms of Service. On
              request to{' '}
              <a href="mailto:info@glycoit.com" className="text-blue-600 hover:underline font-medium">
                info@glycoit.com
              </a>
              , we provide a copy signed by us.
            </p>
            <p className="mt-2">
              <strong>1.4</strong> In the event of a conflict regarding data protection, this DPA takes
              precedence over the Terms of Service.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">2. Duration</h2>
            <p>
              This DPA applies for as long as the Processor processes personal data on behalf of the Controller,
              and in any case for the term of the contract. Obligations concerning deletion and return (§ 11)
              continue until they are fulfilled.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">3. Instructions</h2>
            <p>
              <strong>3.1</strong> The Processor processes personal data only on documented instructions from
              the Controller, including with regard to transfers to third countries, unless EU or Member State
              law requires otherwise. In that case, the Processor informs the Controller of that legal
              requirement before processing, unless the law prohibits this.
            </p>
            <p className="mt-2">
              <strong>3.2</strong> The Controller&apos;s instructions are set out in the contract and this
              DPA, and are given through the Controller&apos;s use and settings of DigiPromix, for example by
              publishing a landing page, exporting leads or deleting them. Further instructions must be given
              in text form.
            </p>
            <p className="mt-2">
              <strong>3.3</strong> The Processor informs the Controller without delay if it considers that an
              instruction infringes the GDPR or other data protection law. It may suspend carrying out the
              instruction until the Controller confirms or changes it.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">4. Responsibilities of the Controller</h2>
            <p>
              <strong>4.1</strong> The Controller is responsible for the lawfulness of the processing, in
              particular for the legal basis, for informing data subjects (for example, a privacy notice on its
              landing pages), for obtaining any consents and for contacting leads lawfully.
            </p>
            <p className="mt-2">
              <strong>4.2</strong> The Controller informs the Processor without delay if it finds errors or
              irregularities in the processing.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">5. Confidentiality</h2>
            <p>
              The Processor ensures that all persons authorised to process the personal data have committed
              themselves to confidentiality or are under an appropriate statutory obligation of
              confidentiality.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">6. Security of processing</h2>
            <p>
              <strong>6.1</strong> The Processor takes the technical and organisational measures required under
              Art. 32 GDPR. They are described in Annex 2.
            </p>
            <p className="mt-2">
              <strong>6.2</strong> The Processor may adapt the measures to technical progress, provided that the
              level of protection is not reduced.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">7. Sub-processors</h2>
            <p>
              <strong>7.1</strong> The Controller gives the Processor general authorisation to engage
              sub-processors. The sub-processors engaged at the time this DPA takes effect are listed in
              Annex 3.
            </p>
            <p className="mt-2">
              <strong>7.2</strong> The Processor informs the Controller by email at least 30 days in advance of
              any intended addition or replacement of a sub-processor. The Controller may object within 14 days
              on reasonable data protection grounds. If the parties cannot find a solution, the Controller may
              terminate the contract with effect from the date of the change.
            </p>
            <p className="mt-2">
              <strong>7.3</strong> The Processor imposes on each sub-processor, by contract, the same data
              protection obligations as set out in this DPA. The Processor remains liable to the Controller for
              the performance of the sub-processor&apos;s obligations.
            </p>
            <p className="mt-2">
              <strong>7.4</strong> Ancillary services, such as telecommunications, postal services or
              maintenance of user hardware, are not sub-processing.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">8. Transfers outside the EEA</h2>
            <p>
              Personal data are primarily stored in the EU (Ireland). The Processor transfers personal data to
              a country outside the European Economic Area only if the conditions of Chapter V GDPR are met, in
              particular on the basis of an adequacy decision (including the certification of the recipient
              under the EU–U.S. Data Privacy Framework) or of the EU Standard Contractual Clauses, together with
              supplementary measures where required.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">9. Assistance</h2>
            <p>
              <strong>9.1</strong> Taking into account the nature of the processing, the Processor assists the
              Controller with appropriate technical and organisational measures in responding to requests from
              data subjects. DigiPromix lets the Controller view, export and delete leads itself. If a data
              subject contacts the Processor directly, the Processor forwards the request to the Controller
              without delay and does not respond itself unless instructed.
            </p>
            <p className="mt-2">
              <strong>9.2</strong> The Processor assists the Controller in complying with its obligations under
              Art. 32 to 36 GDPR (security, notification of personal data breaches, data protection impact
              assessments and prior consultation), taking into account the nature of the processing and the
              information available to the Processor.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">10. Personal data breaches</h2>
            <p>
              The Processor notifies the Controller without undue delay, and where possible within 48 hours,
              after becoming aware of a personal data breach affecting the Controller&apos;s data. The
              notification contains the information required under Art. 33(3) GDPR, as far as available;
              information that is not yet available is provided as soon as possible.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">11. Deletion and return</h2>
            <p>
              <strong>11.1</strong> After the provision of the services ends, the Processor deletes or returns
              all personal data, at the Controller&apos;s choice. The Controller can export its data for 30
              days after the contract ends (Terms of Service § 12). After that, the Processor deletes the data
              within a further 30 days, unless EU or Member State law requires storage. Copies in backups, if
              any, are deleted within the regular backup cycle.
            </p>
            <p className="mt-2">
              <strong>11.2</strong> On request, the Processor confirms the deletion in text form.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">12. Information and audits</h2>
            <p>
              <strong>12.1</strong> The Processor makes available to the Controller all information necessary
              to demonstrate compliance with Art. 28 GDPR.
            </p>
            <p className="mt-2">
              <strong>12.2</strong> The Processor allows and contributes to audits, including inspections, by
              the Controller or an auditor it mandates who is bound to confidentiality. Audits must be announced
              at least 14 days in advance, take place during normal business hours without disrupting
              operations, and are generally limited to once per year, unless there is a specific reason such
              as a personal data breach. The Processor may first provide documentation, certificates or a
              written self-assessment, if these are sufficient.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">13. Liability</h2>
            <p>
              Liability towards data subjects is governed by Art. 82 GDPR. Between the parties, the liability
              provisions of the Terms of Service (§ 14) apply.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">14. Final provisions</h2>
            <p>
              <strong>14.1</strong> German law applies. The place of jurisdiction is governed by the Terms of
              Service (§ 20.2).
            </p>
            <p className="mt-2">
              <strong>14.2</strong> Changes and additions to this DPA must be made in text form. § 19 of the
              Terms of Service applies to changes made by the Processor.
            </p>
            <p className="mt-2">
              <strong>14.3</strong> If individual provisions of this DPA are invalid, the remaining provisions
              stay valid.
            </p>
            <p className="mt-4">
              Data protection contact:{' '}
              <a href="mailto:info@glycoit.com" className="text-blue-600 hover:underline font-medium">
                info@glycoit.com
              </a>
            </p>
          </section>

          {/* Annex 1 */}
          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-10 mb-3">Annex 1: Description of the processing</h2>
            <div className="overflow-x-auto border border-gray-200 rounded-xl">
              <table className="w-full text-left border-collapse text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold text-gray-900 w-1/3">Item</th>
                    <th className="py-2.5 px-4 font-semibold text-gray-900">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-gray-900">Subject matter</td>
                    <td className="py-2.5 px-4">Hosting the Controller&apos;s landing pages, collecting enquiries, and storing, displaying, scoring and notifying the Controller about leads in DigiPromix</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-gray-900">Nature of processing</td>
                    <td className="py-2.5 px-4">Collection through web forms, storage, display, rule-based ranking and scoring, notification by email, export and deletion</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-gray-900">Purpose</td>
                    <td className="py-2.5 px-4">To enable the Controller to collect and manage enquiries from its marketing campaigns</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-gray-900">Data subjects</td>
                    <td className="py-2.5 px-4">Visitors to the Controller&apos;s landing pages; persons who submit an enquiry (leads)</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-gray-900">Personal data</td>
                    <td className="py-2.5 px-4">Name, email address, phone number, message content, time of submission, source campaign and landing page, referrer and UTM parameters, engagement signals, lead status and score, and optional cookie consent choice</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-gray-900">Special categories (Art. 9 GDPR)</td>
                    <td className="py-2.5 px-4">Not intended. The Controller must not use DigiPromix forms to ask for special categories of personal data, such as health data</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-gray-900">Duration</td>
                    <td className="py-2.5 px-4">For the term of the contract, until the Controller deletes the data or until deletion under § 11</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-gray-900">Place of storage</td>
                    <td className="py-2.5 px-4">EU (Ireland, eu-west-1)</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Annex 2 */}
          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-10 mb-3">
              Annex 2: Technical and organisational measures (Art. 32 GDPR)
            </h2>
            <div className="overflow-x-auto border border-gray-200 rounded-xl">
              <table className="w-full text-left border-collapse text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold text-gray-900 w-1/3">Area</th>
                    <th className="py-2.5 px-4 font-semibold text-gray-900">Measures</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-gray-900">Physical access</td>
                    <td className="py-2.5 px-4">Data is stored in the data centres of our hosting providers (Annex 3), which maintain their own physical security controls; we operate no physical servers of our own</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-gray-900">System access</td>
                    <td className="py-2.5 px-4">Login with email and password or Google sign-in; access to hosting and database consoles restricted to authorised staff</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-gray-900">Data access</td>
                    <td className="py-2.5 px-4">PostgreSQL Row-Level Security (RLS) isolates each workspace&apos;s data; role separation within workspaces (owner, member); OAuth tokens protected at rest via infrastructure-level encryption and access controls</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-gray-900">Transfer</td>
                    <td className="py-2.5 px-4">All connections encrypted with HTTPS (TLS); lead alert emails are sent through Brevo over TLS; workspace data exports delivered solely through private time-limited signed URLs (24-hour expiry)</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-gray-900">Input control</td>
                    <td className="py-2.5 px-4">Creation/update timestamps across records, audit logging of workspace exports (actor and timestamp in workspace_exports) and deletion requests (data_deletion_requests)</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-gray-900">Availability</td>
                    <td className="py-2.5 px-4">Cloud hosting with provider redundancy; automated daily database backups are currently not enabled on our active hosting tier, as disclosed in the Privacy Policy</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-gray-900">Separation</td>
                    <td className="py-2.5 px-4">Each customer&apos;s data is separated logically by workspace; isolated review/demo workspaces are kept strictly separate from customer workspaces</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-gray-900">Review</td>
                    <td className="py-2.5 px-4">Measures are reviewed at least once a year and after security incidents</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Annex 3 */}
          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-10 mb-3">Annex 3: Sub-processors</h2>
            <p className="mb-3">
              The following sub-processors are engaged specifically for services that process customer landing page or lead data:
            </p>
            <div className="overflow-x-auto border border-gray-200 rounded-xl">
              <table className="w-full text-left border-collapse text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold text-gray-900">Sub-processor</th>
                    <th className="py-2.5 px-4 font-semibold text-gray-900">Purpose</th>
                    <th className="py-2.5 px-4 font-semibold text-gray-900">Place of processing</th>
                    <th className="py-2.5 px-4 font-semibold text-gray-900">Safeguard for transfers outside the EEA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-gray-900">Supabase, Inc.</td>
                    <td className="py-2.5 px-4">Database, authentication, private file storage and backend functions</td>
                    <td className="py-2.5 px-4">EU (Ireland, eu-west-1)</td>
                    <td className="py-2.5 px-4">EU Standard Contractual Clauses / EU–U.S. Data Privacy Framework for incidental US support access</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-gray-900">Vercel Inc.</td>
                    <td className="py-2.5 px-4">Hosting and edge delivery of the web application and landing pages</td>
                    <td className="py-2.5 px-4">Global Edge / EU &amp; USA</td>
                    <td className="py-2.5 px-4">EU–U.S. Data Privacy Framework / EU Standard Contractual Clauses</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-gray-900">Google LLC (Google Workspace / Gmail)</td>
                    <td className="py-2.5 px-4">Sending lead alert emails to workspace owners (until 14 January 2027)</td>
                    <td className="py-2.5 px-4">EU / USA</td>
                    <td className="py-2.5 px-4">EU–U.S. Data Privacy Framework / EU Standard Contractual Clauses</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-gray-900">Sendinblue SAS (trading as Brevo), 9-17 rue Salneuve, 75017 Paris, France</td>
                    <td className="py-2.5 px-4">Sending lead alert emails to workspace owners (from 15 January 2027)</td>
                    <td className="py-2.5 px-4">EU</td>
                    <td className="py-2.5 px-4">Processing in the EU; any onward transfer under Brevo&apos;s DPA (EU Standard Contractual Clauses)</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-gray-500">
              Note: Brevo receives the lead data in the alert email (name, email, phone, message) only to deliver that email. Lead scoring is rule-based in our backend and does not send lead personal data to the Google Gemini API. Third-party services used solely for public competitor monitoring (Scrape.do, SerpAPI, Render) receive no lead data.
            </p>
            <p className="mt-4 text-xs text-gray-500">
              Version 1.1: Brevo added as sub-processor for lead alert emails from 15 January 2027; Google Gmail removed.
            </p>
          </section>
        </div>

        {/* Footer links */}
        <div className="mt-12 pt-6 border-t border-gray-100 flex flex-wrap items-center justify-center gap-6">
          <Link to="/terms" className="text-sm text-blue-600 hover:underline">
            View Terms of Service →
          </Link>
          <Link to="/privacy" className="text-sm text-blue-600 hover:underline">
            View Privacy Policy →
          </Link>
          <Link to="/docs/data-export" className="text-sm text-blue-600 hover:underline">
            Data Export Formats →
          </Link>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-gray-100 mt-16">
        <div className="max-w-3xl mx-auto px-6 py-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-gray-400">
            © {new Date().getFullYear()} Glyco IT UG (haftungsbeschränkt). All rights reserved.
          </p>
          <div className="flex items-center gap-4 text-xs text-gray-500">
            <Link to="/privacy" className="hover:text-gray-700">Privacy</Link>
            <Link to="/data-deletion" className="hover:text-gray-700">Data Deletion</Link>
            <Link to="/terms" className="hover:text-gray-700">Terms</Link>
            <Link to="/dpa" className="hover:text-gray-700">DPA</Link>
            <Link to="/impressum" className="hover:text-gray-700">Impressum</Link>
            <Link to="/docs" className="hover:text-gray-700">Docs</Link>
            <button type="button" onClick={openCookieSettings} className="hover:text-gray-700">Cookie Settings</button>
          </div>
        </div>
      </footer>
    </div>
  )
}
