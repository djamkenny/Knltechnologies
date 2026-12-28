import * as React from 'react'
import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Section,
  Text,
} from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  fullName?: string | null
  email?: string
  userId?: string
  verifiedAt?: string
}

const AdminAccountActivatedEmail = ({
  fullName,
  email = 'Unknown email',
  userId = 'Unknown account',
  verifiedAt,
}: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>New KnL Mall client account activated</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={kicker}>KNL MALL — ACCOUNT ACTIVATION</Text>
        <Heading style={h1}>A client verified their account</Heading>
        <Text style={text}>
          The client completed email verification and can now access their KnL account.
        </Text>
        <Section style={details}>
          <Text style={row}><strong>Name:</strong> {fullName || 'Not provided'}</Text>
          <Text style={row}><strong>Email:</strong> {email}</Text>
          <Text style={row}><strong>Account ID:</strong> {userId}</Text>
          <Text style={row}>
            <strong>Activated:</strong> {verifiedAt || 'Just now'}
          </Text>
        </Section>
        <Text style={footer}>This activation is also recorded in the KnL Admin console.</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: AdminAccountActivatedEmail,
  subject: (data: Record<string, any>) =>
    `Account activated: ${data['fullName'] || data['email'] || 'New client'}`,
  displayName: 'Admin — account activated',
  to: 'enoch@knltechnologies.com',
  previewData: {
    fullName: 'Ama Mensah',
    email: 'ama@example.com',
    userId: 'client-account-id',
    verifiedAt: '4 September 2026, 4:30 PM UTC',
  },
} satisfies TemplateEntry

export default AdminAccountActivatedEmail

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, Helvetica, sans-serif' }
const container = { padding: '24px 26px', maxWidth: '560px' }
const kicker = { fontSize: '11px', letterSpacing: '1.5px', color: '#8a8f98', margin: '0 0 8px' }
const h1 = { fontSize: '22px', color: '#0b1120', margin: '0 0 16px' }
const text = { fontSize: '14px', color: '#3f444d', lineHeight: '1.6', margin: '0 0 16px' }
const details = { border: '1px solid #e3e6ea', borderRadius: '8px', padding: '16px 18px' }
const row = { fontSize: '14px', color: '#0b1120', lineHeight: '1.5', margin: '0 0 8px' }
const footer = { fontSize: '12px', color: '#8a8f98', margin: '20px 0 0' }