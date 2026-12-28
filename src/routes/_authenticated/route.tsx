import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  beforeLoad: async ({ location }) => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: location.pathname === "/team" ? "/team-login" : "/auth" });
    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id);
    const isAdmin = (roles ?? []).some((r: { role: string }) => r.role === "admin");
    // Team workers are staff, not clients: their login has no business account of
    // its own, so it goes to the worker workspace instead of a client dashboard.
    if (location.pathname !== "/team" && !isAdmin) {
      const [{ data: seat }, { data: profile }] = await Promise.all([
        supabase.rpc("is_linked_worker", { _user_id: data.user.id }),
        supabase.from("profiles").select("partner_id").eq("id", data.user.id).maybeSingle(),
      ]);
      if (seat && !profile?.partner_id) throw redirect({ to: "/team" });
    }
    // Partners use KnL Business OS; old engine screens map to their OS module.
    const legacy: Record<string, string> = {
      "/leads": "leads",
      "/routing": "leads",
      "/automations": "marketing",
      "/my-stock": "products",
      "/content": "content",
      "/dashboard": "home",
      "/welcome": "setup",
      "/onboarding": "setup",
      "/supermarket-desk": "orders",
    };
    const m = legacy[location.pathname];
    if (m && !isAdmin) throw redirect({ to: "/os", search: { m } as never });
    return { user: data.user };
  },
  component: () => <Outlet />,
});
