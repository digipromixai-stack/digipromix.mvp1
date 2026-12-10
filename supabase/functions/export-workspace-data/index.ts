/**
 * export-workspace-data Edge Function
 *
 * Allows the workspace owner ONLY to generate a complete machine-readable ZIP archive
 * (UTF-8 CSV + JSON, ISO 8601 dates) of the workspace's data under Art. 20 GDPR / EU Data Act.
 *
 * Security & limits:
 *   - Caller must be the workspace owner (role === 'owner' and organizations.owner_id === user.id when org exists)
 *   - Explicit user_id filtering on every exported table
 *   - Never exports OAuth access/refresh tokens, API keys, password hashes, internal prompts, scoring weights, or logs
 *   - Rate limit: max 1 export per hour per workspace
 *   - Stored privately in bucket `exports/{workspace_id}/{timestamp}.zip`
 *   - Signed download URL expires in 24 hours; archive objects older than 7 days are pruned
 */

import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { zipSync, strToU8 } from 'https://esm.sh/fflate@0.8.2'
import { sendGmailEmail } from '../_shared/gmail.ts'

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

function csvCell(val: unknown): string {
  if (val == null) return ''
  const str = typeof val === 'object' ? JSON.stringify(val) : String(val)
  return /[",\r\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str
}

function toCsv(headers: string[], rows: Array<Record<string, unknown>>): string {
  const headerLine = headers.map(csvCell).join(',')
  const bodyLines = rows.map((row) => headers.map((h) => csvCell(row[h])).join(','))
  return '\uFEFF' + [headerLine, ...bodyLines].join('\r\n')
}

function toIso(val: unknown): string {
  if (!val) return ''
  const d = new Date(String(val))
  return Number.isNaN(d.getTime()) ? String(val) : d.toISOString()
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  try {
    const authHeader = req.headers.get('Authorization') ?? ''
    const userClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } },
    )
    const { data: { user }, error: authErr } = await userClient.auth.getUser()
    if (authErr || !user) return json({ error: 'Unauthorized' }, 401)

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false } },
    )

    // Verify caller is workspace owner (never allow non-owner team members to export)
    const [{ data: resolvedBizId }, { data: resolvedRole }] = await Promise.all([
      userClient.rpc('current_business_id'),
      userClient.rpc('current_business_role'),
    ])
    const effectiveRole = (resolvedRole as string | null) ?? 'owner'
    const workspaceId = (resolvedBizId as string | null) ?? user.id

    if (effectiveRole !== 'owner' || workspaceId !== user.id) {
      return json({ error: 'Only the workspace owner can export all workspace data.' }, 403)
    }

    const { data: ownedOrg } = await admin
      .from('organizations')
      .select('id, owner_id, name, plan, created_at')
      .eq('owner_id', workspaceId)
      .maybeSingle()

    // Rate limit: 1 export per hour per workspace
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString()
    const { data: recentExport } = await admin
      .from('workspace_exports')
      .select('id, created_at')
      .eq('user_id', workspaceId)
      .gte('created_at', oneHourAgo)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (recentExport) {
      return json({
        error: 'Export limit reached (maximum 1 full export per hour per workspace). Please try again later.',
      }, 429)
    }

    // Prune export objects and records older than 7 days for this workspace
    const sevenDaysAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000
    const { data: existingFiles } = await admin.storage.from('exports').list(workspaceId, { limit: 100 })
    const expiredPaths = (existingFiles ?? [])
      .filter((f) => f.created_at && new Date(f.created_at).getTime() < sevenDaysAgoMs)
      .map((f) => `${workspaceId}/${f.name}`)
    if (expiredPaths.length > 0) {
      await admin.storage.from('exports').remove(expiredPaths)
    }
    await admin
      .from('workspace_exports')
      .delete()
      .eq('user_id', workspaceId)
      .lt('created_at', new Date(sevenDaysAgoMs).toISOString())

    // Explicit workspace-filtered queries (safe columns only — no tokens, keys, or hashes)
    const [
      profileRes,
      prefsRes,
      competitorsRes,
      changesRes,
      oppsRes,
      alertsRes,
      campaignsRes,
      leadsRes,
      perfRes,
      membersRes,
    ] = await Promise.all([
      admin
        .from('profiles')
        .select('id, full_name, business_name, website_url, industry, city, selling_point, main_offer, default_landing_page_url, advertiser_impressum_url, advertiser_privacy_url, value_per_lead, plan_type, created_at, updated_at')
        .eq('id', workspaceId)
        .maybeSingle(),
      admin
        .from('alert_preferences')
        .select('email_alerts, whatsapp_alerts, whatsapp_number, webhook_enabled, webhook_url, alert_on, created_at, updated_at')
        .eq('user_id', workspaceId)
        .maybeSingle(),
      admin
        .from('competitors')
        .select('id, name, website_url, industry, crawl_frequency, is_active, created_at, updated_at')
        .eq('user_id', workspaceId)
        .order('created_at', { ascending: false }),
      admin
        .from('detected_changes')
        .select('id, competitor_id, change_type, title, description, severity, campaign_score, detected_at')
        .eq('user_id', workspaceId)
        .order('detected_at', { ascending: false }),
      admin
        .from('opportunities')
        .select('id, title, description, industry, location, market_name, opportunity_score, expected_leads, estimated_cpc, estimated_cpl, recommended_budget, status, recommended_action, created_at, expires_at')
        .eq('user_id', workspaceId)
        .order('created_at', { ascending: false }),
      admin
        .from('alerts')
        .select('id, change_id, channel, status, sent_at, created_at')
        .eq('user_id', workspaceId)
        .order('created_at', { ascending: false }),
      admin
        .from('campaigns')
        .select('id, change_id, competitor_id, competitor_name, competitor_event, campaign_name, headline, ad_copy, social_copy, offer, keywords, landing_page_title, landing_page_cta, landing_page_body, landing_page_url, slug, template, published, industry, channels, status, daily_budget, target_city, target_country, target_radius_km, target_age_min, target_age_max, meta_objective, meta_campaign_id, google_campaign_id, advertiser_impressum_url, advertiser_privacy_url, whatsapp_number, leads_count, created_at, updated_at')
        .eq('user_id', workspaceId)
        .order('created_at', { ascending: false }),
      admin
        .from('leads')
        .select('id, campaign_id, name, email, phone, message, status, score, intent_level, source, utm_source, utm_medium, utm_campaign, created_at')
        .eq('user_id', workspaceId)
        .order('created_at', { ascending: false }),
      admin
        .from('campaign_performance')
        .select('date, campaign_id, platform, impressions, reach, clicks, spend, ctr, cpc, conversions')
        .eq('user_id', workspaceId)
        .order('date', { ascending: false }),
      ownedOrg
        ? admin
            .from('organization_members')
            .select('email, role, status, created_at, joined_at')
            .eq('organization_id', ownedOrg.id)
            .order('created_at', { ascending: true })
        : Promise.resolve({ data: [] as Array<Record<string, unknown>> }),
    ])

    const competitors = (competitorsRes.data ?? []) as Array<Record<string, unknown>>
    const compNameMap = new Map(competitors.map((c) => [String(c.id), String(c.name ?? '')]))

    const campaigns = (campaignsRes.data ?? []) as Array<Record<string, unknown>>
    const campNameMap = new Map(campaigns.map((c) => [String(c.id), String(c.campaign_name ?? '')]))

    const exportedAt = new Date().toISOString()
    const workspaceName = String((profileRes.data as Record<string, unknown> | null)?.business_name ?? ownedOrg?.name ?? 'DigiPromix Workspace')
    const origin = 'https://www.digipromix.com'

    const readme = [
      'DigiPromix AI — Workspace Data Export',
      '=====================================',
      `Format version: 1.0`,
      `Exported at (ISO 8601): ${exportedAt}`,
      `Workspace ID: ${workspaceId}`,
      `Workspace name: ${workspaceName}`,
      '',
      'Files included (UTF-8; dates in ISO 8601):',
      '- business_profile.json: Business profile details and alert settings (no credentials/tokens)',
      '- competitors.csv: id, name, website_url, industry, crawl_frequency, is_active, created_at, updated_at',
      '- changes.csv: id, competitor_id, competitor_name, change_type, title, description, severity, campaign_score, detected_at',
      '- opportunities.csv: id, title, description, industry, location, market_name, opportunity_score, expected_leads, estimated_cpc, estimated_cpl, recommended_budget, status, recommended_action, created_at, expires_at',
      '- alerts.csv: id, change_id, channel, status, sent_at, created_at',
      '- campaigns.json: Campaigns, ad copy, social posts, channels, budgets, targeting, and platform IDs',
      '- landing_pages.json: Hosted landing page titles, body copy, CTAs, slugs, URLs, and legal links',
      '- leads.csv: id, name, email, phone, message, status, score, intent_level, campaign_id, campaign_name, source, utm_source, utm_medium, utm_campaign, created_at',
      '- campaign_results.csv: date, campaign_id, campaign_name, platform, impressions, reach, clicks, spend, ctr, cpc, conversions',
      '- team_members.csv: email, role, status, invited_at, joined_at',
      '',
      'Format documentation: https://www.digipromix.com/docs/data-export',
    ].join('\r\n')

    const businessProfileJson = JSON.stringify({
      exported_at: exportedAt,
      workspace_id: workspaceId,
      organization: ownedOrg ? { id: ownedOrg.id, name: ownedOrg.name, plan: ownedOrg.plan, created_at: toIso(ownedOrg.created_at) } : null,
      profile: profileRes.data ?? null,
      alert_preferences: prefsRes.data ?? null,
    }, null, 2)

    const competitorsCsv = toCsv(
      ['id', 'name', 'website_url', 'industry', 'crawl_frequency', 'is_active', 'created_at', 'updated_at'],
      competitors.map((c) => ({ ...c, created_at: toIso(c.created_at), updated_at: toIso(c.updated_at) })),
    )

    const changes = (changesRes.data ?? []) as Array<Record<string, unknown>>
    const changesCsv = toCsv(
      ['id', 'competitor_id', 'competitor_name', 'change_type', 'title', 'description', 'severity', 'campaign_score', 'detected_at'],
      changes.map((ch) => ({
        ...ch,
        competitor_name: ch.competitor_id ? (compNameMap.get(String(ch.competitor_id)) ?? '') : '',
        detected_at: toIso(ch.detected_at),
      })),
    )

    const opps = (oppsRes.data ?? []) as Array<Record<string, unknown>>
    const oppsCsv = toCsv(
      ['id', 'title', 'description', 'industry', 'location', 'market_name', 'opportunity_score', 'expected_leads', 'estimated_cpc', 'estimated_cpl', 'recommended_budget', 'status', 'recommended_action', 'created_at', 'expires_at'],
      opps.map((o) => ({ ...o, created_at: toIso(o.created_at), expires_at: toIso(o.expires_at) })),
    )

    const alerts = (alertsRes.data ?? []) as Array<Record<string, unknown>>
    const alertsCsv = toCsv(
      ['id', 'change_id', 'channel', 'status', 'sent_at', 'created_at'],
      alerts.map((a) => ({ ...a, sent_at: toIso(a.sent_at), created_at: toIso(a.created_at) })),
    )

    const campaignsJson = JSON.stringify(
      campaigns.map((c) => ({
        id: c.id,
        campaign_name: c.campaign_name,
        status: c.status,
        channels: c.channels ?? [],
        daily_budget: c.daily_budget,
        industry: c.industry,
        competitor_name: c.competitor_name,
        competitor_event: c.competitor_event,
        headline: c.headline,
        ad_copy: c.ad_copy,
        social_copy: c.social_copy,
        offer: c.offer,
        keywords: c.keywords ?? [],
        targeting: {
          city: c.target_city,
          country: c.target_country,
          radius_km: c.target_radius_km,
          age_min: c.target_age_min,
          age_max: c.target_age_max,
          meta_objective: c.meta_objective,
        },
        platform_ids: {
          meta_campaign_id: c.meta_campaign_id,
          google_campaign_id: c.google_campaign_id,
        },
        created_at: toIso(c.created_at),
        updated_at: toIso(c.updated_at),
      })),
      null,
      2,
    )

    const landingPagesJson = JSON.stringify(
      campaigns.map((c) => ({
        campaign_id: c.id,
        campaign_name: c.campaign_name,
        slug: c.slug,
        published: c.published,
        landing_page_url: c.slug ? `${origin}/lp/${c.slug}` : c.landing_page_url,
        external_landing_page_url: c.landing_page_url,
        template: c.template,
        landing_page_title: c.landing_page_title,
        landing_page_body: c.landing_page_body,
        landing_page_cta: c.landing_page_cta,
        advertiser_impressum_url: c.advertiser_impressum_url,
        advertiser_privacy_url: c.advertiser_privacy_url,
        whatsapp_number: c.whatsapp_number,
        leads_count: c.leads_count,
        created_at: toIso(c.created_at),
      })),
      null,
      2,
    )

    const leads = (leadsRes.data ?? []) as Array<Record<string, unknown>>
    const leadsCsv = toCsv(
      ['id', 'name', 'email', 'phone', 'message', 'status', 'score', 'intent_level', 'campaign_id', 'campaign_name', 'source', 'utm_source', 'utm_medium', 'utm_campaign', 'created_at'],
      leads.map((l) => ({
        ...l,
        campaign_name: l.campaign_id ? (campNameMap.get(String(l.campaign_id)) ?? '') : '',
        created_at: toIso(l.created_at),
      })),
    )

    const perfRows = (perfRes.data ?? []) as Array<Record<string, unknown>>
    const resultsCsv = toCsv(
      ['date', 'campaign_id', 'campaign_name', 'platform', 'impressions', 'reach', 'clicks', 'spend', 'ctr', 'cpc', 'conversions'],
      perfRows.map((p) => ({
        ...p,
        campaign_name: p.campaign_id ? (campNameMap.get(String(p.campaign_id)) ?? '') : '',
      })),
    )

    const members = (membersRes.data ?? []) as Array<Record<string, unknown>>
    const memberRows = members.length > 0
      ? members.map((m) => ({
          email: m.email ?? '',
          role: m.role ?? 'member',
          status: m.status ?? 'active',
          invited_at: toIso(m.created_at),
          joined_at: toIso(m.joined_at),
        }))
      : [{
          email: user.email ?? '',
          role: 'owner',
          status: 'active',
          invited_at: toIso(user.created_at),
          joined_at: toIso(user.created_at),
        }]
    const membersCsv = toCsv(['email', 'role', 'status', 'invited_at', 'joined_at'], memberRows)

    const archive = zipSync({
      'README.txt': strToU8(readme),
      'business_profile.json': strToU8(businessProfileJson),
      'competitors.csv': strToU8(competitorsCsv),
      'changes.csv': strToU8(changesCsv),
      'opportunities.csv': strToU8(oppsCsv),
      'alerts.csv': strToU8(alertsCsv),
      'campaigns.json': strToU8(campaignsJson),
      'landing_pages.json': strToU8(landingPagesJson),
      'leads.csv': strToU8(leadsCsv),
      'campaign_results.csv': strToU8(resultsCsv),
      'team_members.csv': strToU8(membersCsv),
    })

    const safeStamp = exportedAt.replace(/[:.]/g, '-')
    const storagePath = `${workspaceId}/digipromix-export-${safeStamp}.zip`

    const { error: upErr } = await admin.storage
      .from('exports')
      .upload(storagePath, archive, { contentType: 'application/zip', upsert: false })
    if (upErr) throw new Error(`Storage upload failed: ${upErr.message}`)

    const expiresInSeconds = 24 * 60 * 60
    const { data: signed, error: signErr } = await admin.storage
      .from('exports')
      .createSignedUrl(storagePath, expiresInSeconds)
    if (signErr || !signed?.signedUrl) {
      throw new Error(`Signed URL creation failed: ${signErr?.message ?? 'unknown error'}`)
    }

    const expiresAt = new Date(Date.now() + expiresInSeconds * 1000).toISOString()

    await admin.from('workspace_exports').insert({
      user_id: workspaceId,
      requested_by: user.id,
      storage_path: storagePath,
      file_size_bytes: archive.byteLength,
    })

    if (user.email) {
      try {
        await sendGmailEmail({
          to: user.email,
          subject: `Your DigiPromix workspace data export (${workspaceName})`,
          text: [
            `Hello,`,
            ``,
            `Your full DigiPromix workspace data export for "${workspaceName}" is ready.`,
            `Note: This archive includes leads (personal data).`,
            ``,
            `Download link (valid for 24 hours):`,
            signed.signedUrl,
            ``,
            `This export file will be automatically deleted from storage after 7 days.`,
            `Format specification: https://www.digipromix.com/docs/data-export`,
          ].join('\n'),
          html: `<div style="font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;max-width:560px;margin:0 auto;color:#1f2937;"><h2 style="margin-bottom:8px;">Your DigiPromix workspace export is ready</h2><p style="font-size:14px;color:#4b5563;">The ZIP archive for <strong>${escapeHtml(workspaceName)}</strong> includes your business profile, competitors, changes, opportunities, alerts, campaigns, landing pages, leads (personal data), performance results, and team members.</p><p style="margin:20px 0;"><a href="${signed.signedUrl}" style="display:inline-block;background:#4f46e5;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600;font-size:14px;">Download Workspace Export (24h link)</a></p><p style="font-size:12px;color:#6b7280;">This link expires after 24 hours, and stored export files are deleted automatically after 7 days. See <a href="https://www.digipromix.com/docs/data-export">export format documentation</a>.</p></div>`,
        })
      } catch (mailErr) {
        console.warn('Workspace export email delivery warning (non-fatal):', mailErr)
      }
    }

    return json({
      download_url: signed.signedUrl,
      expires_at: expiresAt,
      expires_in_seconds: expiresInSeconds,
      file_name: `digipromix-export-${safeStamp}.zip`,
      file_size_bytes: archive.byteLength,
      files_count: 11,
    })
  } catch (err) {
    console.error('export-workspace-data error:', err)
    return json({ error: err instanceof Error ? err.message : 'Export failed' }, 500)
  }
})
