export interface PublicPageMeta {
  path: string
  outFile: string
  title: string
  description: string
  canonical: string
}

export const SITE_ORIGIN = 'https://www.digipromix.com'

export const DEFAULT_PAGE_META = {
  title: 'DigiPromix AI — AI-Powered Growth Engine for Modern Businesses',
  description:
    'Track competitors, detect market opportunities, launch AI-generated campaigns, and capture high-intent leads automatically — all from one platform. Built for Real Estate, Healthcare, Retail, Education, Restaurants & Modern Enterprises.',
  canonical: `${SITE_ORIGIN}/`,
}

export const PUBLIC_PAGES: PublicPageMeta[] = [
  {
    path: '/privacy',
    outFile: 'privacy.html',
    title: 'Privacy Policy — DigiPromix AI',
    description:
      'Privacy Policy for DigiPromix AI, operated by Glyco IT UG (haftungsbeschränkt). Learn how we collect, use, store and protect personal data and Meta and Google integration data.',
    canonical: `${SITE_ORIGIN}/privacy`,
  },
  {
    path: '/data-deletion',
    outFile: 'data-deletion.html',
    title: 'Delete your DigiPromix data — DigiPromix AI',
    description:
      'Instructions to disconnect Facebook, delete stored Meta Platform Data, or request full account deletion for DigiPromix AI.',
    canonical: `${SITE_ORIGIN}/data-deletion`,
  },
  {
    path: '/terms',
    outFile: 'terms.html',
    title: 'Terms of Service — DigiPromix AI',
    description:
      'Terms of Service for DigiPromix AI, operated by Glyco IT UG (haftungsbeschränkt).',
    canonical: `${SITE_ORIGIN}/terms`,
  },
  {
    path: '/dpa',
    outFile: 'dpa.html',
    title: 'Data Processing Agreement (Art. 28 GDPR) — DigiPromix AI',
    description:
      'Data Processing Agreement (Art. 28 GDPR) between DigiPromix AI customers and Glyco IT UG (haftungsbeschränkt), including technical measures and sub-processors.',
    canonical: `${SITE_ORIGIN}/dpa`,
  },
  {
    path: '/docs/data-export',
    outFile: 'docs/data-export.html',
    title: 'Workspace Data Export Formats — DigiPromix AI',
    description:
      'EU Data Act structured CSV and JSON export format specification for DigiPromix AI workspaces.',
    canonical: `${SITE_ORIGIN}/docs/data-export`,
  },
  {
    path: '/impressum',
    outFile: 'impressum.html',
    title: 'Impressum — DigiPromix AI',
    description:
      'Legal notice and provider identification for DigiPromix AI — Glyco IT UG (haftungsbeschränkt), Berlin, Germany.',
    canonical: `${SITE_ORIGIN}/impressum`,
  },
]
