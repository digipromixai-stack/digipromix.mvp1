import { Link } from 'react-router-dom'
import { FileText, ArrowLeft } from 'lucide-react'
import { openCookieSettings } from '../components/ui/CookieConsent'

export function TermsPage() {
  const lastUpdated = '10.12.2026'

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
          <div className="inline-flex items-center gap-2 mb-4 px-3 py-1.5 rounded-full bg-violet-50 border border-violet-100">
            <FileText size={13} className="text-violet-600" />
            <span className="text-xs font-semibold text-violet-700">Terms of Service</span>
          </div>
          <h1 className="text-4xl font-black text-gray-900 tracking-tight mb-2">Terms of Service</h1>
          <p className="text-sm font-medium text-gray-700">DigiPromix AI</p>
          <p className="text-sm text-gray-500 mt-1">Last updated: {lastUpdated}</p>
        </div>

        <div className="prose prose-sm max-w-none text-gray-700 leading-relaxed space-y-6">
          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">1. Provider and scope</h2>
            <p>
              <strong>1.1</strong> These Terms of Service (&quot;Terms&quot;) govern the use of DigiPromix AI
              (&quot;DigiPromix&quot; or the &quot;Service&quot;), provided by{' '}
              <strong>Glyco IT UG (haftungsbeschränkt)</strong>, Kolonnenstraße 8, 10827 Berlin, Germany,
              registered with the Amtsgericht Charlottenburg (Berlin) under HRB 278607 B, managing director:
              Mehmooda Jasmine, email:{' '}
              <a href="mailto:info@glycoit.com" className="text-blue-600 hover:underline font-medium">
                info@glycoit.com
              </a>{' '}
              (&quot;Glyco IT&quot;, &quot;we&quot;, &quot;us&quot;).
            </p>
            <p className="mt-2">
              <strong>1.2</strong> DigiPromix is offered exclusively to businesses within the meaning of § 14
              of the German Civil Code (BGB), to legal entities under public law and to special funds under
              public law (&quot;Customer&quot;, &quot;you&quot;). It is not offered to consumers. By registering,
              you confirm that you act in your commercial or independent professional capacity.
            </p>
            <p className="mt-2">
              <strong>1.3</strong> These Terms apply exclusively. Your own terms and conditions do not apply, even
              if we do not object to them or provide the Service while aware of them, unless we expressly agree
              to them in text form.
            </p>
            <p className="mt-2">
              <strong>1.4</strong> Individual agreements with you, such as an order form or a separate offer, take
              priority over these Terms.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">2. Conclusion of contract and account</h2>
            <p>
              <strong>2.1</strong> The presentation of DigiPromix on our website is not a binding offer. By
              completing the registration, you make an offer to conclude a contract. The contract is concluded
              when we activate your account or confirm the registration by email.
            </p>
            <p className="mt-2">
              <strong>2.2</strong> You must provide complete and accurate information and keep it up to date.
              Each account belongs to one business. If you register on behalf of a company, you confirm that you
              are authorised to bind it.
            </p>
            <p className="mt-2">
              <strong>2.3</strong> You must keep your login details confidential and tell us without delay at{' '}
              <a href="mailto:info@glycoit.com" className="text-blue-600 hover:underline font-medium">
                info@glycoit.com
              </a>{' '}
              if you suspect misuse. You may invite team members; you are responsible for their use of the
              Service as for your own.
            </p>
            <p className="mt-2">
              <strong>2.4</strong> We may refuse registration without giving reasons.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">3. Pilot programme</h2>
            <p>
              <strong>3.1</strong> We currently offer DigiPromix free of charge as part of a pilot programme. We
              will announce the end of the pilot, and any paid plans, at least six weeks in advance in text
              form.
            </p>
            <p className="mt-2">
              <strong>3.2</strong> When the pilot ends, your account does not become a paid subscription
              automatically. It continues only if you actively choose a paid plan. Advertising costs you incur
              on third-party platforms (§ 5.4) are always your own.
            </p>
            <p className="mt-2">
              <strong>3.3</strong> If you don&apos;t choose a paid plan, we delete the data in your account 30
              days after the pilot ends. You can export your data before then (§ 12).
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">4. The Service</h2>
            <p>
              <strong>4.1</strong> DigiPromix is software provided as a service over the internet. Depending on
              your plan, it lets you monitor publicly accessible websites of competitors you select; receive
              alerts and suggested opportunities; draft ad copy, social posts and landing pages with the help
              of AI; publish landing pages and collect enquiries (leads); create and manage campaigns in your
              own connected advertising accounts, such as Meta and Google Ads; and view campaign results and
              analytics. The current scope is described on our website and in the app.
            </p>
            <p className="mt-2">
              <strong>4.2</strong> We provide the Service in its current version through a web browser. You
              don&apos;t receive software for installation.
            </p>
            <p className="mt-2">
              <strong>4.3</strong> We may develop the Service further and change features, as long as the main
              functions of your plan remain available and the change is reasonable for you. We will tell you in
              good time about changes that significantly affect your use.
            </p>
            <p className="mt-2">
              <strong>4.4</strong> We aim for an availability of 98 % per calendar month. This excludes
              scheduled maintenance, which we announce in advance where possible, and disruptions outside our
              control, such as failures of internet connections, hosting providers or third-party platforms and
              their interfaces (APIs).
            </p>
            <p className="mt-2">
              <strong>4.5</strong> Estimates shown in the Service, such as estimated revenue, leads, cost per
              click or return on investment, are non-binding forecasts based on benchmarks and models. We
              don&apos;t guarantee any particular advertising result, reach, number of leads or revenue.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">
              5. Meta, Google and other third-party platforms
            </h2>
            <p>
              <strong>5.1</strong> To publish campaigns, you connect your own accounts on third-party platforms,
              such as Meta (Facebook, Instagram) or Google Ads. You choose which business portfolios, Pages and
              ad accounts DigiPromix may access. You can withdraw access at any time under{' '}
              <strong>Settings → Integrations</strong> or in the platform&apos;s own settings.
            </p>
            <p className="mt-2">
              <strong>5.2</strong> We act on these platforms only on your instruction. New campaigns are created
              paused and run only once you activate them. You can pause, change or delete them at any time.
            </p>
            <p className="mt-2">
              <strong>5.3</strong> Your use of these platforms is governed by their own terms and policies, in
              particular Meta&apos;s Commercial Terms and Advertising Standards and the Google Ads policies. You
              are responsible for complying with them. The platforms decide independently whether to approve,
              reject or restrict ads or accounts; we have no influence on this.
            </p>
            <p className="mt-2">
              <strong>5.4</strong> Advertising costs (ad spend) are billed to you directly by the platforms and
              are not part of our fees. You set the budget for each campaign.
            </p>
            <p className="mt-2">
              <strong>5.5</strong> We are not responsible for the availability of third-party platforms or for
              changes to or restrictions of their interfaces. If a platform changes or restricts its interface,
              individual functions may be unavailable for a time.
            </p>
            <p className="mt-2">
              <strong>5.6</strong> If you choose &quot;Let DigiPromix run it&quot;, we publish the campaign on
              your behalf through an advertising account managed by us. Budget, fees and billing for this option
              are agreed with you in text form before the campaign starts.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">6. AI-generated content</h2>
            <p>
              <strong>6.1</strong> DigiPromix uses artificial intelligence, currently Google&apos;s Gemini
              models, to draft ad copy, headlines, social posts, landing page texts and recommendations
              (&quot;AI content&quot;). AI content is generated automatically and may be inaccurate, incomplete
              or unsuitable for your purposes.
            </p>
            <p className="mt-2">
              <strong>6.2</strong> You must review all AI content before you publish it; nothing is published
              without your action. You decide whether and in what form to use it, and you are responsible for
              the content you publish, in particular for statements about your offers, prices, availability and
              comparisons with competitors.
            </p>
            <p className="mt-2">
              <strong>6.3</strong> You are responsible for complying with the laws that apply to your
              advertising. These include the German Act against Unfair Competition (UWG), with its rules on
              comparative advertising and customer reviews; trademark and copyright law; the Price Indication
              Ordinance (PAngV); and sector-specific rules, for example for health services or real estate.
            </p>
            <p className="mt-2">
              <strong>6.4</strong> We instruct the AI not to use competitors&apos; names or trademarks in ad
              texts, but we cannot guarantee that every output complies with this.
            </p>
            <p className="mt-2">
              <strong>6.5</strong> Subject to § 17, you may use AI content created for you for your own business
              purposes. Similar content may be generated for other customers; we don&apos;t grant exclusivity.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">7. Competitor monitoring</h2>
            <p>
              <strong>7.1</strong> You may only add websites that are publicly accessible without a login. You
              are responsible for ensuring that monitoring the websites you add is lawful.
            </p>
            <p className="mt-2">
              <strong>7.2</strong> We don&apos;t circumvent technical access restrictions. We may refuse or remove
              websites, limit how often they are checked, or stop monitoring a website if its operator objects
              or there are indications that monitoring it is unlawful.
            </p>
            <p className="mt-2">
              <strong>7.3</strong> Monitoring results are for information only. We don&apos;t guarantee that
              every change is detected, or detected in time, or that classifications such as
              &quot;promotion&quot; or &quot;price change&quot; are correct.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">8. Landing pages and leads</h2>
            <p>
              <strong>8.1</strong> You can publish landing pages through DigiPromix and collect enquiries from
              visitors. For the personal data of these visitors (leads), you are the controller under the GDPR,
              and we process the data on your behalf. The Data Processing Agreement at{' '}
              <Link to="/dpa" className="text-blue-600 hover:underline">
                www.digipromix.com/dpa
              </Link>{' '}
              applies and forms part of the contract.
            </p>
            <p className="mt-2">
              <strong>8.2</strong> You are responsible for providing your own legal notice (Impressum) and
              privacy information on your landing pages, for obtaining any consents required, and for contacting
              leads lawfully, in particular in accordance with § 7 UWG for advertising by phone, email or
              messenger.
            </p>
            <p className="mt-2">
              <strong>8.3</strong> You must not publish content on landing pages that is unlawful, misleading or
              infringes third-party rights, including invented customer reviews or testimonials.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">
              9. Your obligations and acceptable use
            </h2>
            <p>
              <strong>9.1</strong> You must use the Service lawfully and in accordance with these Terms. In
              particular, you must not:
            </p>
            <ul className="list-disc pl-6 space-y-1.5 mt-2">
              <li>
                use the Service for misleading, unlawful or discriminatory advertising, or advertise products
                or services whose promotion is prohibited by law or by the platforms;
              </li>
              <li>upload or publish content that is unlawful or infringes third-party rights;</li>
              <li>
                access the Service or other customers&apos; data without authorisation, test its security without
                our consent, or circumvent technical limits;
              </li>
              <li>
                overload the Service, access it by automated means other than the interfaces we provide, or
                reverse engineer it, except where the law permits this;
              </li>
              <li>
                resell the Service or make it available to third parties, except to your team members and, for
                agencies, to the clients you manage under § 9.2.
              </li>
            </ul>
            <p className="mt-2">
              <strong>9.2</strong> If you use DigiPromix to run campaigns for your own clients, for example as
              an agency, you must be authorised by each client, and you are responsible for your clients&apos;
              compliance with these Terms.
            </p>
            <p className="mt-2">
              <strong>9.3</strong> If there are concrete indications that you are seriously violating these Terms
              or the law, we may temporarily block content or access to the extent necessary. We will inform you
              and take your legitimate interests into account. During a justified block, your payment obligation
              continues.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">10. Fees and payment</h2>
            <p>
              <strong>10.1</strong> The fees depend on the plan you choose and are shown on our pricing page at{' '}
              <Link to="/pricing" className="text-blue-600 hover:underline">
                www.digipromix.com/pricing
              </Link>{' '}
              and in the app when you order. All prices are net, plus statutory VAT.
            </p>
            <p className="mt-2">
              <strong>10.2</strong> Unless agreed otherwise, fees are payable in advance for each monthly billing
              period. Invoices are sent electronically.
            </p>
            <p className="mt-2">
              <strong>10.3</strong> If you are in default of payment, we may suspend access to the Service until
              payment is made, after a reminder giving you at least 14 days to pay. Our statutory rights remain
              unaffected.
            </p>
            <p className="mt-2">
              <strong>10.4</strong> We may change the fees for future billing periods with at least six
              weeks&apos; notice in text form. If you don&apos;t agree, you may terminate the contract with
              effect from the date the change takes effect. We will point this out in the notice.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">11. Term and termination</h2>
            <p>
              <strong>11.1</strong> Paid subscriptions run for the billing period you choose and renew
              automatically for the same period unless terminated.
            </p>
            <p className="mt-2">
              <strong>11.2</strong> You can terminate at any time with effect from the end of the current billing
              period, in the app under Settings or in text form, for example by email to{' '}
              <a href="mailto:info@glycoit.com" className="text-blue-600 hover:underline font-medium">
                info@glycoit.com
              </a>
              . We can terminate with one month&apos;s notice to the end of a billing period.
            </p>
            <p className="mt-2">
              <strong>11.3</strong> Each party&apos;s right to terminate for good cause without notice remains
              unaffected. Good cause for us exists in particular if you are more than two months in default
              with a payment, or if you seriously violate § 9 despite a warning.
            </p>
            <p className="mt-2">
              <strong>11.4</strong> Termination does not affect your rights under § 12.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">
              12. Data export, switching and deletion
            </h2>
            <p>
              <strong>12.1</strong> You can export your data at any time during the contract, using the export
              function in the app or on request to{' '}
              <a href="mailto:info@glycoit.com" className="text-blue-600 hover:underline font-medium">
                info@glycoit.com
              </a>
              . We provide it in a structured, commonly used, machine-readable format (CSV or JSON). The
              exportable data are:
            </p>
            <ul className="list-disc pl-6 space-y-1.5 mt-2">
              <li>your business profile and settings;</li>
              <li>your competitor list and the changes detected;</li>
              <li>opportunities and alerts;</li>
              <li>campaigns, ad texts, social posts and landing page content created in DigiPromix;</li>
              <li>leads collected through your landing pages;</li>
              <li>campaign results retrieved from your connected platforms;</li>
              <li>your team members and their roles.</li>
            </ul>
            <p className="mt-2">
              <strong>12.2</strong> Data relating to our internal operation are not exportable, in particular our
              software, AI prompts and models, scoring and estimation methods, system logs and security data.
              Excluding them does not hinder or delay a switch.
            </p>
            <p className="mt-2">
              <strong>12.3</strong> If you want to switch to another provider or to your own systems, or to
              have your data erased, tell us in text form. The notice period for starting a switch is one month.
              After that, we support you during a transitional period of up to 30 calendar days, in particular
              with the export and the information you need, and the Service remains available. If a switch is
              technically not possible within 30 days, we will tell you within 14 working days and propose an
              alternative period of no more than seven months. You may extend the transitional period once.
            </p>
            <p className="mt-2">
              <strong>12.4</strong> After the contract ends, your data remain available for export for 30
              calendar days. We then erase them within a further 30 days, unless we are legally required to keep
              them, for example invoices. On request, we erase them earlier once a switch is complete. Details
              are in our{' '}
              <Link to="/privacy" className="text-blue-600 hover:underline">
                Privacy Policy
              </Link>
              .
            </p>
            <p className="mt-2">
              <strong>12.5</strong> We don&apos;t charge for switching or data export.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">13. Defects</h2>
            <p>
              <strong>13.1</strong> We keep the Service in a condition suitable for contractual use and remedy
              defects within a reasonable time after they are reported. Please report defects in text form, with
              a description that allows us to reproduce them.
            </p>
            <p className="mt-2">
              <strong>13.2</strong> Strict liability for defects that already existed when the contract was
              concluded (§ 536a(1), first alternative, BGB) is excluded. Liability for fault is governed by § 14.
            </p>
            <p className="mt-2">
              <strong>13.3</strong> You may terminate because the Service is not provided (§ 543(2) sentence 1
              no. 1 BGB) only after we have been given a reasonable opportunity to remedy the defect and have
              failed to do so.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">14. Liability</h2>
            <p>
              <strong>14.1</strong> We are liable without limitation for damage caused intentionally or by gross
              negligence, for injury to life, body or health, under the German Product Liability Act, in the
              case of fraudulent concealment of a defect, and to the extent we have given a guarantee.
            </p>
            <p className="mt-2">
              <strong>14.2</strong> In the case of slight negligence, we are liable only for breaches of
              essential contractual obligations. Essential contractual obligations are those whose fulfilment
              makes the proper performance of the contract possible in the first place and on whose fulfilment
              you may regularly rely. In that case, our liability is limited to the damage that is foreseeable
              and typical for this type of contract.
            </p>
            <p className="mt-2">
              <strong>14.3</strong> Otherwise, our liability for slight negligence is excluded.
            </p>
            <p className="mt-2">
              <strong>14.4</strong> These limitations also apply in favour of our employees, representatives and
              agents.
            </p>
            <p className="mt-2">
              <strong>14.5</strong> For clarity: unless we are liable under § 14.1 or § 14.2, we are not
              responsible for the content of ads, landing pages or messages you publish, for decisions of
              third-party platforms (§ 5.3), or for advertising results not being achieved (§ 4.5).
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">15. Indemnity</h2>
            <p>
              <strong>15.1</strong> If third parties assert claims against us because of content you publish
              through DigiPromix, or because you use the Service in breach of these Terms or the law, you
              indemnify us against these claims, including reasonable costs of legal defence, insofar as you are
              responsible for the breach.
            </p>
            <p className="mt-2">
              <strong>15.2</strong> We will inform you of such claims without delay and give you the opportunity
              to defend against them.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">16. Confidentiality</h2>
            <p>
              <strong>16.1</strong> Each party will keep confidential all non-public information about the other
              party that it receives in connection with the contract, and use it only to perform the contract.
              This does not apply to information that is publicly known, was already known to the recipient, was
              lawfully received from third parties, or must be disclosed by law or court order.
            </p>
            <p className="mt-2">
              <strong>16.2</strong> This obligation continues for two years after the contract ends.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">17. Rights of use</h2>
            <p>
              <strong>17.1</strong> For the term of the contract, we grant you a non-exclusive, non-transferable
              and non-sublicensable right to use the Service for your business purposes in accordance with these
              Terms.
            </p>
            <p className="mt-2">
              <strong>17.2</strong> All rights in the Service, including software, design, databases and
              trademarks, remain with us or our licensors.
            </p>
            <p className="mt-2">
              <strong>17.3</strong> You keep all rights in the content you upload or create in DigiPromix
              (&quot;Customer content&quot;). You grant us the rights needed to provide the Service, in
              particular to store, process and display customer content, transmit it to the platforms you have
              connected, and publish your landing pages. This right ends with the contract, subject to § 12.
            </p>
            <p className="mt-2">
              <strong>17.4</strong> We may use suggestions and feedback you give us about the Service without
              restriction.
            </p>
            <p className="mt-2">
              <strong>17.5</strong> We don&apos;t use data from your connected Meta and Google accounts to train
              AI models.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">18. Data protection</h2>
            <p>
              <strong>18.1</strong> We process personal data in accordance with our Privacy Policy at{' '}
              <Link to="/privacy" className="text-blue-600 hover:underline">
                www.digipromix.com/privacy
              </Link>
              .
            </p>
            <p className="mt-2">
              <strong>18.2</strong> Where we process personal data on your behalf, in particular leads collected
              through your landing pages, the Data Processing Agreement under Art. 28 GDPR at{' '}
              <Link to="/dpa" className="text-blue-600 hover:underline">
                www.digipromix.com/dpa
              </Link>{' '}
              applies.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">19. Changes to these Terms</h2>
            <p>
              <strong>19.1</strong> We may change these Terms for the future if there is a valid reason, in
              particular changes in law or case law, changes to the terms of third-party platforms, or new
              functions of the Service. This clause does not cover changes to the main obligations (the scope of
              services and the fees); § 10.4 applies to fees.
            </p>
            <p className="mt-2">
              <strong>19.2</strong> We will send you the changed Terms in text form at least six weeks before
              they take effect, with the changes highlighted. If you don&apos;t object in text form before the
              effective date, the changes are deemed accepted. We will point out this consequence and your right
              to object in the notice.
            </p>
            <p className="mt-2">
              <strong>19.3</strong> If you object, the contract continues under the previous Terms. In that case,
              we may terminate the contract with one month&apos;s notice.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">20. Final provisions</h2>
            <p>
              <strong>20.1</strong> German law applies, excluding the UN Convention on Contracts for the
              International Sale of Goods (CISG).
            </p>
            <p className="mt-2">
              <strong>20.2</strong> If you are a merchant, a legal entity under public law or a special fund under
              public law, the exclusive place of jurisdiction for all disputes arising from or in connection with
              the contract is Berlin, Germany. We may also sue you at your general place of jurisdiction.
            </p>
            <p className="mt-2">
              <strong>20.3</strong> Declarations under the contract must be made in text form, for example by
              email, unless the law requires a stricter form.
            </p>
            <p className="mt-2">
              <strong>20.4</strong> You may assign rights under the contract to third parties only with our
              consent. § 354a of the German Commercial Code (HGB) remains unaffected.
            </p>
            <p className="mt-2">
              <strong>20.5</strong> If individual provisions of these Terms are or become invalid, the remaining
              provisions stay valid. The statutory provisions apply in place of the invalid provision.
            </p>
            <p className="mt-2">
              <strong>20.6</strong> These Terms are written in English.
            </p>
            <p className="mt-4">
              Questions about these Terms:{' '}
              <a href="mailto:info@glycoit.com" className="text-blue-600 hover:underline font-medium">
                info@glycoit.com
              </a>
            </p>
          </section>
        </div>

        {/* Footer links */}
        <div className="mt-12 pt-6 border-t border-gray-100 flex flex-wrap items-center justify-center gap-6">
          <Link to="/privacy" className="text-sm text-blue-600 hover:underline">
            View Privacy Policy →
          </Link>
          <Link to="/dpa" className="text-sm text-blue-600 hover:underline">
            View Data Processing Agreement →
          </Link>
          <Link to="/data-deletion" className="text-sm text-blue-600 hover:underline">
            Data Deletion Instructions →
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
