import { createServerFn } from '@tanstack/react-start'
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware'
import { requireAdminScope } from '@/lib/account-scope.server'

export interface AccountActivationRecord {
  id: string
  user_id: string
  email: string
  full_name: string | null
  verified_at: string
  notified_at: string | null
  notification_status: string
}

export const finalizeMyAccountActivation = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: identity, error: identityError } = await context.supabase.auth.getUser()
    const user = identity.user
    if (identityError || !user || !user.email_confirmed_at || !user.email) {
      throw new Error('Your email has not been verified yet.')
    }

    const { supabaseAdmin } = await import('@/integrations/supabase/client.server')
    const { data: existing } = await supabaseAdmin
      .from('account_activations')
      .select('notification_status')
      .eq('user_id', user.id)
      .maybeSingle()

    const metadata = user.user_metadata as Record<string, unknown>
    const metadataName =
      (typeof metadata['contact_name'] === 'string' && metadata['contact_name']) ||
      (typeof metadata['full_name'] === 'string' && metadata['full_name']) ||
      (typeof metadata['name'] === 'string' && metadata['name']) ||
      null
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('full_name')
      .eq('id', user.id)
      .maybeSingle()
    const fullName = profile?.full_name ?? metadataName
    const verifiedAt = user.email_confirmed_at

    const { error: recordError } = await supabaseAdmin.from('account_activations').upsert(
      {
        user_id: user.id,
        email: user.email,
        full_name: fullName,
        verified_at: verifiedAt,
      },
      { onConflict: 'user_id' },
    )
    if (recordError) throw new Error('Your account was verified, but its activation could not be recorded.')

    const { ensureWorkspace } = await import('@/lib/workspace.server')
    await ensureWorkspace(user.id)

    if (existing?.notification_status === 'sent') return { ok: true }

    try {
      const { sendTemplateEmail } = await import('@/lib/email-templates/send-email')
      const result = await sendTemplateEmail('admin-account-activated', '', {
        idempotencyKey: `account-activated-${user.id}`,
        templateData: {
          fullName,
          email: user.email,
          userId: user.id,
          verifiedAt: new Date(verifiedAt).toLocaleString('en-GB', { timeZone: 'UTC' }) + ' UTC',
        },
      })
      await supabaseAdmin
        .from('account_activations')
        .update({
          notification_status: result.sent ? 'sent' : 'suppressed',
          notified_at: result.sent ? new Date().toISOString() : null,
        })
        .eq('user_id', user.id)
    } catch {
      await supabaseAdmin
        .from('account_activations')
        .update({ notification_status: 'failed' })
        .eq('user_id', user.id)
    }

    return { ok: true }
  })

export const listAccountActivations = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AccountActivationRecord[]> => {
    await requireAdminScope(context.supabase, context.userId)
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server')
    const { data, error } = await supabaseAdmin
      .from('account_activations')
      .select('id, user_id, email, full_name, verified_at, notified_at, notification_status')
      .order('verified_at', { ascending: false })
    if (error) throw new Error('Could not load account activations.')
    return data ?? []
  })