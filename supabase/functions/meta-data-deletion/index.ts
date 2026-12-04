/**
 * meta-data-deletion Edge Function
 *
 * Implements Meta's HTTPS Data Deletion Request Callback:
 *   https://developers.facebook.com/docs/development/create-an-app/app-dashboard/data-deletion-callback
 *
 * POST (application/x-www-form-urlencoded or JSON): { signed_request }
 *   -> verifies HMAC-SHA256 signature with META_APP_SECRET
 *   -> extracts app-scoped Meta user_id
 *   -> deletes stored Meta tokens and associated Meta Platform Data for matching users
 *   -> returns { url: "https://www.digipromix.com/data-deletion?code=...", confirmation_code }
 *
 * GET ?code=<confirmation_code>
 *   -> returns the recorded status for the Data Deletion status page
 */

import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { deleteLocalMetaData } from '../_shared/metaDeletion.ts'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (input.length % 4)) % 4)
  const binary = atob(padded)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

async function verifySignedRequest(
  signedRequest: string,
  appSecret: string,
): Promise<{ user_id?: string; algorithm?: string; issued_at?: number } | null> {
  const parts = signedRequest.split('.')
  if (parts.length !== 2) return null
  const [encodedSig, encodedPayload] = parts
  if (!encodedSig || !encodedPayload) return null

  const sigBytes = base64UrlToBytes(encodedSig)
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(appSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify'],
  )
  const valid = await crypto.subtle.verify(
    'HMAC',
    key,
    sigBytes,
    new TextEncoder().encode(encodedPayload),
  )
  if (!valid) return null

  const payloadJson = new TextDecoder().decode(base64UrlToBytes(encodedPayload))
  const payload = JSON.parse(payloadJson) as { user_id?: string; algorithm?: string; issued_at?: number }
  if (payload.algorithm && payload.algorithm.toUpperCase() !== 'HMAC-SHA256') return null
  return payload
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })

  try {
    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false } },
    )

    if (req.method === 'GET') {
      const url = new URL(req.url)
      const code = url.searchParams.get('code')?.trim()
      if (!code) return json({ error: 'code parameter required' }, 400)

      const { data, error } = await admin
        .from('data_deletion_requests')
        .select('confirmation_code, status, requested_at, completed_at')
        .eq('confirmation_code', code)
        .maybeSingle()

      if (error || !data) return json({ error: 'Deletion request not found' }, 404)
      return json(data)
    }

    if (req.method !== 'POST') {
      return json({ error: 'Method not allowed' }, 405)
    }

    let signedRequest: string | null = null
    const contentType = req.headers.get('content-type') ?? ''
    if (contentType.includes('application/x-www-form-urlencoded')) {
      const form = new URLSearchParams(await req.text())
      signedRequest = form.get('signed_request')
    } else if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData()
      const val = formData.get('signed_request')
      signedRequest = typeof val === 'string' ? val : null
    } else {
      const raw = await req.text()
      try {
        const parsed = JSON.parse(raw) as { signed_request?: string }
        signedRequest = parsed.signed_request ?? null
      } catch {
        const form = new URLSearchParams(raw)
        signedRequest = form.get('signed_request')
      }
    }

    if (!signedRequest) return json({ error: 'signed_request is required' }, 400)

    let appSecret = Deno.env.get('META_APP_SECRET') ?? null
    if (!appSecret) {
      const { data } = await admin.rpc('get_vault_secret', { secret_name: 'meta_app_secret' })
      appSecret = (data as string | null) ?? null
    }
    if (!appSecret) return json({ error: 'META_APP_SECRET is not configured' }, 500)

    const payload = await verifySignedRequest(signedRequest, appSecret)
    if (!payload?.user_id) return json({ error: 'Invalid signed_request' }, 400)

    const metaUserId = String(payload.user_id)
    const confirmationCode = crypto.randomUUID().replace(/-/g, '').slice(0, 16)
    const appUrl = Deno.env.get('APP_URL') ?? 'https://www.digipromix.com'

    // Find all DigiPromix users linked to this Meta app-scoped user ID
    const { data: rows, error: lookupErr } = await admin
      .from('ad_integrations')
      .select('user_id')
      .eq('platform', 'meta')
      .eq('meta_user_id', metaUserId)

    if (lookupErr) {
      console.warn('meta_user_id lookup warning:', lookupErr.message)
    }

    const userIds = [...new Set((rows ?? []).map((r) => r.user_id as string))]
    for (const uid of userIds) {
      await deleteLocalMetaData(admin, uid)
    }

    const completedAt = new Date().toISOString()
    await admin
      .from('data_deletion_requests')
      .insert({
        confirmation_code: confirmationCode,
        platform: 'meta',
        meta_user_id: metaUserId,
        deleted_user_count: userIds.length,
        status: 'completed',
        completed_at: completedAt,
      })
      .then(({ error }) => {
        if (error) console.warn('data_deletion_requests insert warning:', error.message)
      })

    return json({
      url: `${appUrl}/data-deletion?code=${confirmationCode}`,
      confirmation_code: confirmationCode,
    })
  } catch (err) {
    console.error('meta-data-deletion error:', err)
    return json({ error: 'Internal server error' }, 500)
  }
})
