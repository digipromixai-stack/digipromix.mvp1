import { Link } from 'react-router-dom'
import { FileArchive, ArrowLeft } from 'lucide-react'
import { openCookieSettings } from '../components/ui/CookieConsent'

const EXPORT_FILES = [
  {
    name: 'README.txt',
    format: 'Plain text (UTF-8)',
    contents: 'Export timestamp (ISO 8601), workspace ID and name, list of files, column descriptions, and format version (v1.0).',
  },
  {
    name: 'business_profile.json',
    format: 'JSON (UTF-8)',
    contents: 'Business profile details (name, website, industry, city, main offer, selling point, legal URLs, plan type) and notification preferences without OAuth tokens or secrets.',
  },
  {
    name: 'competitors.csv',
    format: 'CSV (UTF-8, header row)',
    contents: 'id, name, website_url, industry, crawl_frequency, is_active, created_at, updated_at.',
  },
  {
    name: 'changes.csv',
    format: 'CSV (UTF-8, header row)',
    contents: 'id, competitor_id, competitor_name, change_type, title, description, severity, campaign_score, detected_at.',
  },
  {
    name: 'opportunities.csv',
    format: 'CSV (UTF-8, header row)',
    contents: 'id, title, description, industry, location, market_name, opportunity_score, expected_leads, estimated_cpc, estimated_cpl, recommended_budget, status, recommended_action, created_at, expires_at.',
  },
  {
    name: 'alerts.csv',
    format: 'CSV (UTF-8, header row)',
    contents: 'id, change_id, channel, status, sent_at, created_at.',
  },
  {
    name: 'campaigns.json',
    format: 'JSON (UTF-8)',
    contents: 'All workspace campaigns including names, headlines, ad copy, social copy, offers, keywords, channels, status, daily budget, targeting parameters, and connected platform campaign IDs.',
  },
  {
    name: 'landing_pages.json',
    format: 'JSON (UTF-8)',
    contents: 'Landing page titles, body text, CTA labels, template, slug, published state, full URL, advertiser legal links, and WhatsApp contact number.',
  },
  {
    name: 'leads.csv',
    format: 'CSV (UTF-8, header row)',
    contents: 'id, name, email, phone, message, status, score, intent_level, campaign_id, campaign_name, source, utm_source, utm_medium, utm_campaign, created_at.',
  },
  {
    name: 'campaign_results.csv',
    format: 'CSV (UTF-8, header row)',
    contents: 'date, campaign_id, campaign_name, platform, impressions, reach, clicks, spend, ctr, cpc, conversions.',
  },
  {
    name: 'team_members.csv',
    format: 'CSV (UTF-8, header row)',
    contents: 'email, role, status, invited_at, joined_at.',
  },
]

export function DataExportDocsPage() {
  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="border-b border-gray-100 bg-white/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/docs" className="flex items-center gap-2 text-gray-700 hover:text-gray-900">
            <ArrowLeft size={16} />
            <span className="text-sm font-medium">Back to docs</span>
          </Link>
          <Link to="/">
            <img src="/digipromix-logo.png" alt="DigiPromix AI" className="h-8 w-auto object-contain" />
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-12">
        <div className="mb-10">
          <div className="inline-flex items-center gap-2 mb-4 px-3 py-1.5 rounded-full bg-indigo-50 border border-indigo-100">
            <FileArchive size={13} className="text-indigo-600" />
            <span className="text-xs font-semibold text-indigo-700">EU Data Act · Export Specification</span>
          </div>
          <h1 className="text-4xl font-black text-gray-900 tracking-tight mb-2">
            Workspace Data Export Formats
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Structured export specification pursuant to § 12 of our Terms of Service and Regulation (EU) 2023/2854 (Data Act).
          </p>
        </div>

        <div className="prose prose-sm max-w-none text-gray-700 leading-relaxed space-y-6">
          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-6 mb-3">How to export your workspace data</h2>
            <p>
              Workspace owners can generate a complete ZIP archive directly under{' '}
              <strong>Settings → Data &amp; privacy → Export all data</strong> (limited to one export per
              hour per workspace). The ZIP contains UTF-8 CSV files with header rows, ISO 8601 timestamps, and
              UTF-8 JSON files for structured records.
            </p>
            <p className="mt-2">
              Download links are private signed URLs valid for <strong>24 hours</strong>, sent in the app and
              by email to the workspace owner. Export archives are automatically deleted from storage after{' '}
              <strong>7 days</strong>. For manual switching or export assistance, email{' '}
              <a href="mailto:info@glycoit.com" className="text-blue-600 hover:underline font-medium">
                info@glycoit.com
              </a>
              .
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">Files included in the ZIP archive</h2>
            <div className="overflow-x-auto border border-gray-200 rounded-xl">
              <table className="w-full text-left border-collapse text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold text-gray-900">File</th>
                    <th className="py-2.5 px-4 font-semibold text-gray-900">Format</th>
                    <th className="py-2.5 px-4 font-semibold text-gray-900">Included Fields &amp; Contents</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {EXPORT_FILES.map((f) => (
                    <tr key={f.name}>
                      <td className="py-2.5 px-4 font-mono text-xs font-semibold text-gray-900 whitespace-nowrap">{f.name}</td>
                      <td className="py-2.5 px-4 text-xs text-gray-600 whitespace-nowrap">{f.format}</td>
                      <td className="py-2.5 px-4 text-xs text-gray-700">{f.contents}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 mt-8 mb-3">Excluded operational &amp; secret data</h2>
            <p>
              In accordance with § 12.2 of our Terms of Service, exports never include OAuth access or refresh
              tokens, API keys, password hashes, internal AI system prompts, proprietary scoring weights, or
              internal system logs.
            </p>
          </section>
        </div>

        <div className="mt-12 pt-6 border-t border-gray-100 flex flex-wrap items-center justify-center gap-6">
          <Link to="/terms" className="text-sm text-blue-600 hover:underline">
            View Terms of Service →
          </Link>
          <Link to="/dpa" className="text-sm text-blue-600 hover:underline">
            View Data Processing Agreement →
          </Link>
        </div>
      </main>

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
