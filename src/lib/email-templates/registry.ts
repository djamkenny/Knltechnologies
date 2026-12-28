import type { ComponentType } from 'react'

export interface TemplateEntry {
  component: ComponentType<any>
  subject: string | ((data: Record<string, any>) => string)
  displayName?: string
  previewData?: Record<string, any>
  /** Fixed recipient — overrides caller-provided recipientEmail when set. */
  to?: string
}

/**
 * Template registry — maps template names to their React Email components.
 * Import and register new templates here after creating them in this directory.
 *
 * Example:
 *   import { template as welcomeTemplate } from './welcome'
 *   // then add to TEMPLATES: 'welcome': welcomeTemplate
 */
import { template as sellerNewRequestTemplate } from './seller-new-request'
import { template as buyerRequestReceivedTemplate } from './buyer-request-received'
import { template as adminAccountActivatedTemplate } from './admin-account-activated'
import { template as sellerApprovedTemplate } from './seller-approved'
import { template as teamInviteTemplate } from './team-invite'

export const TEMPLATES: Record<string, TemplateEntry> = {
  'seller-new-request': sellerNewRequestTemplate,
  'buyer-request-received': buyerRequestReceivedTemplate,
  'admin-account-activated': adminAccountActivatedTemplate,
  'seller-approved': sellerApprovedTemplate,
  'team-invite': teamInviteTemplate,
}

