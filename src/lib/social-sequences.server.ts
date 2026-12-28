import type { SupabaseClient } from '@supabase/supabase-js';
import type { z } from 'zod';
import { sequenceSchema, type SequenceItem } from './social-sequences';

export async function sequenceScope(sb: SupabaseClient, userId: string) {
  const { assertUserModule } = await import('./business-modules.server');
  await assertUserModule(sb, userId, 'social');
  const { resolveCallerScope } = await import('./account-scope.server');
  const scope = await resolveCallerScope(sb, userId);
  if (!scope.partnerId) throw new Error('No business is linked to your account.');
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  return { db: supabaseAdmin as SupabaseClient, partnerId: scope.partnerId };
}

async function checkSequencePages(db: SupabaseClient, partnerId: string, ids: string[]) {
  const r = await db.from('social_channels').select('id,platform,status,publish_mode,target_ref').eq('partner_id', partnerId).in('id', ids);
  if (r.error || r.data?.length !== new Set(ids).size) throw new Error('Select only pages belonging to your business.');
  if (r.data.some(c => !['facebook','instagram'].includes(c.platform) || c.publish_mode !== 'engine' || c.status !== 'connected' || !c.target_ref))
    throw new Error('Sequences currently support connected Facebook and Instagram pages with direct publishing.');
  // Each page must hold its own sign-in: a sequence never borrows another account's connection.
  const sec = await db.from('social_channel_secrets').select('channel_id,credentials').in('channel_id', ids);
  const own = new Set((sec.data ?? []).filter(x => String((x.credentials as { token?: unknown } | null)?.token ?? '')).map(x => x.channel_id as string));
  if (sec.error || ids.some(id => !own.has(id))) throw new Error('Reconnect each selected page with its own sign-in before using sequences.');
}

export async function saveSequence(sb: SupabaseClient, userId: string, input: z.infer<typeof sequenceSchema>) {
  const data = sequenceSchema.parse(input);
  const { db, partnerId } = await sequenceScope(sb, userId);
  await checkSequencePages(db, partnerId, data.channel_ids);
  const prefix = `/api/public/store-image/${userId}/`;
  if (data.items.some(i => !i.media_url.startsWith(prefix) || i.media_url.includes('..') || /%2f|%2e/i.test(i.media_url))) throw new Error('Use media uploaded from your own account.');
  const dates = data.items.map(i => new Date(i.planned_at).getTime());
  if ((dates[0] ?? 0) <= Date.now() || dates.some((d,i) => i > 0 && d <= (dates[i-1] ?? 0))) throw new Error('Choose a future start time and keep posting dates in order.');
  const r = await db.rpc('save_social_sequence', { _partner: partnerId, _user: userId, _name: data.name, _channels: [...new Set(data.channel_ids)], _items: data.items });
  if (r.error || !r.data) throw new Error('Could not save the sequence.');
  return { id: r.data as string };
}

export async function postNextSequence(sb: SupabaseClient, userId: string, id: string) {
  const { db, partnerId } = await sequenceScope(sb, userId);
  const r = await postNextFor(db, partnerId, id, false);
  if (!r) throw new Error('This sequence is paused, complete or awaiting review of the previous post.');
  return r;
}

/** Posts the next item of one sequence; with dueOnly, only when its planned time has arrived. Null when nothing was claimed. */
export async function postNextFor(db: SupabaseClient, partnerId: string, id: string, dueOnly: boolean) {
  const s = await db.from('social_sequences').select('channel_ids,created_by').eq('partner_id', partnerId).eq('id', id).single();
  if (s.error || !s.data) throw new Error('Sequence not found.');
  await checkSequencePages(db, partnerId, s.data.channel_ids);
  const claim = await db.rpc('claim_social_sequence_item', { _sequence: id, _partner: partnerId, _due_only: dueOnly });
  if (claim.error) throw new Error('Could not start the next post.');
  const item = (claim.data as SequenceItem[] | null)?.[0];
  if (!item) return null;
  let charged = false;
  let dispatchStarted = false;
  try {
    const { publicMediaUrl } = await import('./media-origin');
    const url = publicMediaUrl(item.media_url, process.env['PUBLIC_APP_URL']);
    const row = await db.from('content_items').insert({ partner_id: partnerId, title: item.caption.slice(0,80), body: item.caption, channel: 'facebook', format: 'own_upload', topic: 'Media sequence', brief: '', status: 'review', automation_status: 'done', approved_at: new Date().toISOString(), spec: { own_upload: '1', ...(item.media_kind === 'image' ? { image_url: url } : { video_url: url }) } }).select('id').single();
    if (row.error || !row.data) throw new Error('Could not prepare this post.');
    const tracked = await db.from('social_sequence_items').update({ content_id: row.data.id }).eq('id', item.id);
    if (tracked.error) throw new Error('Could not track this post.');
    const { chargeCredits, refundCredits } = await import('./credits.server');
    const creditError = await chargeCredits(partnerId, 'post', item.id);
    if (creditError) throw new Error(creditError);
    charged = true;
    const { dispatchPost } = await import('./marketing-dispatch.server');
    dispatchStarted = true;
    const result = await dispatchPost({ partnerId, contentId: row.data.id, ownerId: s.data.created_by, media: item.media_kind, channelIds: s.data.channel_ids });
    if (!result.sent) { await refundCredits(partnerId, 'post', item.id); charged = false; }
    const complete = result.sent === s.data.channel_ids.length && result.results.every(r => r.ok);
    const error = complete ? null : result.error ?? 'Some pages did not accept the post. Check publishing history before continuing.';
    const saved = await db.from('social_sequence_items').update({ status: complete ? 'published' : 'needs_review', result, error }).eq('id', item.id);
    if (saved.error) throw new Error('The publishing result could not be saved. Check your pages before continuing.');
    return { ok: complete, error, sent: result.sent };
  } catch (e) {
    if (charged && !dispatchStarted) { const { refundCredits } = await import('./credits.server'); await refundCredits(partnerId, 'post', item.id); }
    const message = e instanceof Error ? e.message : 'Could not post the next item.';
    // An interrupted external call may have succeeded: never retry it automatically.
    await db.from('social_sequence_items').update({ status: 'needs_review', error: message }).eq('id', item.id);
    throw new Error(message);
  }
}

/** Hourly timer: posts each due sequence's next item, at most one item per sequence per day. */
export async function runDueSequences(limit = 3) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const db = supabaseAdmin as SupabaseClient;
  const now = Date.now();
  const due = await db.from('social_sequence_items').select('sequence_id,social_sequences!inner(partner_id,status)').eq('status', 'pending').lte('planned_at', new Date(now).toISOString()).eq('social_sequences.status', 'ready').order('planned_at').limit(100);
  if (due.error) throw new Error('Could not read due sequence items.');
  const partners = new Map<string, string>();
  for (const row of due.data ?? []) { const seq = row.social_sequences as unknown as { partner_id: string }; partners.set(row.sequence_id as string, seq.partner_id); }
  const ids = [...partners.keys()];
  if (!ids.length) return { posted: 0, failed: 0 };
  // A sequence that fell behind catches up one item a day, never several in a row.
  const recent = await db.from('social_sequence_items').select('sequence_id').in('sequence_id', ids).eq('status', 'published').gte('updated_at', new Date(now - 20 * 3600 * 1000).toISOString());
  const busy = new Set((recent.data ?? []).map(r => r.sequence_id as string));
  let posted = 0, failed = 0;
  for (const id of ids.filter(x => !busy.has(x)).slice(0, limit)) {
    try { const r = await postNextFor(db, partners.get(id)!, id, true); if (r?.ok) posted++; else if (r) failed++; }
    catch (e) { failed++; console.error('Sequence post failed', id, e instanceof Error ? e.message : e); }
  }
  return { posted, failed };
}

/** After an unclear result the owner says whether the item went out; nothing is retried without that answer. */
export async function resolveSequenceItem(sb: SupabaseClient, userId: string, itemId: string, action: 'published' | 'retry') {
  const { db, partnerId } = await sequenceScope(sb, userId);
  const item = await db.from('social_sequence_items').select('id,status,updated_at,social_sequences!inner(partner_id)').eq('id', itemId).eq('social_sequences.partner_id', partnerId).maybeSingle();
  if (item.error || !item.data) throw new Error('Item not found.');
  const stuck = item.data.status === 'posting' && Date.now() - new Date(item.data.updated_at as string).getTime() > 15 * 60 * 1000;
  if (item.data.status !== 'needs_review' && !stuck) throw new Error('This item does not need a decision.');
  const r = await db.from('social_sequence_items').update({ status: action === 'published' ? 'published' : 'pending', error: null }).eq('id', itemId);
  if (r.error) throw new Error('Could not update this item.');
  return { ok: true };
}
