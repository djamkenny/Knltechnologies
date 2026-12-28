import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { getMyProfile } from "@/lib/profile.functions";
import { ChangePasswordDialog } from "@/components/oasis/account-actions";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function UserMenu() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fetchProfile = useServerFn(getMyProfile);

  // Only ask the server who we are once a session actually exists — calling the
  // protected fn without a token throws "No authorization header provided".
  const [hasSession, setHasSession] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active) setHasSession(Boolean(data.session));
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setHasSession(Boolean(session));
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const { data: profile } = useQuery({
    queryKey: ["my-profile"],
    queryFn: () => fetchProfile(),
    enabled: hasSession,
    staleTime: 60_000,
    retry: false,
  });

  if (!profile) return null;

  const label = profile.full_name || profile.email || "Account";
  const initials = label
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <>
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex items-center gap-2 border border-border px-2 py-1.5 text-[11px] transition-colors hover:border-primary/40">
          <span className="flex size-5 items-center justify-center bg-tier1-soft text-[10px] font-semibold text-tier1">
            {initials || "U"}
          </span>
          <span className="hidden max-w-[140px] truncate md:inline">{label}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 rounded-none">
        <DropdownMenuLabel className="space-y-0.5">
          <span className="block truncate text-xs font-medium">{label}</span>
          <span className="block truncate text-[10px] font-normal text-muted-foreground">
            {profile.partner_name ?? "No account linked"}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="text-xs" onSelect={() => navigate({ to: "/account" })}>
          My account
        </DropdownMenuItem>
        <DropdownMenuItem className="text-xs" onSelect={() => navigate({ to: "/onboarding" })}>
          Setup
        </DropdownMenuItem>
        <DropdownMenuItem className="text-xs" onSelect={() => setPwOpen(true)}>
          Change password
        </DropdownMenuItem>

        <DropdownMenuSeparator />
        <DropdownMenuItem className="text-xs" onSelect={() => void signOut()}>
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    <ChangePasswordDialog open={pwOpen} onOpenChange={setPwOpen} />
    </>
  );
}
