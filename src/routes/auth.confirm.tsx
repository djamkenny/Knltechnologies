import { useEffect, useState } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { CheckCircle2, LoaderCircle, TriangleAlert } from 'lucide-react'
import { supabase } from '@/integrations/supabase/client'
import { finalizeMyAccountActivation } from '@/lib/account-activations.functions'
import { Button } from '@/components/ui/button'

export const Route = createFileRoute('/auth/confirm')({
  ssr: false,
  head: () => ({
    meta: [
      { title: 'Activate account — KnL Mall' },
      { name: 'description', content: 'Complete your KnL Mall account activation.' },
      { property: 'og:title', content: 'Activate account — KnL Mall' },
      { property: 'og:description', content: 'Complete your KnL Mall account activation.' },
      { property: 'og:type', content: 'website' },
      { name: 'robots', content: 'noindex, nofollow' },
      { name: 'twitter:card', content: 'summary' },
    ],
  }),
  component: AccountConfirmationPage,
})

type Status = 'working' | 'success' | 'error'

function AccountConfirmationPage() {
  const navigate = useNavigate()
  const [status, setStatus] = useState<Status>('working')
  const [message, setMessage] = useState('Securely activating your account…')

  useEffect(() => {
    let cancelled = false

    const confirm = async () => {
      try {
        const url = new URL(window.location.href)
        const code = url.searchParams.get('code')
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code)
          if (error) throw error
        }

        const hash = new URLSearchParams(url.hash.replace(/^#/, ''))
        const accessToken = hash.get('access_token')
        const refreshToken = hash.get('refresh_token')
        if (accessToken && refreshToken) {
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          })
          if (error) throw error
        }

        const { data, error } = await supabase.auth.getUser()
        if (error || !data.user?.email_confirmed_at) {
          throw new Error('This activation link is invalid or has expired. Please request a new email.')
        }

        await finalizeMyAccountActivation()
        if (cancelled) return
        window.history.replaceState({}, '', '/auth/confirm')
        setStatus('success')
        setMessage('Your email is verified and your account is ready.')
        window.setTimeout(() => {
          if (!cancelled) navigate({ to: '/os', search: { m: 'home' } as never, replace: true })
        }, 1200)
      } catch (error) {
        if (cancelled) return
        setStatus('error')
        setMessage(error instanceof Error ? error.message : 'Account activation failed.')
      }
    }

    void confirm()
    return () => {
      cancelled = true
    }
  }, [navigate])

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
      <section className="w-full max-w-md border border-border bg-card p-6 text-center">
        <div className="mx-auto flex size-10 items-center justify-center border border-border bg-muted">
          {status === 'working' ? <LoaderCircle className="animate-spin text-primary" /> : null}
          {status === 'success' ? <CheckCircle2 className="text-tier1" /> : null}
          {status === 'error' ? <TriangleAlert className="text-destructive" /> : null}
        </div>
        <h1 className="mt-4 text-lg font-semibold tracking-tight">
          {status === 'working' ? 'Activating account' : status === 'success' ? 'Account activated' : 'Activation failed'}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">{message}</p>
        {status === 'error' ? (
          <Button asChild className="mt-5 rounded-none">
            <Link to="/auth">Return to sign in</Link>
          </Button>
        ) : null}
      </section>
    </main>
  )
}