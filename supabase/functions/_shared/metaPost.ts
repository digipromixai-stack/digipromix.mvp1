import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { META_GRAPH as GRAPH } from './config.ts'

export interface MetaPagePostData {
  id?: string
  message?: string
  created_time?: string
  full_picture?: string
  permalink_url?: string
  status_type?: string
  is_published?: boolean
  error?: { message?: string; code?: number }
}

export function normalizeMetaAccountId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  return trimmed.startsWith('act_') ? trimmed : `act_${trimmed}`
}

/**
 * Best-effort exchange of a Meta User token for a Page Access Token,
 * also returning the Page's display name and profile picture URL.
 */
export async function fetchPageAccessInfo(
  pageId: string,
  userToken: string,
): Promise<{ pageToken: string; pageName: string | null; pagePicture: string | null }> {
  let pageToken = userToken
  let pageName: string | null = null
  let pagePicture: string | null = null
  try {
    const res = await fetch(`${GRAPH}/${pageId}?fields=access_token,name,picture{url}`, {
      headers: { Authorization: `Bearer ${userToken}` },
    })
    const info = await res.json().catch(() => ({})) as {
      access_token?: string
      name?: string
      picture?: { data?: { url?: string } }
    }
    if (typeof info?.access_token === 'string' && info.access_token) {
      pageToken = info.access_token
    }
    if (typeof info?.name === 'string') pageName = info.name
    if (typeof info?.picture?.data?.url === 'string') pagePicture = info.picture.data.url
  } catch { /* fall back to user token */ }
  return { pageToken, pageName, pagePicture }
}

/**
 * Fetches metadata for a published Facebook Page post by its story ID (`{pageId}_{postId}`).
 */
export async function fetchMetaPagePost(
  storyId: string,
  token: string,
  includePublished = false,
): Promise<MetaPagePostData> {
  const baseFields = 'id,message,created_time,full_picture,permalink_url,status_type'
  const fields = includePublished ? `${baseFields},is_published` : baseFields
  try {
    const res = await fetch(`${GRAPH}/${storyId}?fields=${fields}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    const data = (await res.json().catch(() => ({}))) as MetaPagePostData
    if (data?.error && includePublished) {
      const retry = await fetch(`${GRAPH}/${storyId}?fields=${baseFields}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      return (await retry.json().catch(() => ({}))) as MetaPagePostData
    }
    return data
  } catch {
    return {}
  }
}

/**
 * Updates `campaigns` while gracefully stripping groups of optional columns
 * that may not yet exist if a migration hasn't been pushed yet.
 */
export async function updateCampaignWithColumnFallback(
  admin: SupabaseClient,
  campaignId: string,
  patch: Record<string, unknown>,
  optionalColumnGroups: string[][],
): Promise<{ error: { message?: string } | null }> {
  const current = { ...patch }
  let res = await admin.from('campaigns').update(current).eq('id', campaignId)
  if (!res.error) return { error: null }

  for (const cols of optionalColumnGroups) {
    const errMsg = res.error?.message ?? ''
    const hasMissingFromGroup = cols.some((col) => col in current && errMsg.includes(col))
    if (!hasMissingFromGroup) continue
    for (const col of cols) delete current[col]
    res = await admin.from('campaigns').update(current).eq('id', campaignId)
    if (!res.error) return { error: null }
  }

  return { error: res.error }
}
