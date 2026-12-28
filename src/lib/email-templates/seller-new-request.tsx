import * as React from 'react'
import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  sellerName?: string
  storeName?: string
  requestKind?: string
  itemTitle?: string
  quantity?: number
  total?: string
  buyerName?: string
  buyerEmail?: string
  buyerPhone?: string
  note?: string
  whatsappLink?: string
}

const SellerNewRequestEmail = ({
  sellerName,
  storeName = 'your storefront',
  requestKind = 'order',
  itemTitle = 'a listing',
  quantity = 1,
  total,
  buyerName = 'A customer',
  buyerEmail,
  buyerPhone,
  note,
  whatsappLink,
}: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>
      New {requestKind} request for {itemTitle} on {storeName}
    </Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={kicker}>KNL MALL — NEW LEAD</Text>
        <Heading style={h1}>New {requestKind} request</Heading>
        <Text style={text}>
          {sellerName ? `Hi ${sellerName},` : 'Hi,'} you have a new {requestKind} request on{' '}
          <strong>{storeName}</strong>.
        </Text>

        <Section style={card}>
          <Text style={row}>
            <strong>Item:</strong> {itemTitle}
          </Text>
          <Text style={row}>
            <strong>Quantity:</strong> {quantity}
          </Text>
          {total ? (
            <Text style={row}>
              <strong>Estimated total:</strong> {total}
            </Text>
          ) : null}
          <Hr style={hr} />
          <Text style={row}>
            <strong>Customer:</strong> {buyerName}
          </Text>
          {buyerEmail ? (
            <Text style={row}>
              <strong>Email:</strong>{' '}
              <Link href={`mailto:${buyerEmail}`} style={link}>
                {buyerEmail}
              </Link>
            </Text>
          ) : null}
          {buyerPhone ? (
            <Text style={row}>
              <strong>Phone:</strong> {buyerPhone}
            </Text>
          ) : null}
          {note ? (
            <Text style={row}>
              <strong>Note:</strong> {note}
            </Text>
          ) : null}
        </Section>

        {whatsappLink ? (
          <Text style={text}>
            <Link href={whatsappLink} style={link}>
              Reply on WhatsApp
            </Link>
          </Text>
        ) : null}

        <Text style={footer}>
          Respond quickly — leads convert best within the first hour.
        </Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: SellerNewRequestEmail,
  subject: (data: Record<string, any>) =>
    `New ${data['requestKind'] ?? 'order'} request: ${data['itemTitle'] ?? 'your listing'}`,
  displayName: 'Seller — new request',
  previewData: {
    sellerName: 'Ama',
    storeName: 'JSquare Autos',
    requestKind: 'order',
    itemTitle: 'Toyota Corolla 2015',
    quantity: 1,
    total: 'GHS 85,000',
    buyerName: 'Kofi Mensah',
    buyerEmail: 'kofi@example.com',
    buyerPhone: '+233 20 000 0000',
    note: 'Is the price negotiable?',
    whatsappLink: 'https://wa.me/233200000000',
  },
} satisfies TemplateEntry

export default SellerNewRequestEmail

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, Helvetica, sans-serif' }
const container = { padding: '24px 26px', maxWidth: '560px' }
const kicker = {
  fontSize: '11px',
  letterSpacing: '1.5px',
  color: '#8a8f98',
  margin: '0 0 8px',
}
const h1 = { fontSize: '22px', color: '#0b1120', margin: '0 0 16px' }
const text = { fontSize: '14px', color: '#3f444d', lineHeight: '1.6', margin: '0 0 16px' }
const card = {
  border: '1px solid #e3e6ea',
  borderRadius: '8px',
  padding: '16px 18px',
  margin: '0 0 20px',
}
const row = { fontSize: '14px', color: '#0b1120', margin: '0 0 8px', lineHeight: '1.5' }
const hr = { borderColor: '#e3e6ea', margin: '12px 0' }
const link = { color: '#0b6b4f', textDecoration: 'underline' }
const footer = { fontSize: '12px', color: '#8a8f98', margin: '20px 0 0' }
