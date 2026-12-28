import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ArrowUpRight, CheckCircle2, ImageIcon, Megaphone, Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { adCountries } from '@/lib/meta-ads';
import { adRequestStatusLabel, type AdRequestListing, type ClientAdRequest } from '@/lib/meta-ad-requests';
import { cancelAdRequest, createAdRequest, getMyAdRequests } from '@/lib/meta-ad-requests.functions';
import { cn } from '@/lib/utils';

const inputClass = 'h-10 w-full rounded-md border border-shop-line bg-shop-surface px-3 text-sm';
const money = (value: number, currency = 'GHS') => new Intl.NumberFormat('en-GH', { style: 'currency', currency }).format(value);

export function MetaAdRequests() {
  const read = useServerFn(getMyAdRequests);
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ['my-meta-ad-requests'], queryFn: () => read({ data: {} }) });
  const [compose, setCompose] = useState(false);
  const [cancelling, setCancelling] = useState<ClientAdRequest | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['my-meta-ad-requests'] });
  return <section className="space-y-4 rounded-lg border border-shop-line bg-shop-surface p-3 sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-shop-muted">Facebook advertising</p><h2 className="mt-1 font-shop-display text-xl font-bold">Request a Meta ad</h2><p className="mt-1 max-w-2xl text-sm text-shop-muted">Choose a live product, suggest your budget and tell us who you want to reach. KnL reviews everything before any ad is created.</p></div>
      <Button className="bg-shop-coral text-shop-on-coral hover:bg-shop-coral/90" disabled={!data?.listings.length} onClick={() => setCompose(true)}><Plus className="size-4" />Request an ad</Button>
    </div>
    <div className="rounded-lg border border-shop-line bg-shop-soft p-3 text-xs text-shop-muted">No payment is taken when you request an ad. Your GHS budget is a proposal for KnL to review; Meta charges ad spend separately in its own account currency.</div>
    {error && <p role="alert" className="text-sm text-destructive">{error instanceof Error ? error.message : 'Could not load ad requests.'}</p>}
    {data?.reportError && <p className="text-xs text-tier2">{data.reportError}</p>}
    {isLoading ? <p className="py-8 text-sm text-shop-muted">Loading your ad requests…</p> : !data?.requests.length ? <div className="grid place-items-center rounded-lg border border-dashed border-shop-line px-4 py-10 text-center"><Megaphone className="size-8 text-shop-coral" /><h3 className="mt-3 font-semibold">No ad requests yet</h3><p className="mt-1 max-w-md text-sm text-shop-muted">{data?.listings.length ? 'Start with one of your live listings. You can follow its progress here.' : 'Publish your storefront and add a live listing with an image first.'}</p></div> : <div className="grid gap-3 xl:grid-cols-2">{data.requests.map(request => <RequestCard key={request.id} request={request} onCancel={() => setCancelling(request)} />)}</div>}
    <Dialog open={compose} onOpenChange={setCompose}><DialogContent className="max-h-[90dvh] max-w-3xl overflow-y-auto"><DialogHeader><DialogTitle>Request a Facebook ad</DialogTitle><DialogDescription>KnL will review your product, wording, audience and proposed budget. Nothing goes live automatically.</DialogDescription></DialogHeader>{data && <RequestForm listings={data.listings} onDone={() => { setCompose(false); void refresh(); }} />}</DialogContent></Dialog>
    <CancelDialog request={cancelling} onClose={() => setCancelling(null)} onDone={() => { setCancelling(null); void refresh(); }} />
  </section>;
}

function RequestCard({ request, onCancel }: { request: ClientAdRequest; onCancel: () => void }) {
  const positive = request.status === 'active' || request.status === 'ready';
  return <article className="overflow-hidden rounded-lg border border-shop-line">
    <div className="flex gap-3 p-3"><img src={request.image_url} alt={request.product_title} className="size-20 shrink-0 rounded-md bg-shop-soft object-cover" /><div className="min-w-0 flex-1"><div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="break-words text-sm font-semibold">{request.product_title}</h3><p className="mt-0.5 text-xs text-shop-muted">{request.store_name}</p></div><span className={cn('rounded-full border border-shop-line px-2 py-1 text-[10px] font-semibold', positive && 'border-tier1/30 bg-tier1/10 text-tier1', request.status === 'declined' && 'text-destructive')}>{adRequestStatusLabel[request.status]}</span></div><p className="mt-2 text-xs"><span className="font-semibold">{money(Number(request.budget_ghs))}</span> proposed · {request.duration_days} days</p></div></div>
    {request.performance && <div className="grid grid-cols-3 gap-px border-y border-shop-line bg-shop-line">{[['Impressions', request.performance.impressions.toLocaleString()], ['Link clicks', request.performance.clicks.toLocaleString()], ['Ad spend', money(request.performance.spend, request.performance.currency)]].map(([label, value]) => <div key={label} className="bg-shop-soft p-3"><p className="text-[10px] uppercase tracking-wide text-shop-muted">{label}</p><p className="mt-1 break-words font-mono text-sm font-semibold tabular-nums">{value}</p></div>)}</div>}
    {request.performance && <p className="px-3 pt-2 text-[10px] text-shop-muted">Last 30 days{!request.performance.complete ? ' · partial report' : ''}. Link clicks are not confirmed purchases.</p>}
    <div className="flex flex-wrap items-center justify-between gap-2 p-3"><a href={request.destination} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-medium underline underline-offset-4">View listing<ArrowUpRight className="size-3" /></a>{request.status === 'pending' && <Button variant="ghost" size="sm" onClick={onCancel}><X className="size-3.5" />Cancel request</Button>}</div>
  </article>;
}

function RequestForm({ listings, onDone }: { listings: AdRequestListing[]; onDone: () => void }) {
  const submit = useServerFn(createAdRequest);
  const [form, setForm] = useState({ listingId: '', message: '', headline: '', description: '', budgetGhs: '', durationDays: '7', country: 'GH', ageMin: '18', ageMax: '65', notes: '', confirmed: false });
  const [busy, setBusy] = useState(false);
  const selected = listings.find(listing => listing.id === form.listingId);
  const set = (key: keyof typeof form, value: string | boolean) => setForm(previous => ({ ...previous, [key]: value }));
  const choose = (id: string) => {
    const listing = listings.find(row => row.id === id);
    setForm(previous => ({ ...previous, listingId: id, ...(listing ? { headline: listing.title, message: `${listing.title} — ${money(listing.price, listing.currency)}. Shop ${listing.store} on KnL Mall.` } : {}) }));
  };
  const send = async () => {
    if (!selected || !form.confirmed) return;
    setBusy(true);
    try {
      await submit({ data: { listingId: form.listingId, message: form.message, headline: form.headline, description: form.description, budgetGhs: Number(form.budgetGhs), durationDays: Number(form.durationDays) as 7 | 14 | 30, country: form.country, ageMin: Number(form.ageMin), ageMax: Number(form.ageMax), notes: form.notes, confirmed: true } });
      toast.success('Ad request sent to KnL for review'); onDone();
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not send your request.'); }
    finally { setBusy(false); }
  };
  return <form className="grid gap-5 md:grid-cols-[minmax(0,1fr)_230px]" onSubmit={event => { event.preventDefault(); void send(); }}>
    <div className="space-y-4">
      <Field label="Live listing to advertise"><select required className={inputClass} value={form.listingId} onChange={event => choose(event.target.value)}><option value="">Choose a product…</option>{listings.map(listing => <option key={listing.id} value={listing.id}>{listing.title} · {listing.store}</option>)}</select></Field>
      <Field label="Main ad text"><Textarea required rows={4} maxLength={2000} value={form.message} onChange={event => set('message', event.target.value)} placeholder="Tell people what makes this product worth buying." /></Field>
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Headline"><Input required maxLength={100} value={form.headline} onChange={event => set('headline', event.target.value)} /></Field><Field label="Short description (optional)"><Input maxLength={100} value={form.description} onChange={event => set('description', event.target.value)} /></Field></div>
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Proposed total budget (GHS)"><Input required type="number" min="1" step="1" value={form.budgetGhs} onChange={event => set('budgetGhs', event.target.value)} placeholder="e.g. 250" /></Field><Field label="Preferred run time"><select className={inputClass} value={form.durationDays} onChange={event => set('durationDays', event.target.value)}><option value="7">7 days</option><option value="14">14 days</option><option value="30">30 days</option></select></Field></div>
      <div className="grid gap-4 sm:grid-cols-3"><Field label="Country"><select className={inputClass} value={form.country} onChange={event => set('country', event.target.value)}>{adCountries.map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select></Field><Field label="Minimum age"><Input required type="number" min="18" max="65" value={form.ageMin} onChange={event => set('ageMin', event.target.value)} /></Field><Field label="Maximum age"><Input required type="number" min="18" max="65" value={form.ageMax} onChange={event => set('ageMax', event.target.value)} /></Field></div>
      <Field label="Anything KnL should know? (optional)"><Textarea rows={2} maxLength={1000} value={form.notes} onChange={event => set('notes', event.target.value)} placeholder="A promotion, audience detail or important product fact." /></Field>
    </div>
    <aside className="space-y-3"><p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-shop-muted">Listing preview</p>{selected ? <div className="overflow-hidden rounded-lg border border-shop-line"><img src={selected.image_url} alt={selected.title} className="aspect-square w-full bg-shop-soft object-contain" /><div className="p-3"><p className="text-sm font-semibold">{selected.title}</p><p className="mt-1 text-xs text-shop-muted">{selected.store} · {money(selected.price, selected.currency)}</p></div></div> : <div className="grid aspect-square place-items-center rounded-lg border border-dashed border-shop-line bg-shop-soft"><ImageIcon className="size-8 text-shop-muted" /></div>}<p className="text-xs text-shop-muted">KnL checks the final Facebook design and may adjust the budget with you before launch.</p></aside>
    <div className="space-y-4 md:col-span-2"><label className="flex items-start gap-3 text-xs"><Checkbox checked={form.confirmed} onCheckedChange={value => set('confirmed', value === true)} /><span>I confirm this listing and my wording are accurate, and I understand this is a review request — not a payment or approval to spend.</span></label><DialogFooter><Button type="submit" className="bg-shop-coral text-shop-on-coral hover:bg-shop-coral/90" disabled={busy || !selected || !form.confirmed || !form.message.trim() || !form.headline.trim() || !(Number(form.budgetGhs) > 0)}>{busy ? 'Sending…' : 'Send for KnL review'}<CheckCircle2 className="size-4" /></Button></DialogFooter></div>
  </form>;
}

function CancelDialog({ request, onClose, onDone }: { request: ClientAdRequest | null; onClose: () => void; onDone: () => void }) {
  const cancel = useServerFn(cancelAdRequest);
  const [busy, setBusy] = useState(false);
  return <Dialog open={Boolean(request)} onOpenChange={open => { if (!open && !busy) onClose(); }}><DialogContent><DialogHeader><DialogTitle>Cancel this ad request?</DialogTitle><DialogDescription>{request?.product_title} · {money(Number(request?.budget_ghs ?? 0))} proposed. This does not affect any other campaign.</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" disabled={busy} onClick={onClose}>Keep request</Button><Button variant="destructive" disabled={busy} onClick={async () => { if (!request) return; setBusy(true); try { await cancel({ data: { id: request.id, confirmed: true } }); toast.success('Request cancelled'); onDone(); } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not cancel this request.'); } finally { setBusy(false); } }}>{busy ? 'Cancelling…' : 'Cancel request'}</Button></DialogFooter></DialogContent></Dialog>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="grid gap-2 text-xs font-medium">{label}{children}</label>;
}
