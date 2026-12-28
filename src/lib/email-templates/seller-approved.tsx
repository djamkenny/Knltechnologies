import * as React from 'react'
import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  fullName?: string | null
  businessName?: string
  email?: string
  tempPassword?: string
  loginUrl?: string
  storeUrl?: string | null
}

const SellerApprovedEmail = ({
  fullName,
  businessName = 'your store',
  email = '',
  tempPassword = '',
  loginUrl = 'https://knlmall.knltechnologies.com/auth',
  storeUrl,
}: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>Your KnL Mall seller account is approved</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={kicker}>KNL MALL — SELLER APPROVAL</Text>
        <Heading style={h1}>{businessName} is approved</Heading>
        <Text style={text}>
          {fullName ? `Hi ${fullName},` : 'Hi,'} your application to sell on KnL Mall has been
          approved and your store has been created.
        </Text>
        <Section style={details}>
          <Text style={row}>
            <strong>Sign in:</strong> <Link href={loginUrl} style={link}>{loginUrl}</Link>
          </Text>
          <Text style={row}><strong>Email:</strong> {email}</Text>
          <Text style={row}><strong>Temporary password:</strong> {tempPassword}</Text>
          {storeUrl ? (
            <Text style={row}>
              <strong>Your store:</strong> <Link href={storeUrl} style={link}>{storeUrl}</Link>
            </Text>
          ) : null}
        </Section>
        <Text style={text}>
          Please sign in with this temporary password and change it straight away from your account
          settings. Do not share it with anyone.
        </Text>
        <Text style={footer}>
          If you did not apply to sell on KnL Mall, ignore this email and let us know.
        </Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: SellerApprovedEmail,
  subject: (data: Record<string, any>) =>
    `Your KnL Mall seller account is approved — ${data['businessName'] || 'sign in details inside'}`,
  displayName: 'Seller — approved with temporary password',
  previewData: {
    fullName: 'Ama Mensah',
    businessName: 'Ama Home Store',
    email: 'ama@example.com',
    tempPassword: 'Knl-4f2b9d7a',
    loginUrl: 'https://knlmall.knltechnologies.com/auth',
    storeUrl: 'https://knlmall.knltechnologies.com/market/ama-home-store',
  },
} satisfies TemplateEntry

export default SellerApprovedEmail

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, Helvetica, sans-serif' }
const container = { padding: '24px 26px', maxWidth: '560px' }
const kicker = { fontSize: '11px', letterSpacing: '1.5px', color: '#8a8f98', margin: '0 0 8px' }
const h1 = { fontSize: '22px', color: '#111111', margin: '0 0 16px' }
const text = { fontSize: '14px', color: '#3f444d', lineHeight: '1.6', margin: '0 0 16px' }
const details = {
  border: '1px solid #e3e6ea',
  borderRadius: '8px',
  padding: '16px 18px',
  backgroundColor: '#fffbe8',
}
const row = { fontSize: '14px', color: '#111111', lineHeight: '1.5', margin: '0 0 8px' }
const link = { color: '#111111' }
const footer = { fontSize: '12px', color: '#8a8f98', margin: '20px 0 0' }
