/* eslint-disable react-refresh/only-export-components */
import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom/server'
import { Route, Routes } from 'react-router-dom'
import { PrivacyPage } from './pages/PrivacyPage'
import { DataDeletionPage } from './pages/DataDeletionPage'
import { TermsPage } from './pages/TermsPage'
import { ImpressumPage } from './pages/ImpressumPage'
import { DpaPage } from './pages/DpaPage'
import { DataExportDocsPage } from './pages/DataExportDocsPage'
import { PUBLIC_PAGES } from './lib/publicPageMeta'

export { PUBLIC_PAGES }

export function renderRoute(url: string): string {
  return renderToString(
    <StaticRouter location={url}>
      <Routes>
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/data-deletion" element={<DataDeletionPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/dpa" element={<DpaPage />} />
        <Route path="/docs/data-export" element={<DataExportDocsPage />} />
        <Route path="/impressum" element={<ImpressumPage />} />
      </Routes>
    </StaticRouter>,
  )
}
