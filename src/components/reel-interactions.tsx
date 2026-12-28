import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, MessageCircle, Share2, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { getMyReelLikes, setReelLike, getVisitorReelLikes, setVisitorReelLike, addReelComment, addGuestReelComment, deleteReelComment, listReelComments, getCommentPermissions } from "@/lib/reel-interactions.functions";
import { reelShareUrl } from "@/lib/reel-interaction-rules";

export function useReelUser() {
  const [userId, setUserId] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => { if (active) setUserId(data.session?.user.id ?? null); });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => setUserId(session?.user.id ?? null));
    return () => { active = false; sub.subscription.unsubscribe(); };
  }, []);
  return userId;
}

export function ReelInteractions({ reelId, title, userId, likes, comments }: { reelId: string; title: string; userId: string | null; likes: number; comments: number }) {
  const qc = useQueryClient();
  const likeFn = useServerFn(setReelLike);
  const myLikesFn = useServerFn(getMyReelLikes);
  const visitorLikesFn = useServerFn(getVisitorReelLikes);
  const visitorLikeFn = useServerFn(setVisitorReelLike);
  const commentFn = useServerFn(addReelComment);
  const guestCommentFn = useServerFn(addGuestReelComment);
  const deleteFn = useServerFn(deleteReelComment);
  const permissionsFn = useServerFn(getCommentPermissions);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [body, setBody] = useState("");
  const [name, setName] = useState("");
  const [website, setWebsite] = useState("");
  const { data: likedIds = [], isPending: likesPending, isError: likesError } = useQuery({ queryKey: ["my-reel-likes", userId], queryFn: () => userId ? myLikesFn() : visitorLikesFn(), staleTime: 30000 });
  const liked = likedIds.includes(reelId);
  const commentQuery = useInfiniteQuery({
    queryKey: ["reel-comments", reelId],
    queryFn: ({ pageParam }) => listReelComments({ data: { reel_id: reelId, before: pageParam } }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.length === 30 ? last[last.length - 1]?.created_at : undefined,
    enabled: open,
  });
  const { data: permissions } = useQuery({ queryKey: ["reel-comment-permissions", reelId, userId], queryFn: () => permissionsFn({ data: { reel_id: reelId } }), enabled: open && !!userId });
  async function refresh() {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["reel-engagement"] }),
      qc.invalidateQueries({ queryKey: ["reel-comments", reelId] }),
      qc.invalidateQueries({ queryKey: ["reel-comment-permissions", reelId] }),
    ]);
  }
  async function like() {
    setBusy(true);
    try {
      if (userId) await likeFn({ data: { reel_id: reelId, liked: !liked } });
      else await visitorLikeFn({ data: { reel_id: reelId, liked: !liked } });
      qc.setQueryData<string[]>(["my-reel-likes", userId], old => liked ? (old ?? []).filter(id => id !== reelId) : [...new Set([...(old ?? []), reelId])]);
      await refresh();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not save your like."); }
    finally { setBusy(false); }
  }
  async function share() {
    const url = reelShareUrl(reelId);
    try {
      if (navigator.share) { await navigator.share({ title: title || "KnL Reels", url }); }
      else { await navigator.clipboard.writeText(url); toast.success("Reel link copied"); }
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
      try { await navigator.clipboard.writeText(url); toast.success("Reel link copied"); }
      catch { toast.error("Could not share this reel. Please try again."); }
    }
  }
  async function post(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    try {
      if (userId) await commentFn({ data: { reel_id: reelId, body } });
      else await guestCommentFn({ data: { reel_id: reelId, body, author_name: name, website } });
      setBody(""); await refresh();
    }
    catch (e) { toast.error(e instanceof Error ? e.message : "Could not post your comment."); }
    finally { setBusy(false); }
  }
  async function remove(id: string) {
    setBusy(true);
    try { await deleteFn({ data: { id } }); await refresh(); }
    catch { toast.error("Could not remove this comment."); }
    finally { setBusy(false); }
  }
  return <>
    <div className="absolute bottom-40 right-3 flex flex-col items-center gap-3 text-background">
      <div className="flex flex-col items-center gap-1">
        <Button size="icon" variant="ghost" aria-label={liked ? "Unlike reel" : "Like reel"} title={liked ? "Unlike reel" : "Like reel"} aria-pressed={liked} disabled={busy || likesPending || likesError} onClick={like} className="rounded-full border border-background/20 bg-foreground/80 text-background hover:bg-foreground hover:text-primary"><Heart className={liked ? "fill-primary text-primary" : ""} /></Button>
        <span className="text-xs tabular-nums">{likes}</span>
      </div>
      <div className="flex flex-col items-center gap-1">
        <Button size="icon" variant="ghost" aria-label="Comments" title="Comments" onClick={() => setOpen(true)} className="rounded-full border border-background/20 bg-foreground/80 text-background hover:bg-foreground hover:text-primary"><MessageCircle /></Button>
        <span className="text-xs tabular-nums">{comments}</span>
      </div>
      <Button size="icon" variant="ghost" aria-label="Share reel" title="Share reel" onClick={share} className="rounded-full border border-background/20 bg-foreground/80 text-background hover:bg-foreground hover:text-primary"><Share2 /></Button>
    </div>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="flex max-h-[85dvh] max-w-[calc(100%-2rem)] flex-col sm:max-w-md">
        <DialogTitle>Comments · {comments}</DialogTitle>
        <DialogDescription className="line-clamp-1">{title || "KnL reel"}</DialogDescription>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto">
          {commentQuery.isPending && <p className="text-sm text-muted-foreground">Loading comments…</p>}
          {commentQuery.isError && <div><p className="text-sm text-destructive">Could not load comments.</p><Button variant="outline" onClick={() => commentQuery.refetch()}>Retry</Button></div>}
          {commentQuery.data?.pages.flat().length === 0 && <p className="py-6 text-sm text-muted-foreground">No comments yet.</p>}
          {commentQuery.data?.pages.flat().map(c => <div key={c.id} className="border-b border-border pb-3">
            <div className="flex items-center justify-between gap-2"><p className="text-sm font-semibold">{c.author_name}</p>{userId && (permissions?.admin || permissions?.own.includes(c.id)) && <Button size="icon" variant="ghost" aria-label="Delete comment" title="Delete comment" disabled={busy} onClick={() => remove(c.id)}><Trash2 className="size-4" /></Button>}</div>
            <p className="whitespace-pre-wrap break-words text-sm">{c.body}</p><time className="mt-1 block text-[10px] text-muted-foreground">{new Date(c.created_at).toLocaleDateString()}</time>
          </div>)}
          {commentQuery.hasNextPage && <Button variant="outline" disabled={commentQuery.isFetchingNextPage} onClick={() => commentQuery.fetchNextPage()}>More comments</Button>}
        </div>
        <form onSubmit={post} className="shrink-0 space-y-2 border-t border-border pt-3">
          {!userId && <Input aria-label="Your name (optional)" placeholder="Your name (optional)" value={name} onChange={e => setName(e.target.value)} maxLength={80} />}
          <input aria-hidden="true" tabIndex={-1} autoComplete="off" name="website" value={website} onChange={e => setWebsite(e.target.value)} className="hidden" />
          <div className="flex items-end gap-2"><Textarea aria-label="Your comment" placeholder="Add your comment…" value={body} onChange={e => setBody(e.target.value)} maxLength={1000} className="min-h-20 resize-none" /><Button type="submit" size="icon" aria-label="Post comment" title="Post comment" disabled={busy || !body.trim()}><Send className="size-4" /></Button></div>
        </form>
      </DialogContent>
    </Dialog>
  </>;
}