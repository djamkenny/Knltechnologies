import { z } from "zod";
import { canonical } from "@/lib/site";

export const reelIdSchema = z.object({ reel_id: z.string().uuid() });
export const reelLikeSchema = reelIdSchema.extend({ liked: z.boolean() });
export const reelCommentSchema = reelIdSchema.extend({ body: z.string().trim().min(1).max(1000) });
export const guestReelCommentSchema = reelCommentSchema.extend({
  author_name: z.string().trim().max(80).default(""),
  website: z.string().max(0).default(""),
});
export const reelShareUrl = (id: string) => canonical(`/reels?reel=${encodeURIComponent(id)}`);