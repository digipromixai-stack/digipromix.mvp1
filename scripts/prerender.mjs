import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const distDir = path.join(rootDir, 'dist')
const ssrDir = path.join(rootDir, 'dist-ssr')

function escapeHtmlAttr(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function escapeHtmlText(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function applyPageMeta(templateHtml, meta, bodyHtml) {
  const titleText = escapeHtmlText(meta.title)
  const titleAttr = escapeHtmlAttr(meta.title)
  const descAttr = escapeHtmlAttr(meta.description)
  const urlAttr = escapeHtmlAttr(meta.canonical)

  let html = templateHtml
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${titleText}</title>`)
    .replace(
      /<meta\s+name="title"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="title" content="${titleAttr}" />`,
    )
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="description" content="${descAttr}" />`,
    )
    .replace(
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
      `<link rel="canonical" href="${urlAttr}" />`,
    )
    .replace(
      /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:url" content="${urlAttr}" />`,
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:title" content="${titleAttr}" />`,
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:description" content="${descAttr}" />`,
    )
    .replace(
      /<meta\s+name="twitter:url"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:url" content="${urlAttr}" />`,
    )
    .replace(
      /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:title" content="${titleAttr}" />`,
    )
    .replace(
      /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:description" content="${descAttr}" />`,
    )

  if (!html.includes('<div id="root"></div>')) {
    throw new Error('Could not find <div id="root"></div> in dist/index.html')
  }
  html = html.replace('<div id="root"></div>', `<div id="root">${bodyHtml}</div>`)
  return html
}

async function main() {
  const ssrEntry = pathToFileURL(path.join(ssrDir, 'prerender.js')).href
  const { PUBLIC_PAGES, renderRoute } = await import(ssrEntry)
  const templateHtml = await fs.readFile(path.join(distDir, 'index.html'), 'utf8')

  for (const page of PUBLIC_PAGES) {
    const bodyHtml = renderRoute(page.path)
    const fullHtml = applyPageMeta(templateHtml, page, bodyHtml)
    const outPath = path.join(distDir, page.outFile)
    await fs.mkdir(path.dirname(outPath), { recursive: true })
    await fs.writeFile(outPath, fullHtml, 'utf8')
    console.log(`Pre-rendered ${page.path} -> dist/${page.outFile}`)
  }

  await fs.rm(ssrDir, { recursive: true, force: true })
}

main().catch((err) => {
  console.error('Prerender failed:', err)
  process.exit(1)
})
