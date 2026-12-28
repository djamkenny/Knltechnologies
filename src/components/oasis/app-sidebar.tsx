import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { getMyWorkspace } from "@/lib/onboarding.functions";
import { allEngineFeatures, type EngineFeature } from "@/lib/plans";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

type Item = { title: string; url: string; badge?: string; feature?: EngineFeature };

const qualification: Item[] = [
  { title: "Business OS", url: "/os" },
  { title: "Engine overview", url: "/dashboard" },
  { title: "Live leads", url: "/leads", feature: "leads" as EngineFeature },
  { title: "Routing rules", url: "/routing", feature: "routing" as EngineFeature },
  { title: "Automations", url: "/automations", feature: "automations" as EngineFeature },
  { title: "Capture page", url: "/capture", feature: "capture" as EngineFeature },
];

const content: Item[] = [
  { title: "Social studio", url: "/content", feature: "content" as EngineFeature },
];

const account: Item[] = [
  { title: "My account", url: "/account" },
  { title: "Plan & billing", url: "/billing" },
  { title: "My storefront", url: "/store", feature: "store" as EngineFeature },
  { title: "Home & Style", url: "/supermarket-desk" },
];

const workspace: Item[] = [
  { title: "Setup", url: "/onboarding", feature: "setup" as EngineFeature },

];


function Group({
  label,
  items,
  features,
}: {
  label: string;
  items: Item[];
  features: EngineFeature[];
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { state } = useSidebar();
  const collapsed = state === "collapsed";

  const visible = items;
  if (visible.length === 0) return null;

  return (
    <SidebarGroup>
      <SidebarGroupLabel className="text-[10px] uppercase tracking-[0.16em]">
        {label}
      </SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {visible.map((item) => {
            const active = pathname === item.url;
            const locked = Boolean(item.feature) && !features.includes(item.feature!);
            return (
              <SidebarMenuItem key={item.url}>
                <SidebarMenuButton
                  asChild
                  isActive={active}
                  tooltip={locked ? `${item.title} — upgrade required` : item.title}
                >
                  <Link
                    to={locked ? "/billing" : item.url}
                    className={cn("flex items-center gap-2.5", locked && "opacity-55")}
                  >
                    <span
                      className={cn(
                        "size-1.5 shrink-0 rounded-full",
                        locked ? "bg-tier3" : active ? "bg-tier1" : "bg-muted-foreground/40",
                      )}
                    />
                    {!collapsed && (
                      <>
                        <span className="truncate text-[13px]">{item.title}</span>
                        {locked && (
                          <span className="ml-auto text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
                            Locked
                          </span>
                        )}
                        {item.badge && (
                          <span className="tabular ml-auto text-[10px] text-muted-foreground">
                            {item.badge}
                          </span>
                        )}
                      </>
                    )}
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const fetchWorkspace = useServerFn(getMyWorkspace);
  const [hasSession, setHasSession] = useState(false);

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active) setHasSession(Boolean(data.session));
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) =>
      setHasSession(Boolean(session)),
    );
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const { data: workspaceData } = useQuery({
    queryKey: ["my-workspace"],
    queryFn: () => fetchWorkspace(),
    enabled: hasSession,
    staleTime: 60_000,
    retry: false,
  });

  const features = workspaceData?.features ?? allEngineFeatures;

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <Link to="/dashboard" className="flex items-center gap-2.5 px-1 py-1.5">
          <span className="flex size-6 shrink-0 items-center justify-center border border-primary/40 bg-tier1-soft text-[11px] font-bold text-tier1">
            O
          </span>
          {!collapsed && (
            <span className="flex flex-col leading-tight">
              <span className="text-sm font-semibold tracking-tight">KnL Engine</span>
              <span className="tabular text-[10px] text-muted-foreground">v2.4 · workspace</span>
            </span>
          )}
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <Group label="01 · Qualification" items={qualification} features={features} />
        <Group label="02 · Content" items={content} features={features} />
        <Group label="03 · Account" items={account} features={features} />
        <Group label="Workspace" items={workspace} features={features} />
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <div className="flex items-center gap-2.5 px-1 py-1.5">
          <span className="pulse-dot size-1.5 shrink-0 rounded-full bg-tier1 text-tier1" />
          {!collapsed && (
            <span className="text-[11px] text-muted-foreground">automation pipeline active</span>
          )}
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
