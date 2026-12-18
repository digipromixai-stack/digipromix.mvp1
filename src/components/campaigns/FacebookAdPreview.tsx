export function FacebookAdPreview({
  pageName,
  pagePicture,
  subtitle = 'Sponsored · Facebook Feed Preview',
  primaryText,
  headline,
  offer,
  imageUrl,
  linkUrl,
  ctaLabel,
  onImageError,
}: {
  pageName: string
  pagePicture?: string | null
  subtitle?: string
  primaryText?: string | null
  headline?: string | null
  offer?: string | null
  imageUrl?: string | null
  linkUrl?: string | null
  ctaLabel?: string | null
  onImageError?: () => void
}) {
  const domain = (() => {
    if (!linkUrl) return 'digipromix.com'
    try { return new URL(linkUrl).hostname.replace(/^www\./, '') } catch { return 'digipromix.com' }
  })()

  return (
    <div className="border border-gray-200 rounded-xl bg-white overflow-hidden shadow-sm">
      <div className="px-3.5 py-2.5 flex items-center gap-2.5 border-b border-gray-100">
        {pagePicture ? (
          <img src={pagePicture} alt={pageName} className="w-9 h-9 rounded-full object-cover border border-gray-200 shrink-0" />
        ) : (
          <div className="w-9 h-9 rounded-full bg-blue-600 text-white font-bold text-sm flex items-center justify-center shrink-0">
            {(pageName[0] ?? 'M').toUpperCase()}
          </div>
        )}
        <div className="min-w-0">
          <p className="text-xs font-bold text-gray-900 truncate">{pageName}</p>
          <p className="text-[10px] text-gray-400">{subtitle}</p>
        </div>
      </div>

      {primaryText && (
        <p className="px-3.5 py-2.5 text-xs text-gray-800 whitespace-pre-wrap leading-relaxed">
          {primaryText}
        </p>
      )}

      {imageUrl && (
        <div className="bg-gray-100 border-y border-gray-100 max-h-60 overflow-hidden flex items-center justify-center">
          <img
            src={imageUrl}
            alt="Ad preview"
            onError={onImageError}
            className="w-full max-h-60 object-cover"
          />
        </div>
      )}

      {(headline || ctaLabel) && (
        <div className="px-3.5 py-2.5 bg-gray-50 border-t border-gray-100 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-wide text-gray-400 truncate">{domain}</p>
            {headline && <p className="text-xs font-bold text-gray-900 truncate">{headline}</p>}
            {offer && <p className="text-[11px] text-gray-500 truncate">{offer}</p>}
          </div>
          {ctaLabel && (
            <span className="shrink-0 text-[11px] font-semibold bg-gray-200 text-gray-800 px-3 py-1.5 rounded-md">
              {ctaLabel}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
