import { Link } from 'react-router-dom'
import { Shield, ArrowLeft } from 'lucide-react'
import { openCookieSettings } from '../components/ui/CookieConsent'

export function PrivacyPage() {
  const lastUpdated = 'December 16, 2026'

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
          <div className="inline-flex items-center gap-2 mb-4 px-3 py-1.5 rounded-full bg-blue-50 border border-blue-100">
            <Shield size={13} className="text-blue-600" />
            <span className="text-xs font-semibold text-blue-700">Privacy Policy</span>
          </div>
          <h1 className="text-4xl font-black text-gray-900 tracking-tight mb-2">Privacy Policy</h1>
          <p className="text-sm font-medium text-gray-700">DigiPromix AI</p>
          <p className="text-sm text-gray-500 mt-1">Last updated: {lastUpdated}</p>
        </div>

        <div className="prose prose-sm max-w-none text-gray-700 leading-relaxed space-y-6">
          <section>
            <p className="text-base">
              This Privacy Policy explains how <strong>Glyco IT UG (haftungsbeschränkt)</strong> collects,
              uses, stores and protects personal data when you visit the DigiPromix website, register for an
              account, use the DigiPromix platform, connect third-party services or interact with campaign
              landing pages operated through DigiPromix.
            </p>
            <p className="mt-3">
              It also explains your rights regarding your personal data and how you can request access to or
              deletion of your information.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">Who is responsible</h2>
            <p>The controller responsible for processing personal data in connection with DigiPromix AI is:</p>
            <div className="mt-3 p-4 bg-gray-50 border border-gray-100 rounded-xl text-sm">
              <strong>Glyco IT UG (haftungsbeschränkt)</strong><br />
              Kolonnenstraße 8<br />
              10827 Berlin<br />
              Germany
            </div>
            <p className="mt-3">
              DigiPromix AI is a product operated by Glyco IT UG (haftungsbeschränkt).
            </p>
            <p className="mt-2">
              For privacy-related questions, requests concerning your personal data or data deletion requests,
              please contact:{' '}
              <a href="mailto:info@glycoit.com" className="text-blue-600 hover:underline font-medium">
                info@glycoit.com
              </a>
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">1. Information We Collect</h2>
            <p>
              Depending on how you use DigiPromix, we may collect and process the following categories of
              information:
            </p>

            <h3 className="text-base font-semibold text-gray-900 mt-4 mb-2">1.1 Account and registration information</h3>
            <p>When you register for DigiPromix, we may collect:</p>
            <ul className="list-disc pl-6 space-y-1.5 mt-2">
              <li>Your name.</li>
              <li>Email address.</li>
              <li>Account identification information.</li>
              <li>Authentication information provided through your selected sign-in method.</li>
              <li>Business or organisation information that you provide during registration or account setup.</li>
            </ul>

            <h3 className="text-base font-semibold text-gray-900 mt-4 mb-2">1.2 Business and workspace information</h3>
            <p>To provide DigiPromix features, we may process information you provide about your business, such as:</p>
            <ul className="list-disc pl-6 space-y-1.5 mt-2">
              <li>Business or company name.</li>
              <li>Website address.</li>
              <li>Business description and industry.</li>
              <li>Products or services.</li>
              <li>Marketing objectives and campaign preferences.</li>
              <li>Information you enter when configuring campaigns or competitor monitoring.</li>
            </ul>

            <h3 className="text-base font-semibold text-gray-900 mt-4 mb-2">1.3 Campaign and advertising information</h3>
            <p>When you use DigiPromix campaign functionality, we may process:</p>
            <ul className="list-disc pl-6 space-y-1.5 mt-2">
              <li>Campaign names and descriptions.</li>
              <li>Advertising objectives and settings.</li>
              <li>Campaign budgets and scheduling information.</li>
              <li>Advertising content, headlines, images and creatives.</li>
              <li>Connected advertising account information.</li>
              <li>Campaign performance information and metrics.</li>
              <li>Information about campaign status and changes made through the platform.</li>
            </ul>

            <h3 className="text-base font-semibold text-gray-900 mt-4 mb-2">1.4 Lead and enquiry information</h3>
            <p>
              When visitors submit information through campaign landing pages or enquiry forms operated using
              DigiPromix, the information may include:
            </p>
            <ul className="list-disc pl-6 space-y-1.5 mt-2">
              <li>Names.</li>
              <li>Email addresses.</li>
              <li>Telephone numbers.</li>
              <li>Enquiry messages.</li>
              <li>Other information voluntarily submitted through the relevant form.</li>
            </ul>
            <p className="mt-2">
              This information is processed on behalf of the DigiPromix customer operating the relevant
              campaign, as explained in the section concerning personal data collected through campaign landing
              pages.
            </p>

            <h3 className="text-base font-semibold text-gray-900 mt-4 mb-2">1.5 Integration information</h3>
            <p>
              When you connect external services, we may receive and process account identifiers, access
              tokens, business asset information and other information covered by the permissions you grant.
            </p>
            <p className="mt-2">
              The specific information depends on the third-party service, the permissions authorised by you
              and the features you choose to use.
            </p>

            <h3 className="text-base font-semibold text-gray-900 mt-4 mb-2">1.6 Technical and usage information</h3>
            <p>
              When you access DigiPromix, technical information may be generated or collected to operate,
              secure and troubleshoot the platform. This may include:
            </p>
            <ul className="list-disc pl-6 space-y-1.5 mt-2">
              <li>Browser and device information.</li>
              <li>IP address and connection information.</li>
              <li>Access timestamps.</li>
              <li>Technical logs and error information.</li>
              <li>Information about interactions with the platform.</li>
            </ul>

            <h3 className="text-base font-semibold text-gray-900 mt-4 mb-2">1.7 Communications and support information</h3>
            <p>
              When you contact us for support or make a privacy request, we may process your email address, the
              content of your communication and information necessary to respond to your request.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">2. How We Use Your Information</h2>
            <p>We use personal data for the following purposes:</p>
            <ul className="list-disc pl-6 space-y-1.5 mt-2">
              <li>To create, authenticate and manage DigiPromix user accounts.</li>
              <li>To provide the platform features and services requested by users.</li>
              <li>To configure, create and manage advertising campaigns based on user instructions.</li>
              <li>To display campaign performance information and provide campaign recommendations.</li>
              <li>To connect and manage authorised third-party integrations.</li>
              <li>To collect and display enquiries submitted through campaign landing pages.</li>
              <li>To monitor publicly available competitor websites where users choose to use the competitor-monitoring functionality.</li>
              <li>To provide customer support and respond to enquiries.</li>
              <li>To maintain platform security, prevent abuse and investigate technical issues.</li>
              <li>To comply with applicable legal and regulatory obligations.</li>
            </ul>
            <p className="mt-3">
              We process personal data only for legitimate and disclosed purposes and do not sell personal data.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">3. Google Services and Google Account Data</h2>
            <p>
              DigiPromix allows users to authenticate using Google Sign-In and to connect their Google Ads
              account.
            </p>

            <h3 className="text-base font-semibold text-gray-900 mt-4 mb-2">3.1 Google Sign-In</h3>
            <p>
              When you choose Google Sign-In (<code className="text-xs bg-gray-100 px-1 py-0.5 rounded">openid</code>,{' '}
              <code className="text-xs bg-gray-100 px-1 py-0.5 rounded">email</code>,{' '}
              <code className="text-xs bg-gray-100 px-1 py-0.5 rounded">profile</code>), Google provides
              DigiPromix with basic account information, such as:
            </p>
            <ul className="list-disc pl-6 space-y-1.5 mt-2">
              <li>Your name.</li>
              <li>Your Google account email address.</li>
              <li>Your profile picture, where available.</li>
              <li>A Google account identifier.</li>
            </ul>
            <p className="mt-2">
              We use this information solely to authenticate you, create or connect your DigiPromix account and
              facilitate secure sign-in.
            </p>

            <h3 className="text-base font-semibold text-gray-900 mt-4 mb-2">3.2 Connected Google services</h3>
            <p>
              Where you explicitly connect your Google Ads account to DigiPromix, we request only the{' '}
              <strong>Google Ads scope</strong> (<code className="text-xs bg-gray-100 px-1 py-0.5 rounded">https://www.googleapis.com/auth/adwords</code>)
              to list your accessible Google Ads customer accounts, create paused Search campaigns you approve,
              pause/enable/delete campaigns when you instruct it to do so and retrieve campaign performance
              metrics (impressions, clicks, cost and conversions) for your dashboard.
            </p>
            <p className="mt-2">
              We also use the Google Gemini API to classify public competitor website changes and generate
              campaign copy from your business profile.
            </p>
            <p className="mt-2">
              We use Google user data only to provide the corresponding functionality within DigiPromix and in
              accordance with Google&apos;s applicable API Services User Data Policy, including Limited Use
              requirements. We do not sell Google user data, use it to train AI/ML models or use it for
              unrelated advertising purposes.
            </p>
            <p className="mt-2">
              Google&apos;s applicable policies are available at:{' '}
              <a
                href="https://developers.google.com/terms/api-services-user-data-policy"
                target="_blank"
                rel="noreferrer"
                className="text-blue-600 hover:underline break-all"
              >
                https://developers.google.com/terms/api-services-user-data-policy
              </a>
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">4. Meta (Facebook) Platform Data</h2>
            <p>
              When you connect your Meta account to DigiPromix through Facebook Login for Business, you
              authorise DigiPromix to access the business portfolios, Facebook Pages and advertising accounts
              that you select and have permission to access.
            </p>
            <p className="mt-2">
              Depending on the permissions you grant and the features you use, DigiPromix accesses and processes
              the following information:
            </p>
            <ul className="list-disc pl-6 space-y-2 mt-2">
              <li>
                <strong>Profile and email (<code className="text-xs bg-gray-100 px-1 py-0.5 rounded">public_profile</code>,{' '}
                <code className="text-xs bg-gray-100 px-1 py-0.5 rounded">email</code>):</strong> Basic account
                identifiers needed to complete the Facebook OAuth connection.
              </li>
              <li>
                <strong>Business portfolios (<code className="text-xs bg-gray-100 px-1 py-0.5 rounded">business_management</code>):</strong>{' '}
                The business portfolios you have access to, and the Facebook Pages and advertising accounts
                that belong to them. This allows you to choose which business assets DigiPromix uses.
              </li>
              <li>
                <strong>Published Page posts (<code className="text-xs bg-gray-100 px-1 py-0.5 rounded">pages_read_engagement</code>):</strong>{' '}
                Posts published on the Facebook Page you select, such as post text, images and publication
                dates. DigiPromix reads them only when you choose &quot;Use an existing post&quot; to promote
                a post you have already published. We do not read comments or follower information.
              </li>
              <li>
                <strong>Facebook Pages (<code className="text-xs bg-gray-100 px-1 py-0.5 rounded">pages_show_list</code>):</strong>{' '}
                The Facebook Pages you manage or have access to, including their names, identifiers and
                categories where available. This allows you to select the Page associated with your advertising
                activities.
              </li>
              <li>
                <strong>Advertising account and campaign information (<code className="text-xs bg-gray-100 px-1 py-0.5 rounded">ads_management</code>):</strong>{' '}
                Information about your connected advertising accounts (ID, name, status and currency), campaigns,
                ad sets, advertisements and creatives. This permission enables DigiPromix to create campaigns
                you approve and to edit budgets, pause, resume or delete campaigns when you instruct it to do so.
                New campaigns created through DigiPromix are initially created in a paused state (<code className="text-xs bg-gray-100 px-1 py-0.5 rounded">PAUSED</code>)
                and remain paused until you choose to activate them.
              </li>
              <li>
                <strong>Advertising performance information (<code className="text-xs bg-gray-100 px-1 py-0.5 rounded">ads_read</code>):</strong>{' '}
                Performance metrics made available by Meta, such as impressions, reach, clicks, advertising spend
                and available conversion results. DigiPromix uses this information to display campaign performance
                and provide rule-based recommendations and insights within your account.
              </li>
            </ul>

            <h3 className="text-base font-semibold text-gray-900 mt-4 mb-2">4.1 How we use and protect Meta Platform Data</h3>
            <p>We process Meta Platform Data only to provide the DigiPromix features you use.</p>
            <ul className="list-disc pl-6 space-y-1.5 mt-2">
              <li>We do not sell Meta Platform Data.</li>
              <li>We do not share Meta Platform Data with other DigiPromix customers or use it to advertise to other people.</li>
              <li>We do not use Meta Platform Data to train AI models.</li>
              <li>
                Meta Platform Data is stored in our application database infrastructure hosted by Supabase in
                the European Union (Ireland, <code className="text-xs bg-gray-100 px-1 py-0.5 rounded">eu-west-1</code>).
              </li>
              <li>Access tokens are protected at rest by infrastructure-level encryption and access controls.</li>
              <li>
                We may allow authorised service providers, such as our hosting provider, to process data solely
                as necessary to operate and secure DigiPromix.
              </li>
            </ul>

            <h3 className="text-base font-semibold text-gray-900 mt-4 mb-2">4.2 Disconnecting Facebook and deleting Meta Platform Data</h3>
            <p>
              You can disconnect Facebook at any time under <strong>Settings → Integrations → Meta Ads → Disconnect Facebook</strong>{' '}
              in DigiPromix.
            </p>
            <p className="mt-2">
              When you disconnect Facebook, we revoke DigiPromix&apos;s access and delete the stored Meta
              access token, the list of your business portfolios, Pages and ad accounts, and the campaign
              results we received from Meta from our active systems without undue delay, subject to
              applicable legal retention obligations.
            </p>
            <p className="mt-2">
              You can also remove DigiPromix in Facebook under{' '}
              <strong>Settings &amp; privacy → Settings → Business integrations</strong>. This revokes
              DigiPromix&apos;s authorisation to access your Meta account through that integration. It does not
              automatically delete information already stored in DigiPromix.
            </p>
            <p className="mt-2">
              To delete your Meta Platform Data or your entire DigiPromix account, follow:{' '}
              <Link to="/data-deletion" className="text-blue-600 hover:underline">
                https://www.digipromix.com/data-deletion
              </Link>
            </p>
            <p className="mt-2">
              Alternatively, email us at{' '}
              <a href="mailto:info@glycoit.com" className="text-blue-600 hover:underline font-medium">
                info@glycoit.com
              </a>.
            </p>
            <p className="mt-2">
              Campaigns already published remain in your own Meta advertising account, where you can delete them
              directly through Meta Ads Manager.
            </p>
            <p className="mt-2">
              Our use of Meta Platform Data complies with the applicable Meta Platform Terms and Developer
              Policies.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">5. Sharing of Personal Data</h2>
            <p>We do not sell personal data.</p>
            <p className="mt-2">
              We may share or make personal data available only where necessary for the operation of DigiPromix
              or for the purposes described in this Privacy Policy. This may include:
            </p>
            <ul className="list-disc pl-6 space-y-1.5 mt-2">
              <li>
                <strong>Hosting and infrastructure providers:</strong> Service providers that host, maintain and
                secure the DigiPromix platform, web crawler and database (including Supabase, Vercel and Render).
              </li>
              <li>
                <strong>Authorised integrations:</strong> Meta, Google and other third-party services that you
                choose to connect to DigiPromix.
              </li>
              <li>
                <strong>Email delivery provider (Brevo):</strong> Brevo (Sendinblue SAS, Paris, France) sends our
                emails on our behalf: account emails (sign-up confirmation, password reset, invitations) and lead
                alert emails. Brevo receives the recipient&apos;s name and email address, the content of the email
                and technical delivery data. Legal basis: Art. 6(1)(b) GDPR. Processing in the EU.
              </li>
              <li>
                <strong>Technical and AI service providers:</strong> Providers that help us maintain platform
                availability, security and AI-assisted content or intelligence features (including Google Gemini
                API, Scrape.do and SerpAPI).
              </li>
              <li>
                <strong>Legal and regulatory authorities:</strong> Where disclosure is required by applicable law
                or a valid legal request.
              </li>
            </ul>
            <p className="mt-3">
              Our service providers are permitted to process personal data only as necessary to provide their
              contracted services and subject to applicable data protection requirements.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">6. Legal Bases for Processing</h2>
            <p>We process personal data on the following legal bases under Article 6 GDPR:</p>
            <ul className="list-disc pl-6 space-y-2 mt-2">
              <li>
                <strong>Contract performance (Article 6(1)(b) GDPR):</strong> To register and manage your
                DigiPromix account, provide the services you request, connect integrations, manage advertising
                campaigns and deliver the features included in your subscription.
              </li>
              <li>
                <strong>Legitimate interests (Article 6(1)(f) GDPR):</strong> To maintain the security and
                reliability of DigiPromix, prevent abuse and fraudulent activities, troubleshoot technical
                problems and monitor publicly available competitor websites for the market-monitoring
                functionality offered by the service. We consider the rights and freedoms of individuals when
                relying on this legal basis.
              </li>
              <li>
                <strong>Consent (Article 6(1)(a) GDPR):</strong> To activate optional cookies, advertising pixels
                and measurement technologies that require consent. You may withdraw your consent at any time.
              </li>
              <li>
                <strong>Legal obligations (Article 6(1)(c) GDPR):</strong> To comply with applicable legal
                requirements, including accounting, tax and statutory record-retention obligations.
              </li>
            </ul>

            <h3 className="text-base font-semibold text-gray-900 mt-4 mb-2">
              Personal data collected through campaign landing pages
            </h3>
            <p>
              Where personal data, such as contact details or enquiries, is collected through campaign landing
              pages operated by our customers, the customer generally acts as the data controller and determines
              the purposes and means of processing.
            </p>
            <p className="mt-2">
              Glyco IT UG (haftungsbeschränkt) acts as the customer&apos;s data processor and processes this
              information only on the customer&apos;s documented instructions and in accordance with an
              applicable Data Processing Agreement pursuant to Article 28 GDPR.
            </p>
            <p className="mt-2">
              The customer is responsible for providing appropriate privacy information to visitors of its
              campaign landing pages and determining the applicable legal basis for collecting and using their
              information.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">7. Cookies and Advertising Measurement</h2>
            <p>
              DigiPromix may use cookies and local storage technologies that are necessary for the operation,
              security and functionality of the platform.
            </p>
            <p className="mt-2">
              Where optional analytics or advertising measurement technologies are configured, they are activated
              only after the visitor has provided the required consent through the cookie consent banner
              (Google Consent Mode v2 defaults to denied).
            </p>
            <p className="mt-2">
              Depending on the campaign configuration, these technologies may include the Meta Pixel or Google
              Ads measurement tools on campaign landing pages.
            </p>
            <p className="mt-2">
              Visitors can manage or withdraw their consent at any time using{' '}
              <button
                type="button"
                onClick={openCookieSettings}
                className="text-blue-600 hover:underline font-medium"
              >
                Cookie Settings
              </button>.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">8. Data Retention and Deletion</h2>
            <p>
              We retain personal data only for as long as necessary to provide DigiPromix, fulfil the purposes
              described in this Privacy Policy and comply with applicable legal obligations.
            </p>
            <p className="mt-2">
              When you request deletion of your DigiPromix account, we delete the associated account data from
              our active production systems, including account-related campaign records, integrations, stored
              access tokens, leads and monitoring history, without undue delay and no later than one month
              after verification of the request.
            </p>
            <p className="mt-2">
              Meta Platform Data and access tokens are handled promptly following disconnection, revocation of
              access or a valid deletion request, subject to applicable legal obligations.
            </p>
            <p className="mt-2">
              Certain information, such as invoices and accounting records, may have to be retained under
              applicable German law. Such information is kept only for the legally required retention period
              and is not used for unrelated purposes.
            </p>
            <p className="mt-2">
              Automated daily database backups are not currently enabled on our active hosting tier (<strong>0 days</strong>{' '}
              automated backup retention). Should automated disaster-recovery backups be enabled in the future,
              deleted information may remain in protected backups until the applicable backup expires or is
              overwritten; such backups are not used for ordinary business processing, and if a backup is
              restored, applicable deletion requests must be reapplied before the restored system is returned to
              normal operation.
            </p>
            <p className="mt-2">
              Files and objects stored separately through our hosting provider&apos;s storage services are
              subject to their own deletion and retention procedures.
            </p>
            <p className="mt-2">
              We may retain properly anonymised and aggregated analytics where individuals can no longer
              reasonably be identified or re-identified.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">9. Data Security</h2>
            <p>
              We implement appropriate technical and organisational measures to protect personal data against
              unauthorised access, alteration, disclosure, loss or destruction.
            </p>
            <p className="mt-2">
              These measures include Row-Level Security (RLS) access controls, HTTPS encryption in transit,
              secure authentication, infrastructure-level encryption at rest, monitoring and appropriate
              internal access restrictions.
            </p>
            <p className="mt-2">
              No method of electronic storage or transmission can be guaranteed to be completely secure. We
              continuously seek to maintain appropriate security measures for the DigiPromix platform.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">10. International Data Transfers</h2>
            <p>
              We seek to use service providers and infrastructure in accordance with applicable European data
              protection requirements.
            </p>
            <p className="mt-2">
              Where personal data is transferred outside the European Economic Area, we will ensure that an
              appropriate legal transfer mechanism and safeguards are in place, as required by the GDPR.
            </p>
            <p className="mt-2">
              Further information about relevant safeguards may be requested using the contact details provided
              in this Privacy Policy.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">11. Your Rights</h2>
            <p>Under applicable data protection law, you may have the right to:</p>
            <ul className="list-disc pl-6 space-y-1.5 mt-2">
              <li>Request access to your personal data.</li>
              <li>Request correction of inaccurate or incomplete personal data.</li>
              <li>Request deletion of your personal data.</li>
              <li>Request restriction of processing.</li>
              <li>Request portability of your personal data.</li>
              <li>Object to certain types of processing.</li>
              <li>Withdraw consent where processing is based on consent.</li>
            </ul>
            <p className="mt-3">
              You also have the right to lodge a complaint with a competent data protection supervisory
              authority.
            </p>
            <p className="mt-2">
              To delete your data, follow:{' '}
              <Link to="/data-deletion" className="text-blue-600 hover:underline">
                https://www.digipromix.com/data-deletion
              </Link>
            </p>
            <p className="mt-2">
              Alternatively, contact us at:{' '}
              <a href="mailto:info@glycoit.com" className="text-blue-600 hover:underline font-medium">
                info@glycoit.com
              </a>
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">12. Changes to This Privacy Policy</h2>
            <p>
              We may update this Privacy Policy from time to time to reflect changes in DigiPromix
              functionality, our data processing practices or applicable legal requirements.
            </p>
            <p className="mt-2">
              When we make material changes, we will update the publication date and provide additional
              information or notifications where required by applicable law.
            </p>
          </section>
        </div>

        {/* Footer link to data deletion and terms */}
        <div className="mt-12 pt-6 border-t border-gray-100 flex flex-wrap items-center justify-center gap-6">
          <Link to="/data-deletion" className="text-sm text-blue-600 hover:underline">
            Data Deletion Instructions →
          </Link>
          <Link to="/terms" className="text-sm text-blue-600 hover:underline">
            View Terms of Service →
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
