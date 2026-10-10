import * as React from 'npm:react@18.3.1'
import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Section,
  Text,
} from 'npm:@react-email/components@0.0.22'
import { EmailLogo } from '../email-templates/logo.tsx'
import type { TemplateEntry } from './registry.ts'

interface Props {
  message?: string
  fromEmail?: string
  userId?: string
  submittedAt?: string
}

const FeedbackNotification = ({ message, fromEmail, userId, submittedAt }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>New Ledepost feedback{fromEmail ? ` from ${fromEmail}` : ''}</Preview>
    <Body style={main}>
      <Container style={container}>
        <EmailLogo />
        <Heading style={h1}>New feedback received</Heading>
        <Text style={muted}>Someone just submitted feedback on Ledepost.</Text>

        <Section style={card}>
          <Text style={label}>Message</Text>
          <Text style={messageStyle}>{message || '(no message)'}</Text>
        </Section>

        <Hr style={hr} />

        <Section>
          <Text style={meta}>
            <strong>From:</strong> {fromEmail || 'anonymous'}
          </Text>
          {userId && (
            <Text style={meta}>
              <strong>User ID:</strong> {userId}
            </Text>
          )}
          {submittedAt && (
            <Text style={meta}>
              <strong>Submitted:</strong> {submittedAt}
            </Text>
          )}
        </Section>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: FeedbackNotification,
  subject: (data: Record<string, any>) =>
    `New Ledepost feedback${data?.fromEmail ? ` from ${data.fromEmail}` : ''}`,
  displayName: 'Ledepost Feedback',
  to: 'admin@spoovio.com',
  previewData: {
    message: 'Love the app! One small thing…',
    fromEmail: 'reader@example.com',
    submittedAt: new Date().toISOString(),
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif' }
const container = { padding: '24px', maxWidth: '560px', margin: '0 auto' }
const h1 = { fontSize: '20px', fontWeight: 700, color: '#0f172a', margin: '0 0 8px' }
const muted = { fontSize: '14px', color: '#64748b', margin: '0 0 16px' }
const card = {
  backgroundColor: '#f8fafc',
  border: '1px solid #e2e8f0',
  borderRadius: '8px',
  padding: '16px',
  margin: '12px 0',
}
const label = {
  fontSize: '11px',
  textTransform: 'uppercase' as const,
  letterSpacing: '0.06em',
  color: '#64748b',
  margin: '0 0 6px',
}
const messageStyle = { fontSize: '15px', color: '#0f172a', whiteSpace: 'pre-wrap' as const, margin: 0 }
const hr = { borderColor: '#e2e8f0', margin: '20px 0' }
const meta = { fontSize: '13px', color: '#334155', margin: '4px 0' }
