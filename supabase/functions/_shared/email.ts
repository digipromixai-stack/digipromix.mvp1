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
}

async function sendBrevoEmail(args: SendEmailArgs, apiKey: string): Promise<string> {
  const fromAddress = Deno.env.get('EMAIL_FROM_ADDRESS') || 'no-reply@digipromix.com'
  const fromName = args.fromName || Deno.env.get('EMAIL_FROM_NAME') || 'DigiPromix AI'
  const textContent = args.text ?? args.html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'accept': 'application/json',
      'content-type': 'application/json',
      'api-key': apiKey,
    },
    body: JSON.stringify({
      sender: { email: fromAddress, name: fromName },
      to: [{ email: args.to }],
      subject: args.subject,
      htmlContent: args.html,
      textContent,
    }),
  })

  const body = await res.json().catch(() => ({})) as { messageId?: string; message?: string; code?: string }
  if (!res.ok) {
    throw new Error(`Brevo send failed (${res.status}): ${body.message ?? JSON.stringify(body).slice(0, 200)}`)
  }
  return body.messageId ?? 'sent'
}

export async function sendEmail(args: SendEmailArgs): Promise<string> {
  const brevoApiKey = Deno.env.get('BREVO_API_KEY')?.trim()
  if (brevoApiKey) {
    return sendBrevoEmail(args, brevoApiKey)
  }
  return sendGmailEmail(args)
}
