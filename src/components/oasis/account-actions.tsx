import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Bell, KeyRound, LogOut } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

function useUserId() {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setId(data.session?.user.id ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setId(s?.user.id ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);
  return id;
}

export function NotificationBell({ className }: { className?: string }) {
  const userId = useUserId();
  const qc = useQueryClient();
  const [limit, setLimit] = useState(30);
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const q = useQuery({
    queryKey: ["notifications", userId, limit],
    enabled: !!userId,
    refetchInterval: 15_000,
    queryFn: async () => {
      const [rows, total] = await Promise.all([
        supabase.from("notifications").select("id,title,body,link,read_at,created_at").eq("user_id", userId!).order("created_at", { ascending: false }).limit(limit),
        supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", userId!).is("read_at", null),
      ]);
      if (rows.error || total.error) throw new Error("Could not load notifications.");
      return { items: rows.data ?? [], unread: total.count ?? 0 };
    },
  });
  const data = q.data?.items ?? [];
  const unread = q.data?.unread ?? 0;
  async function mark(id?: string) {
    if (!userId || busy) return false;
    setBusy(true);
    try {
      const update = supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", userId).is("read_at", null);
      const { error } = await (id ? update.eq("id", id) : update);
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ["notifications", userId] });
      return true;
    } catch {
      toast.error("Could not mark notifications as read. Please try again.");
      return false;
    } finally { setBusy(false); }
  }
  async function open(n: (typeof data)[number]) {
    if (!n.read_at && !(await mark(n.id))) return;
    if (n.link?.startsWith("/") && !n.link.startsWith("//") && !n.link.includes("\\")) {
      setExpanded(false);
      window.location.assign(n.link);
    }
  }
  if (!userId) return null;
  return (
    <Popover open={expanded} onOpenChange={setExpanded}>
      <PopoverTrigger asChild>
        <button aria-label="Notifications" className={cn("relative p-1.5", className)}>
          <Bell className="size-5" />
          {unread > 0 && <span aria-label={`${unread} unread notifications`} className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-bold text-destructive-foreground">{unread > 99 ? "99+" : unread}</span>}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" aria-label="Notification inbox" className="w-80 max-w-[calc(100vw-2rem)] p-0">
        <div className="flex items-center justify-between border-b border-border px-3 py-2">
          <span className="text-sm font-semibold">Notifications</span>
          {unread > 0 && <button disabled={busy} onClick={() => void mark()} className="text-xs text-primary">Mark all read</button>}
        </div>
        <div className="max-h-96 overflow-y-auto" aria-live="polite">
          {q.isPending ? <p className="px-3 py-6 text-center text-xs text-muted-foreground">Loading notifications…</p> : q.isError ? <div role="alert" className="p-4 text-sm"><p>Could not load notifications.</p><button className="mt-2 text-primary underline" onClick={() => void q.refetch()}>Try again</button></div> : data.length === 0 ? <p className="px-3 py-6 text-center text-xs text-muted-foreground">You're all caught up.</p> : data.map((n) => (
            <button disabled={busy} key={n.id} onClick={() => void open(n)} className={cn("block w-full border-b border-border px-3 py-2 text-left hover:bg-muted", !n.read_at && "bg-muted/50")}>
              <p className="text-xs font-semibold">{!n.read_at && <span className="mr-1 inline-block size-1.5 rounded-full bg-destructive align-middle" />}{n.title}</p>
              {n.body && <p className="mt-0.5 whitespace-pre-line text-xs text-muted-foreground">{n.body}</p>}
              <p className="mt-0.5 text-[10px] text-muted-foreground">{new Date(n.created_at).toLocaleString()}</p>
            </button>
          ))}
          {!q.isError && data.length === limit && <button className="w-full p-3 text-xs text-primary" onClick={() => setLimit(limit + 30)}>Show older notifications</button>}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function ChangePasswordDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (next !== confirm) { toast.error("New passwords do not match"); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: next, current_password: current } as never);
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Password changed");
    setCurrent(""); setNext(""); setConfirm("");
    onOpenChange(false);
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Change password</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <Input type="password" required placeholder="Current password" value={current} onChange={(e) => setCurrent(e.target.value)} />
          <Input type="password" required minLength={8} placeholder="New password (8+ characters)" value={next} onChange={(e) => setNext(e.target.value)} />
          <Input type="password" required minLength={8} placeholder="Confirm new password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          <Button type="submit" disabled={busy} className="w-full">Update password</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function useSignOut() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };
}

export { KeyRound, LogOut };
