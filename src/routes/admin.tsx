import { useMemo, useState } from "react";
import { createFileRoute, Link, Outlet, redirect, useRouterState } from "@tanstack/react-router";
import {
  BriefcaseBusiness,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Clapperboard,
  LayoutDashboard,
  Megaphone,
  Menu,
  Search,
  Settings,
  ShoppingBag,
  Store,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { UserMenu } from "@/components/oasis/user-menu";
import { NotificationBell } from "@/components/oasis/account-actions";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw redirect({ to: "/auth" });
  },
  head: () => ({
    meta: [
      { title: "KnL admin console" },
      {
        name: "description",
        content: "Manage KnL clients, stores, content, payments and account requests.",
      },
      { property: "og:title", content: "KnL admin console" },
      {
        property: "og:description",
        content: "Manage KnL clients, stores, content, payments and account requests.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminLayout,
  errorComponent: AdminError,
});

function AdminError({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : "Something went wrong.";
  const unauthorized = /unauthor/i.test(message);
  return (
    <div className="mx-auto max-w-lg space-y-3 p-10">
      <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
        {unauthorized ? "Sign-in required" : "Error"}
      </p>
      <h1 className="text-lg font-semibold">
        {unauthorized ? "This console needs an admin session" : "Could not load this page"}
      </h1>
      <p className="text-xs text-muted-foreground">
        {unauthorized ? "Sign in with an admin account to continue." : message}
      </p>
      <div className="flex gap-2 pt-1">
        <Button asChild size="sm">
          <Link to="/auth">Sign in</Link>
        </Button>
        <Button asChild size="sm" variant="outline">
          <Link to="/">Back to KnL Mall</Link>
        </Button>
      </div>
    </div>
  );
}

type NavItem = { title: string; url: string; exact?: boolean; keywords?: string };
type NavSection = { label: string; icon: typeof LayoutDashboard; items: NavItem[] };

// One clear business area per sidebar entry; its tools appear as tabs above the page.
const navSections: NavSection[] = [
  {
    label: "Overview",
    icon: LayoutDashboard,
    items: [
      {
        title: "Admin overview",
        url: "/admin",
        exact: true,
        keywords: "home dashboard totals urgent",
      },
    ],
  },
  {
    label: "Clients & Sales",
    icon: BriefcaseBusiness,
    items: [
      { title: "Client accounts", url: "/admin/partners", keywords: "partners subscribers plans" },
      { title: "All users", url: "/admin/users", keywords: "people logins access" },
      { title: "Client requests", url: "/admin/requests", keywords: "approvals modules" },
      { title: "Sales pipeline", url: "/admin/pipeline", keywords: "prospects leads acquisition" },
      { title: "Onboarding", url: "/admin/onboarding", keywords: "setup launch handover" },
      { title: "Seller applications", url: "/admin/sellers", keywords: "vendors approval stores" },
      { title: "Activations", url: "/admin/activations", keywords: "account activation" },
    ],
  },
  {
    label: "Team & HR",
    icon: Users,
    items: [
      { title: "Team & tasks", url: "/admin/team", keywords: "workers assignments pay reports" },
      { title: "HR agencies", url: "/admin/hr-agencies", keywords: "recruiters recruitment staff" },
      { title: "Voice calls", url: "/admin/calls", keywords: "phone clients sales agent" },
    ],
  },
  {
    label: "Mall",
    icon: ShoppingBag,
    items: [
      { title: "Combos", url: "/admin/combos", keywords: "bundles packs reseller" },
      { title: "Services", url: "/admin/services", keywords: "projects service book" },
      { title: "Customer reviews", url: "/admin/reviews", keywords: "store feedback" },
    ],
  },
  {
    label: "Marketing",
    icon: Megaphone,
    items: [
      {
        title: "Content & campaigns",
        url: "/admin/marketing",
        keywords: "posts images flyers content",
      },
      { title: "Meta Ads", url: "/admin/ads", keywords: "facebook instagram advertising" },
      { title: "Videos & reels", url: "/admin/videos", keywords: "media reels" },
      { title: "Email marketing", url: "/admin/email", keywords: "brevo newsletter campaigns" },
      {
        title: "Home & Style automation",
        url: "/admin/home-style-automation",
        keywords: "products automated",
      },
      { title: "Store automation", url: "/admin/store-automation", keywords: "social publishing" },
      {
        title: "Affiliate programs",
        url: "/admin/affiliate",
        keywords: "earnings partners referrals",
      },
      {
        title: "Affiliate autopilot",
        url: "/admin/affiliate-engine",
        keywords: "tracking posting queue",
      },
    ],
  },
  {
    label: "Studio",
    icon: Clapperboard,
    items: [
      { title: "Open KNL Studio", url: "/studio", keywords: "video film music production" },
      {
        title: "Studio testers",
        url: "/admin/studio-testers",
        keywords: "access credits requests",
      },
    ],
  },
  {
    label: "Finance",
    icon: CircleDollarSign,
    items: [
      { title: "Credits", url: "/admin/credits", keywords: "wallets adjustments packs" },
      { title: "Payments", url: "/admin/payments", keywords: "invoices billing schedules money" },
    ],
  },
  {
    label: "Settings",
    icon: Settings,
    items: [
      { title: "Company setup", url: "/admin/business", keywords: "business milestones" },
      { title: "AI & APIs", url: "/admin/ai", keywords: "models providers keys" },
      { title: "Social channels", url: "/admin/channels", keywords: "connections facebook tiktok" },
      { title: "Meta API", url: "/admin/meta", keywords: "facebook settings" },
      { title: "Webhooks", url: "/admin/webhooks", keywords: "automation engine tester" },
      { title: "System", url: "/admin/system", keywords: "administration health" },
    ],
  },
];

const pageIndex = navSections.flatMap((section) =>
  section.items.map((item) => ({ ...item, section: section.label })),
);
const isActive = (pathname: string, item: NavItem) =>
  item.exact ? pathname === item.url : pathname === item.url || pathname.startsWith(item.url + "/");

function AdminLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const activeSection =
    navSections.find((section) => section.items.some((item) => isActive(pathname, item))) ??
    navSections[0]!;
  const activePage = pageIndex.find((item) => isActive(pathname, item));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return [];
    return pageIndex
      .filter((item) =>
        `${item.title} ${item.section} ${item.keywords ?? ""}`.toLowerCase().includes(needle),
      )
      .slice(0, 8);
  }, [query]);
  const closeSearch = () => {
    setSearchOpen(false);
    setQuery("");
  };

  return (
    <div className="admin-shell min-h-screen bg-background text-foreground">
      {mobileOpen ? (
        <Button
          type="button"
          variant="ghost"
          aria-label="Close navigation"
          className="fixed inset-0 z-40 h-auto w-auto rounded-none bg-admin-overlay hover:bg-admin-overlay lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside
        className={cn(
          "admin-sidebar fixed inset-y-0 left-0 z-50 flex flex-col transition-[width,transform] duration-200",
          collapsed ? "lg:w-[76px]" : "lg:w-[250px]",
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
        )}
      >
        <div className="grid h-[68px] grid-cols-[minmax(0,1fr)_auto] items-center border-b border-admin-sidebar-line px-4">
          <Link
            to="/admin"
            className="flex min-w-0 items-center gap-2.5"
            onClick={() => setMobileOpen(false)}
          >
            <span className="admin-mark flex size-8 shrink-0 items-center justify-center text-lg font-black">
              K
            </span>
            {!collapsed ? (
              <span className="min-w-0">
                <span className="block truncate text-xl font-semibold text-admin-sidebar-foreground">
                  KnL
                </span>
                <span className="block text-[8px] uppercase tracking-[0.28em] text-admin-sidebar-muted">
                  Admin control centre
                </span>
              </span>
            ) : null}
          </Link>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close navigation"
            className="text-admin-sidebar-muted hover:bg-admin-sidebar-active hover:text-admin-sidebar-foreground lg:hidden"
            onClick={() => setMobileOpen(false)}
          >
            <X />
          </Button>
        </div>

        <nav className="min-h-0 flex-1 overflow-y-auto px-2 py-4" aria-label="Admin navigation">
          <p
            className={cn(
              "mb-2 px-3 text-[8px] font-semibold uppercase tracking-[0.2em] text-admin-sidebar-muted",
              collapsed && "sr-only",
            )}
          >
            Workspace
          </p>
          <div className="space-y-1">
            {navSections.map((section) => {
              const active = section === activeSection;
              const Icon = section.icon;
              return (
                <div key={section.label}>
                  {section.label === "Settings" ? (
                    <p
                      className={cn(
                        "mb-2 mt-5 px-3 text-[8px] font-semibold uppercase tracking-[0.2em] text-admin-sidebar-muted",
                        collapsed && "sr-only",
                      )}
                    >
                      Configuration
                    </p>
                  ) : null}
                  <Link
                    to={section.items[0]!.url}
                    title={collapsed ? section.label : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex min-h-11 items-center gap-3 rounded-[2px] px-3 py-2 text-[12px] font-medium transition-colors",
                      active
                        ? "bg-admin-sidebar-active text-admin-sidebar-foreground"
                        : "text-admin-sidebar-muted hover:bg-admin-sidebar-hover hover:text-admin-sidebar-foreground",
                      collapsed && "justify-center px-0",
                    )}
                  >
                    <Icon className="size-4 shrink-0" strokeWidth={1.8} />
                    {!collapsed ? (
                      <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
                        <span className="truncate">{section.label}</span>
                        {section.items.length > 1 ? (
                          <span className="tabular text-[9px] text-admin-sidebar-muted">
                            {section.items.length}
                          </span>
                        ) : null}
                      </span>
                    ) : null}
                  </Link>
                </div>
              );
            })}
          </div>
        </nav>

        <div className="border-t border-admin-sidebar-line p-3">
          <Link
            to="/"
            className={cn(
              "flex items-center gap-3 rounded-[2px] border border-admin-sidebar-line p-3 text-admin-sidebar-foreground",
              collapsed && "justify-center p-2",
            )}
          >
            <Store className="size-5 shrink-0 text-admin-sidebar-brand" />
            {!collapsed ? (
              <span className="min-w-0">
                <span className="block truncate text-xs font-semibold">KnL Mall</span>
                <span className="block truncate text-[9px] text-admin-sidebar-muted">
                  View public marketplace
                </span>
              </span>
            ) : null}
          </Link>
          <Button
            variant="ghost"
            size="icon"
            aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
            className="mt-2 hidden w-full text-admin-sidebar-muted hover:bg-admin-sidebar-hover hover:text-admin-sidebar-foreground lg:flex"
            onClick={() => setCollapsed((value) => !value)}
          >
            {collapsed ? <ChevronRight /> : <ChevronLeft />}
          </Button>
        </div>
      </aside>

      <div
        className={cn(
          "min-w-0 transition-[padding] duration-200",
          collapsed ? "lg:pl-[76px]" : "lg:pl-[250px]",
        )}
      >
        <header className="admin-topbar sticky top-0 z-30 flex h-[68px] items-center gap-2 px-3 sm:gap-4 sm:px-5">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Open navigation"
            className="shrink-0 lg:hidden"
            onClick={() => setMobileOpen(true)}
          >
            <Menu />
          </Button>
          <div className="hidden min-w-0 shrink-0 xl:block">
            <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              {activeSection.label}
            </p>
            <p className="mt-0.5 truncate text-xs font-semibold">
              {activePage?.title ?? "KnL Admin"}
            </p>
          </div>
          <div
            className="relative mx-auto w-full min-w-0 max-w-md"
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null))
                setSearchOpen(false);
            }}
          >
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setSearchOpen(true);
              }}
              onFocus={() => setSearchOpen(true)}
              onKeyDown={(event) => {
                if (event.key === "Escape") closeSearch();
              }}
              placeholder="Find an admin page…"
              aria-label="Find an admin page"
              aria-expanded={searchOpen && Boolean(query.trim())}
              className="h-9 w-full rounded-[2px] border border-input bg-card pl-9 pr-3 text-xs outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-ring/20"
            />
            {searchOpen && query.trim() ? (
              <div className="absolute left-0 right-0 top-11 z-50 overflow-hidden rounded-[2px] border border-border bg-popover text-popover-foreground shadow-lg">
                <p className="border-b border-border px-3 py-2 text-[9px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Admin pages
                </p>
                {results.length ? (
                  results.map((item) => (
                    <Link
                      key={item.url}
                      to={item.url}
                      onClick={closeSearch}
                      className="flex items-center justify-between gap-3 border-b border-border px-3 py-2.5 text-xs last:border-0 hover:bg-accent"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{item.title}</span>
                        <span className="mt-0.5 block truncate text-[9px] text-muted-foreground">
                          {item.section}
                        </span>
                      </span>
                      <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
                    </Link>
                  ))
                ) : (
                  <p className="px-3 py-5 text-center text-xs text-muted-foreground">
                    No admin page matches “{query.trim()}”.
                  </p>
                )}
              </div>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <NotificationBell />
            <UserMenu />
            <ChevronDown className="hidden size-3 text-muted-foreground sm:block" />
          </div>
        </header>
        {activeSection.items.length > 1 ? (
          <nav
            aria-label={`${activeSection.label} pages`}
            className="sticky top-[68px] z-20 flex gap-1 overflow-x-auto overscroll-x-contain border-b border-border bg-background px-3 sm:px-5"
          >
            <span className="flex shrink-0 items-center pr-3 text-[9px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              {activeSection.label}
            </span>
            {activeSection.items.map((item) => (
              <Link
                key={item.url}
                to={item.url}
                className={cn(
                  "shrink-0 border-b-2 px-3 py-3 text-[12px] font-medium transition-colors",
                  isActive(pathname, item)
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {item.title}
              </Link>
            ))}
          </nav>
        ) : null}
        <main className="min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
