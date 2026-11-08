import * as React from 'npm:react@18.3.1'
import { renderAsync } from 'npm:@react-email/components@0.0.22'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { TEMPLATES } from '../_shared/transactional-email-templates/registry.ts'
import { sendWithBrevo } from '../_shared/brevo.ts'

// Emails admin@spoovio.com when someone leaves feedback (About page).
//
// The email is built from the saved row in public.feedback, never from what
// the caller sends, so nobody can use this to send made-up emails. Each
// feedback row is emailed at most once (feedback.notified_at), only within 10
// minutes of being saved, and at most MAX_PER_HOUR emails go out per hour.
// Feedback beyond that is still saved and visible on the admin page.
//
// Body: { feedbackId } or the older { templateName, templateData: { message } }.
// Required secret: BREVO_API_KEY (see ../_shared/brevo.ts)

const MAX_PER_HOUR = 20

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') return json({ error: 'Invalid JSON in request body' }, 400)

  const templateName = body.templateName || body.template_name || 'feedback-notification'
  if (templateName !== 'feedback-notification') return json({ error: 'Unknown template' }, 404)
  const template = TEMPLATES[templateName]

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  })

  // 1. Find the saved feedback this request is about.
  const since = new Date(Date.now() - 10 * 60 * 1000).toISOString()
  const feedbackId = typeof body.feedbackId === 'string' ? body.feedbackId : null
  const message = typeof body.templateData?.message === 'string' ? body.templateData.message.trim() : ''
  let query = admin
    .from('feedback')
    .select('id, email, user_id, message, created_at')
    .is('notified_at', null)
    .gte('created_at', since)
    .order('created_at', { ascending: false })
    .limit(1)
  if (feedbackId) query = query.eq('id', feedbackId)
  else if (message) query = query.eq('message', message)
  else return json({ error: 'feedbackId is required' }, 400)

  const { data: rows, error: findError } = await query
  if (findError) {
    console.error('feedback lookup failed', findError.message)
    return json({ error: 'Could not send the notification' }, 500)
  }
  const row = rows?.[0]
  if (!row) return json({ success: false, reason: 'not_found' }, 404)

  // 2. Hourly cap.
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString()
  const { count, error: countError } = await admin
    .from('feedback')
    .select('id', { count: 'exact', head: true })
    .gte('notified_at', hourAgo)
  if (countError) {
    console.error('rate check failed', countError.message)
    return json({ error: 'Could not send the notification' }, 500)
  }
  if ((count ?? 0) >= MAX_PER_HOUR) {
    console.warn('feedback email skipped: hourly limit reached', { id: row.id })
    return json({ success: false, reason: 'rate_limited' }, 429)
  }

  // 3. Claim the row so it's only emailed once.
  const { data: claimed, error: claimError } = await admin
    .from('feedback')
    .update({ notified_at: new Date().toISOString() })
    .eq('id', row.id)
    .is('notified_at', null)
    .select('id')
  if (claimError) {
    console.error('could not mark feedback as notified', claimError.message)
    return json({ error: 'Could not send the notification' }, 500)
  }
  if (!claimed?.length) return json({ success: false, reason: 'already_sent' })

  // 4. Render from the saved row and send.
  const templateData = {
    message: String(row.message ?? '').slice(0, 2000),
    fromEmail: row.email ? `${row.email} (as typed by the sender)` : 'anonymous',
    userId: row.user_id ?? undefined,
    submittedAt: row.created_at,
  }
  const element = React.createElement(template.component, templateData)
  const html = await renderAsync(element)
  const text = await renderAsync(element, { plainText: true })
  const subject = 'New Ledepost feedback'

  try {
    await sendWithBrevo({ to: template.to!, subject, html, text, tags: ['transactional', templateName] })
  } catch (err) {
    console.error('Failed to send feedback email', { id: row.id, err: String(err) })
    // Let a retry try again.
    await admin.from('feedback').update({ notified_at: null }).eq('id', row.id)
    return json({ error: 'Failed to send email' }, 500)
  }

  console.log('Feedback email sent', { id: row.id })
  return json({ success: true })
})
