// Sends a single email through Brevo's transactional email API.
// Docs: https://developers.brevo.com/reference/sendtransacemail
//
// Required secret (Supabase → Edge Functions → Secrets):
//   BREVO_API_KEY   – API key from Brevo → SMTP & API → API keys
// Optional secrets:
//   EMAIL_FROM_ADDRESS (default noreply@ledepost.com)
//   EMAIL_FROM_NAME    (default Ledepost)

export const SITE_NAME = 'Ledepost'
export const SITE_URL = 'https://ledepost.com'

export interface OutgoingEmail {
  to: string
  subject: string
  html: string
  text?: string
  headers?: Record<string, string>
  tags?: string[]
}

export async function sendWithBrevo(email: OutgoingEmail): Promise<{ messageId?: string }> {
  const apiKey = Deno.env.get('BREVO_API_KEY')
  if (!apiKey) throw new Error('BREVO_API_KEY is not configured')

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      'content-type': 'application/json',
      accept: 'application/json',
    },
    body: JSON.stringify({
      sender: {
        email: Deno.env.get('EMAIL_FROM_ADDRESS') ?? 'noreply@ledepost.com',
        name: Deno.env.get('EMAIL_FROM_NAME') ?? SITE_NAME,
      },
      to: [{ email: email.to }],
      subject: email.subject,
      htmlContent: email.html,
      ...(email.text ? { textContent: email.text } : {}),
      ...(email.headers ? { headers: email.headers } : {}),
      ...(email.tags ? { tags: email.tags } : {}),
    }),
  })

  const body = await res.text()
  if (!res.ok) {
    throw new Error(`Brevo responded ${res.status}: ${body.slice(0, 500)}`)
  }
  try {
    return JSON.parse(body)
  } catch {
    return {}
  }
}
