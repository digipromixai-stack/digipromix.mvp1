import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { formatDistanceToNow, format } from 'date-fns'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function timeAgo(date: string | Date) {
  return formatDistanceToNow(new Date(date), { addSuffix: true })
}

// English date format: 7 Feb 2027, 14:30
export function formatDate(date: string | Date) {
  return format(new Date(date), 'd MMM yyyy, HH:mm')
}

/** Short English date: 7 Feb 2027 */
export function formatShortDate(date: string | Date) {
  return new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

/** English integer format: 2591 → "2,591" */
export function formatInteger(n: number) {
  return Math.round(n).toLocaleString('en-US')
}

/** English number format with fixed decimals: 1234.5 → "1,234.50" */
export function formatDecimal(n: number, decimals = 2) {
  return n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
}

export function formatUrl(url: string) {
  try {
    return new URL(url).hostname.replace('www.', '')
  } catch {
    return url
  }
}

/**
 * Build a direct Meta Ads Manager URL scoped to the campaign's ad account
 * and pre-selecting the given Meta campaign ID.
 */
export function buildMetaAdsManagerUrl(
  accountId: string | null | undefined,
  metaCampaignId: string | null | undefined,
): string | null {
  if (!metaCampaignId) return null
  const actNumericId = accountId?.replace(/^act_/, '').trim() ?? ''
  return `https://adsmanager.facebook.com/adsmanager/manage/campaigns?${
    actNumericId ? `act=${encodeURIComponent(actNumericId)}&` : ''
  }selected_campaign_ids=${encodeURIComponent(metaCampaignId)}`
}

export function isExistingMetaPostCampaign(campaign: {
  meta_creative_source?: string | null
  meta_post_id?: string | null
}): boolean {
  return campaign.meta_creative_source === 'existing_post' || !!campaign.meta_post_id
}
