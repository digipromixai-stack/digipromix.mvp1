/**
 * Shared transactional email sender for Edge Functions.
 *
 * Uses Brevo (EU email provider, same provider configured in Supabase Auth
 * SMTP Settings) via its HTTPS API (`BREVO_API_KEY` + `EMAIL_FROM_ADDRESS`,
 * e.g. `no-reply@digipromix.com`). Falls back to Gmail API (`sendGmailEmail`)
 * only while `BREVO_API_KEY` is not yet set in Supabase secrets.
 */

import { sendGmailEmail } from './gmail.ts'

export interface SendEmailArgs {
  to: string
  subject: string
  html: string
  text?: string
  fromName?: string
  replyTo?: {
    email: string
    name?: string
  }
}

async function postBrevoEmail(payload: Record<string, unknown>, apiKey: string): Promise<{ ok: boolean; status: number; messageId?: string; errorMessage?: string }> {
  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'content-type': 'application/json',
        'api-key': apiKey,
      },
      body: JSON.stringify(payload),
    })

    const body = await res.json().catch(() => ({})) as { messageId?: string; message?: string; code?: string }
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        errorMessage: body.message ?? (JSON.stringify(body).slice(0, 200) || 'Unknown Brevo error'),
      }
    }
    return { ok: true, status: res.status, messageId: body.messageId ?? 'sent' }
  } catch (err) {
    return {
      ok: false,
      status: 0,
      errorMessage: err instanceof Error ? err.message : 'Network error',
    }
  }
}

async function sendBrevoEmail(args: SendEmailArgs, apiKey: string): Promise<string> {
  const fromAddress = Deno.env.get('EMAIL_FROM_ADDRESS') || 'no-reply@digipromix.com'
  const fromName = args.fromName || Deno.env.get('EMAIL_FROM_NAME') || 'DigiPromix AI'
  const textContent = args.text ?? args.html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()

  const payload: Record<string, unknown> = {
    sender: { email: fromAddress, name: fromName },
    to: [{ email: args.to }],
    subject: args.subject,
    htmlContent: args.html,
    textContent,
  }
  if (args.replyTo?.email?.trim()) {
    payload.replyTo = {
      email: args.replyTo.email.trim(),
      ...(args.replyTo.name?.trim() ? { name: args.replyTo.name.trim() } : {}),
    }
  }

  const firstAttempt = await postBrevoEmail(payload, apiKey)
  if (firstAttempt.ok) return firstAttempt.messageId ?? 'sent'

  console.error(`[brevo] Send failed (status ${firstAttempt.status}): ${firstAttempt.errorMessage} — retrying once`)
  await new Promise((resolve) => setTimeout(resolve, 300))

  const retryAttempt = await postBrevoEmail(payload, apiKey)
  if (retryAttempt.ok) return retryAttempt.messageId ?? 'sent'

  console.error(`[brevo] Retry failed (status ${retryAttempt.status}): ${retryAttempt.errorMessage}`)
  throw new Error(`Brevo send failed (${retryAttempt.status}): ${retryAttempt.errorMessage}`)
}

export async function sendEmail(args: SendEmailArgs): Promise<string> {
  const brevoApiKey = Deno.env.get('BREVO_API_KEY')?.trim()
  if (brevoApiKey) {
    return sendBrevoEmail(args, brevoApiKey)
  }
  return sendGmailEmail(args)
}
