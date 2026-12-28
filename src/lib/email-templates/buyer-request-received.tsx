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
  buyerName?: string
  storeName?: string
  requestKind?: string
  itemTitle?: string
  quantity?: number
  total?: string
}

const BuyerRequestReceivedEmail = ({
  buyerName,
  storeName = 'the seller',
  requestKind = 'order',
  itemTitle = 'your selected listing',
  quantity = 1,
  total,
}: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>We received your {requestKind} request for {itemTitle}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={kicker}>KNL MALL</Text>
        <Heading style={h1}>Request received</Heading>
        <Text style={text}>
          {buyerName ? `Hi ${buyerName},` : 'Hi,'} thanks for your {requestKind} request. We have
          passed it to <strong>{storeName}</strong> and they will contact you shortly.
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
        </Section>

        <Text style={footer}>
          If you did not make this request, you can ignore this email.
        </Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: BuyerRequestReceivedEmail,
  subject: (data: Record<string, any>) =>
    `We received your request for ${data['itemTitle'] ?? 'your listing'}`,
  displayName: 'Buyer — request received',
  previewData: {
    buyerName: 'Kofi',
    storeName: 'JSquare Autos',
    requestKind: 'order',
    itemTitle: 'Toyota Corolla 2015',
    quantity: 1,
    total: 'GHS 85,000',
  },
} satisfies TemplateEntry

export default BuyerRequestReceivedEmail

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
const footer = { fontSize: '12px', color: '#8a8f98', margin: '20px 0 0' }
