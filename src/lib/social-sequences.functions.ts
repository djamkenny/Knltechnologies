import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { sequenceSchema, type SocialSequence, type SequenceItem } from './social-sequences';

export const listSocialSequences = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { sequenceScope } = await import('./social-sequences.server');
  const { db, partnerId } = await sequenceScope(context.supabase, context.userId);
  const r = await db.from('social_sequences').select('id,name,status,channel_ids,social_sequence_items(*)').eq('partner_id', partnerId).order('created_at', { ascending: false }).limit(30);
  if (r.error) throw new Error('Could not load your posting sequences.');
  const sequences = (r.data ?? []).map((row) => {
    const s = row as unknown as SocialSequence & { social_sequence_items: SequenceItem[] };
    return { id: s.id, name: s.name, status: s.status, channel_ids: s.channel_ids, items: s.social_sequence_items.sort((a,b) => a.position-b.position) };
  });
  return { sequences, automatic: true as const };
});

export const saveSocialSequence = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => sequenceSchema.parse(d)).handler(async ({ data, context }) => {
    const { saveSequence } = await import('./social-sequences.server');
    return saveSequence(context.supabase, context.userId, data);
  });

export const setSocialSequencePaused = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), paused: z.boolean() }).parse(d)).handler(async ({ data, context }) => {
    const { sequenceScope } = await import('./social-sequences.server');
    const { db, partnerId } = await sequenceScope(context.supabase, context.userId);
    const r = await db.from('social_sequences').update({ status: data.paused ? 'paused' : 'ready' }).eq('id', data.id).eq('partner_id', partnerId).select('id').single();
    if (r.error) throw new Error('Could not change this sequence.');
    return { ok: true };
  });

export const postNextSocialSequence = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d)).handler(async ({ data, context }) => {
    const { postNextSequence } = await import('./social-sequences.server');
    return postNextSequence(context.supabase, context.userId, data.id);
  });

export const resolveSocialSequenceItem = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), action: z.enum(['published', 'retry']) }).parse(d)).handler(async ({ data, context }) => {
    const { resolveSequenceItem } = await import('./social-sequences.server');
    return resolveSequenceItem(context.supabase, context.userId, data.id, data.action);
  });

export const deleteSocialSequence = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d)).handler(async ({ data, context }) => {
    const { sequenceScope } = await import('./social-sequences.server');
    const { db, partnerId } = await sequenceScope(context.supabase, context.userId);
    const r = await db.from('social_sequences').delete().eq('id', data.id).eq('partner_id', partnerId);
    if (r.error) throw new Error('Could not delete this sequence.');
    return { ok: true };
  });
