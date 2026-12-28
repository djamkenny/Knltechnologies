import { createFileRoute } from '@tanstack/react-router'
import { listAccountActivations } from '@/lib/account-activations.functions'

export const Route = createFileRoute('/admin/activations')({
  head: () => ({
    meta: [
      { title: 'Account activations — KnL Admin' },
      { name: 'description', content: 'Verified KnL client account activation records.' },
      { property: 'og:title', content: 'Account activations — KnL Admin' },
      { property: 'og:description', content: 'Verified KnL client account activation records.' },
      { property: 'og:type', content: 'website' },
      { name: 'robots', content: 'noindex, nofollow' },
      { name: 'twitter:card', content: 'summary' },
    ],
  }),
  loader: () => listAccountActivations(),
  errorComponent: () => (
    <div className="p-8 text-xs text-muted-foreground">Activation records are unavailable. Reload to retry.</div>
  ),
  component: AccountActivationsPage,
})

function AccountActivationsPage() {
  const records = Route.useLoaderData()
  return (
    <div className="space-y-6 p-5 md:p-8">
      <header>
        <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">Access control</p>
        <h1 className="mt-1.5 text-lg font-semibold tracking-tight">Account activations</h1>
        <p className="mt-1 text-xs text-muted-foreground">Clients who completed email verification.</p>
      </header>

      <section className="panel overflow-x-auto">
        <table className="w-full min-w-[720px] text-left">
          <thead className="border-b border-border text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium">Client</th>
              <th className="px-4 py-3 font-medium">Email</th>
              <th className="px-4 py-3 font-medium">Verified</th>
              <th className="px-4 py-3 font-medium">Admin alert</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {records.map((record) => (
              <tr key={record.id}>
                <td className="px-4 py-3 text-xs font-medium">{record.full_name || 'Not provided'}</td>
                <td className="tabular px-4 py-3 text-xs">{record.email}</td>
                <td className="tabular px-4 py-3 text-[11px] text-muted-foreground">
                  {new Date(record.verified_at).toLocaleString()}
                </td>
                <td className="px-4 py-3 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  {record.notification_status}
                </td>
              </tr>
            ))}
            {records.length === 0 ? (
              <tr><td colSpan={4} className="px-4 py-8 text-center text-xs text-muted-foreground">No account activations recorded yet.</td></tr>
            ) : null}
          </tbody>
        </table>
      </section>
    </div>
  )
}