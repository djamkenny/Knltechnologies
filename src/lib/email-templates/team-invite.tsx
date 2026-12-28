import * as React from 'react'
import { Body, Button, Container, Head, Heading, Html, Preview, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  name?: string
  role?: string
  clientName?: string
  joinUrl?: string
}

const TeamInviteEmail = ({ name, role = 'team member', clientName = 'a client', joinUrl = 'https://knlmall.knltechnologies.com/auth?next=team' }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>You've been added to the KnL Technologies team</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={kicker}>KNL TECHNOLOGIES — TEAM INVITE</Text>
        <Heading style={h1}>You're on the team</Heading>
        <Text style={text}>
          {name ? `Hi ${name},` : 'Hi,'} you've been added as <b>{role}</b> on the {clientName} project.
          Your tasks are waiting in your team workspace.
        </Text>
        <Text style={text}>Sign in or create an account with this same email address to open it.</Text>
        <Button href={joinUrl} style={button}>Open my workspace</Button>
        <Text style={footer}>If you weren't expecting this, you can ignore this email.</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: TeamInviteEmail,
  subject: (d: Record<string, any>) => `You've been added to the ${d['clientName'] || 'KnL'} project team`,
  displayName: 'Team — workspace invite',
  previewData: { name: 'Kwame', role: 'content', clientName: 'J Square Autos', joinUrl: 'https://knlmall.knltechnologies.com/auth?next=team' },
} satisfies TemplateEntry

export default TeamInviteEmail

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, Helvetica, sans-serif' }
const container = { padding: '24px 26px', maxWidth: '560px' }
const kicker = { fontSize: '11px', letterSpacing: '1.5px', color: '#8a8f98', margin: '0 0 8px' }
const h1 = { fontSize: '22px', color: '#111111', margin: '0 0 16px' }
const text = { fontSize: '14px', color: '#3f444d', lineHeight: '1.6', margin: '0 0 16px' }
const button = { backgroundColor: '#111111', color: '#ffffff', padding: '12px 20px', fontSize: '14px', textDecoration: 'none', display: 'inline-block' }
const footer = { fontSize: '12px', color: '#8a8f98', margin: '24px 0 0' }
