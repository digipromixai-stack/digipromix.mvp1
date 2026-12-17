/**
 * submit-lead Edge Function  (public — no JWT required)
 *
 * POST { slug, name?, email?, phone?, message? }
 *
 * Saves a lead from a public landing page.
 * - Looks up campaign by slug (must be published)
 * - Inserts into leads table
 * - Increments campaign.leads_count
 * - Sends WhatsApp alert via Twilio (if owner has number configured)
 */

import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { sendEmail } from '../_shared/email.ts'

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

interface ScoringInput {
  name:    string | null
  email:   string | null
  phone:   string | null
  message: string | null
  // Engagement signals (MVP 2.0 Lead Intent Scoring)
  time_on_page_seconds: number | null
  scroll_depth_pct:     number | null
  click_count:          number | null
  utm_source:           string | null
  utm_medium:           string | null
  referrer:             string | null
}

/**
 * MVP 2.0 Lead Intent Scoring
 * Combines form quality with engagement signals + UTM context to classify
 * leads as HOT / MEDIUM / LOW. Output: { score: 0-100, score_type, recommended_action }
 */
function scoreLeadIntent(i: ScoringInput & { is_returning_visitor?: boolean | null }): { score: number; score_type: 'HOT' | 'MEDIUM' | 'LOW'; recommended_action: string } {
  let s = 0

  // ── Form quality (max 50) ──
  if (i.name?.trim())    s += 5
  if (i.email?.trim())   s += 15
  if (i.phone?.trim())   s += 20
  if (i.message?.trim()) s += 10

  // ── Return visitor bonus (+15) — came back = high intent ──
  if (i.is_returning_visitor) s += 15

  // ── Engagement quality (max 30) ──
  const time = i.time_on_page_seconds ?? 0
  if (time >= 60)       s += 10                 // > 1 min = engaged
  else if (time >= 30)  s += 6
  else if (time >= 10)  s += 3

  const scroll = i.scroll_depth_pct ?? 0
  if (scroll >= 75)     s += 10                 // read most of the page
  else if (scroll >= 50) s += 6
  else if (scroll >= 25) s += 3

  const clicks = i.click_count ?? 0
  if (clicks >= 3)      s += 10                 // explored multiple CTAs
  else if (clicks >= 1) s += 5

  // ── Channel quality (max 20) ──
  // Paid traffic + branded referrals signal higher intent than organic strangers
  const src = (i.utm_source ?? '').toLowerCase()
  const med = (i.utm_medium ?? '').toLowerCase()
  if (med === 'cpc' || med === 'paid' || src === 'google' || src === 'meta' || src === 'facebook') s += 15
  else if (i.referrer?.trim())  s += 8           // referred from a known site
  else if (src)                 s += 5           // tagged organic

  s = Math.min(s, 100)

  let score_type: 'HOT' | 'MEDIUM' | 'LOW'
  let recommended_action: string
  if (s >= 70) {
    score_type = 'HOT'
    recommended_action = 'Contact within 5 minutes — high intent.'
  } else if (s >= 40) {
    score_type = 'MEDIUM'
    recommended_action = 'Follow up within 24 hours with personalised message.'
  } else {
    score_type = 'LOW'
    recommended_action = 'Add to nurture sequence — low immediate intent.'
  }

  return { score: s, score_type, recommended_action }
}

async function sendWhatsApp(
  accountSid: string,
  authToken: string,
  from: string,
  to: string,
  body: string,
) {
  const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${btoa(`${accountSid}:${authToken}`)}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ From: from, To: to, Body: body }),
  })
  return res.json()
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })

  try {
    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false } },
    )

    const body = await req.json()
    if (body?.action === 'public_meta') {
      const slugParam = typeof body.slug === 'string' ? body.slug.trim() : ''
      if (!slugParam) return json({ error: 'slug is required' }, 400)
      const { data: camp } = await admin
        .from('campaigns')
        .select('user_id, managed_business_name')
        .eq('slug', slugParam)
        .eq('published', true)
        .maybeSingle()
      if (!camp) return json({ business_name: null }, 404)
      const { data: prof } = await admin
        .from('profiles')
        .select('business_name')
        .eq('id', camp.user_id)
        .maybeSingle()
      const bizName = (prof?.business_name as string | null)?.trim()
        || (camp.managed_business_name as string | null)?.trim()
        || null
      return json({ business_name: bizName })
    }

    const {
      slug, name = null, email = null, phone = null, message = null,
      // MVP 2.0 — engagement + attribution signals (all optional, frontend may omit)
      time_on_page_seconds = null,
      scroll_depth_pct     = null,
      click_count          = null,
      utm_source             = null,
      utm_medium             = null,
      utm_campaign           = null,
      utm_content            = null,
      utm_term               = null,
      referrer               = null,
      is_returning_visitor   = false,
    } = body

    if (!slug) return json({ error: 'slug is required' }, 400)
    if (!name && !email && !phone) return json({ error: 'At least name, email or phone is required' }, 400)

    // Fetch campaign by slug (must be published)
    const { data: campaign, error: campErr } = await admin
      .from('campaigns')
      .select('id, user_id, campaign_name, competitor_name, competitor_id, published')
      .eq('slug', slug)
      .eq('published', true)
      .single()

    if (campErr || !campaign) return json({ error: 'Landing page not found' }, 404)

    // Rate-limit: same email OR phone on same campaign within last 5 minutes → silent success
    if (email || phone) {
      const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString()
      const dupQuery = admin
        .from('leads')
        .select('id', { count: 'exact', head: true })
        .eq('campaign_id', campaign.id)
        .gte('created_at', fiveMinAgo)
      if (email && phone) {
        dupQuery.or(`email.eq.${encodeURIComponent(email.trim())},phone.eq.${encodeURIComponent(phone.trim())}`)
      } else if (email) {
        dupQuery.eq('email', email.trim())
      } else if (phone) {
        dupQuery.eq('phone', phone.trim())
      }
      const { count: dupCount } = await dupQuery
      if ((dupCount ?? 0) > 0) return json({ success: true })
    }

    const { score, score_type, recommended_action } = scoreLeadIntent({
      name, email, phone, message,
      time_on_page_seconds, scroll_depth_pct, click_count,
      utm_source, utm_medium, referrer,
      is_returning_visitor,
    })

    // MVP 2.0 §Phase 6 Lead Intent Engine — store the same score on the new
    // intent_* columns (lowercase enum per CHECK constraint). Keep the legacy
    // score/score_type columns populated for backwards compat with old
    // dashboards / hooks until everyone's migrated.
    const intent_level: 'hot' | 'medium' | 'low' =
      score_type === 'HOT' ? 'hot' : score_type === 'MEDIUM' ? 'medium' : 'low'
    const intent_signals = {
      time_on_page_seconds: time_on_page_seconds ?? null,
      scroll_depth_pct:     scroll_depth_pct     ?? null,
      click_count:          click_count          ?? null,
      utm_source, utm_medium, utm_campaign, utm_content, utm_term,
      referrer,
      form_completeness: {
        has_name:    !!(name    && String(name).trim()),
        has_email:   !!(email   && String(email).trim()),
        has_phone:   !!(phone   && String(phone).trim()),
        has_message: !!(message && String(message).trim()),
      },
      is_returning_visitor: is_returning_visitor ?? false,
      scored_at: new Date().toISOString(),
    }

    // Insert lead
    const { data: lead, error: insertErr } = await admin
      .from('leads')
      .insert({
        user_id:       campaign.user_id,
        campaign_id:   campaign.id,
        competitor_id: campaign.competitor_id ?? null,
        name,
        email,
        phone,
        message,
        // Ad channel when the visitor came from a tagged ad (facebook / google),
        // otherwise the landing page itself
        source:        utm_source ? String(utm_source).toLowerCase().slice(0, 40) : 'landing_page',
        // Legacy (still read by some UI surfaces)
        score,
        score_type,
        recommended_action,
        // MVP 2.0 columns
        intent_level,
        intent_score: score,
        intent_signals,
        time_on_page_seconds,
        scroll_depth_pct,
        click_count,
        utm_source, utm_medium, utm_campaign, utm_content, utm_term,
        referrer,
        status:        'new',
      })
      .select()
      .single()

    if (insertErr || !lead) {
      console.error('Lead insert error:', insertErr)
      return json({ error: 'Failed to save lead' }, 500)
    }

    // Atomic increment (avoids lost updates if multiple leads arrive simultaneously)
    const { error: incErr } = await admin
      .rpc('increment_campaign_leads_count', { campaign_id_param: campaign.id })
    if (incErr) console.error('leads_count increment failed (non-fatal):', incErr.message)

    // Send Email + WhatsApp alerts (best-effort, fail-soft)
    try {
      const { data: prefs } = await admin
        .from('alert_preferences')
        .select('email_alerts, whatsapp_number, whatsapp_alerts')
        .eq('user_id', campaign.user_id)
        .maybeSingle()

      // Email alert via configured provider (Brevo when BREVO_API_KEY is set, else Gmail fallback)
      if (prefs?.email_alerts !== false) {
        try {
          const { data: userRes } = await admin.auth.admin.getUserById(campaign.user_id)
          const ownerEmail = userRes?.user?.email
          if (ownerEmail) {
            const appUrl = Deno.env.get('APP_URL') ?? 'https://www.digipromix.com'
            const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            const safeCampaign = esc(String(campaign.campaign_name ?? 'Campaign'))
            const detailRows = [
              name ? `<p style="margin:4px 0;"><strong>Name:</strong> ${esc(String(name))}</p>` : '',
              email ? `<p style="margin:4px 0;"><strong>Email:</strong> ${esc(String(email))}</p>` : '',
              phone ? `<p style="margin:4px 0;"><strong>Phone:</strong> ${esc(String(phone))}</p>` : '',
              message ? `<p style="margin:4px 0;"><strong>Message:</strong> ${esc(String(message))}</p>` : '',
            ].filter(Boolean).join('')

            await sendEmail({
              to: ownerEmail,
              replyTo: email && String(email).trim()
                ? {
                    email: String(email).trim(),
                    ...(name && String(name).trim() ? { name: String(name).trim() } : {}),
                  }
                : undefined,
              subject: `New Lead (${score}% intent) — ${campaign.campaign_name}`,
              html: `<!DOCTYPE html><html><body style="font-family:Inter,Arial,sans-serif;background:#f9fafb;padding:20px;"><div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;"><div style="background:#3525cd;color:#fff;padding:20px;"><h1 style="margin:0;font-size:18px;">New Lead Received</h1><p style="margin:4px 0 0;font-size:13px;opacity:0.85;">Campaign: ${safeCampaign} · Intent score: ${score}% (${score_type})</p></div><div style="padding:20px;color:#111827;font-size:14px;">${detailRows}<p style="margin-top:16px;"><a href="${appUrl}/leads" style="display:inline-block;background:#3525cd;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600;">View Lead in DigiPromix</a></p></div></div></body></html>`,
              text: [
                `New Lead Received (${score}% · ${score_type})`,
                `Campaign: ${campaign.campaign_name}`,
                name ? `Name: ${name}` : null,
                email ? `Email: ${email}` : null,
                phone ? `Phone: ${phone}` : null,
                message ? `Message: ${message}` : null,
                `View: ${appUrl}/leads`,
              ].filter(Boolean).join('\n'),
            })
          }
        } catch (emailErr) {
          console.error(
            'Lead email alert failed (non-critical):',
            emailErr instanceof Error ? emailErr.message : 'Unknown error',
          )
        }
      }

      if (prefs?.whatsapp_alerts && prefs.whatsapp_number) {
        const accountSid = Deno.env.get('TWILIO_ACCOUNT_SID')
        const authToken  = Deno.env.get('TWILIO_AUTH_TOKEN')
        const fromNum    = Deno.env.get('TWILIO_WHATSAPP_NUMBER') ?? 'whatsapp:+14155238886'

        if (accountSid && authToken) {
          const toNum = prefs.whatsapp_number.startsWith('whatsapp:')
            ? prefs.whatsapp_number
            : `whatsapp:${prefs.whatsapp_number}`

          const msgBody = [
            `🔥 New Lead! (Score: ${score}%)`,
            `Campaign: ${campaign.campaign_name}`,
            name    ? `Name: ${name}`    : null,
            email   ? `Email: ${email}`  : null,
            phone   ? `Phone: ${phone}`  : null,
            message ? `Message: ${message}` : null,
          ].filter(Boolean).join('\n')

          const wa = await sendWhatsApp(accountSid, authToken, fromNum, toNum, msgBody)
          if (wa.error_code) console.error('Twilio error:', wa.error_code, wa.message)
        } else {
          console.warn('WhatsApp alert skipped: TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN not configured')
        }
      }
    } catch (waErr) {
      console.error('Lead alerts failed (non-critical):', waErr)
    }

    return json({ success: true, lead_id: lead.id, score })
  } catch (err) {
    console.error('Unexpected error:', err)
    return json({ error: 'Internal server error' }, 500)
  }
})
