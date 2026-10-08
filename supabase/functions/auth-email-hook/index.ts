// Supabase Auth "Send Email" hook.
// Supabase calls this function whenever it needs to send a sign-up, login,
// password-reset, invite, email-change or re-authentication email. We render
// our own templates and send them through Brevo.
//
// Docs: https://supabase.com/docs/guides/auth/auth-hooks/send-email-hook
//
// Required secrets:
//   SEND_EMAIL_HOOK_SECRET – shown in Supabase → Authentication → Hooks (starts with v1,whsec_)
//   BREVO_API_KEY          – see ../_shared/brevo.ts

import * as React from 'npm:react@18.3.1'
import { renderAsync } from 'npm:@react-email/components@0.0.22'
import { Webhook } from 'npm:standardwebhooks@1.0.0'
import { sendWithBrevo, SITE_NAME, SITE_URL } from '../_shared/brevo.ts'
import { SignupEmail } from '../_shared/email-templates/signup.tsx'
import { InviteEmail } from '../_shared/email-templates/invite.tsx'
import { MagicLinkEmail } from '../_shared/email-templates/magic-link.tsx'
import { RecoveryEmail } from '../_shared/email-templates/recovery.tsx'
import { EmailChangeEmail } from '../_shared/email-templates/email-change.tsx'
import { ReauthenticationEmail } from '../_shared/email-templates/reauthentication.tsx'

const EMAIL_SUBJECTS: Record<string, string> = {
  signup: 'Confirm your email',
  invite: "You've been invited",
  magiclink: 'Your login link',
  recovery: 'Reset your password',
  email_change: 'Confirm your new email',
  reauthentication: 'Your verification code',
}

const EMAIL_TEMPLATES: Record<string, React.ComponentType<any>> = {
  signup: SignupEmail,
  invite: InviteEmail,
  magiclink: MagicLinkEmail,
  recovery: RecoveryEmail,
  email_change: EmailChangeEmail,
  reauthentication: ReauthenticationEmail,
}

interface HookPayload {
  user: { email: string; new_email?: string }
  email_data: {
    token: string
    token_hash: string
    redirect_to: string
    email_action_type: string
    site_url: string
    token_new: string
    token_hash_new: string
  }
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function hookError(status: number, message: string): Response {
  return json({ error: { http_code: status, message } }, status)
}

// Link the reader clicks: Supabase verifies the token, then sends them on to redirect_to.
function verifyUrl(tokenHash: string, type: string, redirectTo: string): string {
  const base = Deno.env.get('SUPABASE_URL')!
  const params = new URLSearchParams({ token: tokenHash, type, redirect_to: redirectTo || SITE_URL })
  return `${base}/auth/v1/verify?${params.toString()}`
}

async function render(type: string, props: Record<string, unknown>) {
  const Template = EMAIL_TEMPLATES[type]
  const element = React.createElement(Template, props)
  const html = await renderAsync(element)
  const text = await renderAsync(element, { plainText: true })
  return { html, text }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return hookError(405, 'Method not allowed')

  const rawSecret = Deno.env.get('SEND_EMAIL_HOOK_SECRET')
  if (!rawSecret) {
    console.error('SEND_EMAIL_HOOK_SECRET is not configured')
    return hookError(500, 'Server configuration error')
  }

  // 1. Verify the request really comes from Supabase Auth.
  const body = await req.text()
  let payload: HookPayload
  try {
    const wh = new Webhook(rawSecret.replace('v1,whsec_', ''))
    payload = wh.verify(body, Object.fromEntries(req.headers)) as HookPayload
  } catch (err) {
    console.error('Invalid hook signature', err)
    return hookError(401, 'Invalid signature')
  }

  const { user, email_data } = payload
  const type = email_data.email_action_type
  if (!EMAIL_TEMPLATES[type]) {
    console.error('Unknown email type', type)
    return hookError(400, `Unknown email type: ${type}`)
  }

  // 2. Work out who gets which email.
  // For email changes with "Secure email change" on, Supabase sends two tokens.
  // Note: Supabase's field names are reversed for backward compatibility —
  // the current address uses token_hash_new, the new address uses token_hash.
  const messages: { to: string; tokenHash: string; token: string }[] = []
  if (type === 'email_change' && user.new_email) {
    if (email_data.token_hash_new) {
      messages.push({ to: user.email, tokenHash: email_data.token_hash_new, token: email_data.token })
      messages.push({ to: user.new_email, tokenHash: email_data.token_hash, token: email_data.token_new })
    } else {
      messages.push({ to: user.new_email, tokenHash: email_data.token_hash, token: email_data.token })
    }
  } else {
    messages.push({ to: user.email, tokenHash: email_data.token_hash, token: email_data.token })
  }

  // 3. Render and send.
  try {
    for (const m of messages) {
      const { html, text } = await render(type, {
        siteName: SITE_NAME,
        siteUrl: SITE_URL,
        recipient: m.to,
        email: m.to,
        oldEmail: user.email,
        newEmail: user.new_email,
        token: m.token,
        confirmationUrl: verifyUrl(m.tokenHash, type, email_data.redirect_to),
      })
      await sendWithBrevo({
        to: m.to,
        subject: EMAIL_SUBJECTS[type] ?? 'Notification',
        html,
        text,
        tags: ['auth', type],
      })
      console.log('Auth email sent', { type, to: m.to })
    }
  } catch (err) {
    console.error('Failed to send auth email', { type, err: String(err) })
    return hookError(500, 'Failed to send email')
  }

  return json({})
})
