import { z } from 'zod';

export interface SequenceDraftItem { file_name: string; media_url: string; media_kind: 'image' | 'video'; caption: string }
export interface SequenceItem extends SequenceDraftItem { id: string; position: number; planned_at: string; status: 'pending' | 'posting' | 'published' | 'needs_review'; error: string | null }
export interface SocialSequence { id: string; name: string; status: 'ready' | 'paused'; channel_ids: string[]; items: SequenceItem[] }
export const sequenceSchema = z.object({
  name: z.string().trim().min(1).max(120),
  channel_ids: z.array(z.string().uuid()).min(1).max(10),
  items: z.array(z.object({
    file_name: z.string().min(1).max(200),
    media_url: z.string().min(1).max(600),
    media_kind: z.enum(['image', 'video']),
    caption: z.string().trim().min(1).max(5000),
    planned_at: z.string().datetime(),
  })).min(1).max(30),
});

/** Calendar days, not 24-hour offsets: preserve the local posting time through DST. */
export function dailySequenceDates(start: string, count: number): string[] {
  const date = new Date(start);
  if (!Number.isFinite(date.getTime())) return [];
  return Array.from({ length: count }, (_, offset) => {
    const day = new Date(date); day.setDate(day.getDate() + offset); return day.toISOString();
  });
}
