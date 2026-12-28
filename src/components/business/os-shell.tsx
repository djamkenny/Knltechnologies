import { Award, Building2, UserSearch, BadgeCheck, ClipboardList } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getOsHome } from "@/lib/business-os.functions";
import { osModules, type OsModule } from "@/lib/business-os";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ChangePasswordDialog, KeyRound, LogOut, NotificationBell, useSignOut } from "@/components/oasis/account-actions";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ArrowRight, BarChart3, Bot, ChevronDown, ClipboardCheck, CreditCard, Headset, Home as HomeIcon, Megaphone, Menu, MessageSquareHeart, Package, PenSquare, Settings, Store, Truck, Users, Wallet, X, type LucideIcon } from "lucide-react";

const icons: Record<string, LucideIcon> = { home: HomeIcon, work: Award, setup: ClipboardCheck, agent: Bot, social: MessageSquareHeart, marketing: Megaphone, content: PenSquare, leads: Users, finance: Wallet, products: Package, orders: Truck, assistants: Headset, reports: BarChart3, rclients: Building2, candidates: UserSearch, workforce: BadgeCheck, forms: ClipboardList };

// Former engine pages that still have no OS module of their own.
const tools: { to: "/store" | "/billing" | "/account"; label: string; icon: LucideIcon }[] = [
  { to: "/store", label: "My storefront", icon: Store },
  { to: "/billing", label: "Plan & billing", icon: CreditCard },
  { to: "/account", label: "Settings", icon: Settings },
];

export function useOsHome() {
  const fn = useServerFn(getOsHome);
  return useQuery({
    queryKey: ["os-home", "modules-v1"],
    queryFn: async () => {
      const home = await fn({ data: {} });
      if (!Array.isArray(home?.modules?.enabled)) throw new Error("Could not load your account tools. Please refresh.");
      return home;
    },
    staleTime: 30_000,
    retry: 3,
    retryDelay: (n) => Math.min(1000 * 2 ** n, 8000),
  });
}

export function OsShell({ active, children }: { active?: OsModule; children: ReactNode }) {
  const { data } = useOsHome();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const signOut = useSignOut();
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", close);
    return () => { document.body.style.overflow = previous; window.removeEventListener("keydown", close); };
  }, [open]);
  const initial = (data?.userName ?? "K").charAt(0).toUpperCase();
  const item = (on: boolean) => cn("flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors", on ? "bg-shop-coral font-semibold text-shop-on-coral" : "text-shop-canvas/85 hover:bg-shop-canvas/10");

  return (
    <div className="os-brand min-h-screen bg-shop-canvas font-shop-body text-shop-ink">
      <header className="sticky top-0 z-50 grid h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 bg-shop-green px-2 text-shop-canvas sm:px-4">
        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
          <Button variant="ghost" size="icon" className="size-10 shrink-0 text-shop-canvas hover:bg-shop-canvas/10 lg:hidden" aria-label="Open menu" aria-expanded={open} aria-controls="os-navigation" onClick={() => setOpen(true)}><Menu className="size-5" /></Button>
          <Link to="/os" search={{ m: "home" }} className="flex min-w-0 items-center gap-2 lg:w-48">
            <span className="flex size-8 items-center justify-center rounded-lg bg-shop-coral font-shop-display text-lg font-black text-shop-on-coral">K</span>
            <span className="font-shop-display text-lg font-bold">KnL</span>
            <span className="hidden border-l border-shop-canvas/30 pl-2 text-xs text-shop-coral min-[380px]:inline">Business OS</span>
          </Link>
          <span className="hidden text-sm text-shop-canvas/70 lg:inline">Build · Manage · Grow</span>
        </div>
        <div className="flex shrink-0 items-center gap-1 sm:gap-3">
          <NotificationBell />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" aria-label="Account menu" className="h-10 gap-2 border-l border-shop-canvas/20 px-2 text-left text-shop-canvas hover:bg-shop-canvas/10">
                <span className="flex size-8 items-center justify-center rounded-full bg-shop-coral font-bold text-shop-on-coral">{initial}</span>
                <div className="hidden max-w-40 min-w-0 leading-tight sm:block"><p className="truncate text-sm font-semibold">{data?.userName ?? "…"}</p><p className="truncate text-xs text-shop-canvas/60">{data?.partnerName ?? ""}</p></div>
                <ChevronDown className="size-4 text-shop-canvas/60" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem asChild><Link to="/account"><Settings className="size-4" />Settings</Link></DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setPwOpen(true)}><KeyRound className="size-4" />Change password</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => void signOut()}><LogOut className="size-4" />Log out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <ChangePasswordDialog open={pwOpen} onOpenChange={setPwOpen} />
        </div>
      </header>

      <div className="flex">
         <aside id="os-navigation" className={cn("fixed inset-y-0 left-0 z-[60] w-64 max-w-[85vw] shrink-0 flex-col bg-shop-green text-shop-canvas lg:sticky lg:top-14 lg:z-40 lg:flex lg:h-[calc(100dvh-3.5rem)] lg:w-56", open ? "flex" : "hidden")}>
           <div className="grid h-14 shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center border-b border-shop-canvas/20 px-3 lg:hidden"><span className="font-shop-display font-bold">KnL Business OS</span><Button variant="ghost" size="icon" aria-label="Close menu" className="size-10 text-shop-canvas hover:bg-shop-canvas/10" onClick={() => setOpen(false)}><X /></Button></div>
          <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-3 py-3" aria-label="Business navigation">
            {osModules.filter(x => x.key === "home" || x.key === "work" || x.key === "setup" || data?.modules?.enabled?.includes(x.key)).map((x) => { const I = icons[x.key] ?? HomeIcon; return (
              <Link key={x.key} to="/os" search={{ m: x.key }} onClick={() => setOpen(false)} className={item(pathname === "/os" && active === x.key)}>
                <I className="size-[18px]" />{x.label}
              </Link>); })}
            <div className="mx-2 my-3 border-t border-shop-canvas/15" />
            {tools.filter(t => t.to === "/account" || (t.to === "/store" ? data?.modules?.enabled?.includes("store") : data?.modules?.billing)).map((t) => (
              <Link key={t.to} to={t.to} onClick={() => setOpen(false)} className={item(pathname === t.to)}>
                <t.icon className="size-[18px]" />{t.label}
              </Link>
            ))}
          </nav>
          {data?.modules?.enabled?.includes("agent") && <div className="m-3 rounded-xl border border-shop-coral/50 p-4">
            <Headset className="size-7 text-shop-coral" />
            <p className="mt-2 font-semibold">Need help?</p>
            <p className="mt-1 text-xs text-shop-canvas/70">Your AI business agent is always here to assist you.</p>
            <Link to="/os" search={{ m: "agent" }} className="mt-3 flex items-center justify-center gap-1 rounded-md bg-shop-coral px-3 py-2 text-sm font-semibold text-shop-on-coral">Chat now <ArrowRight className="size-4" /></Link>
          </div>}
        </aside>
        {open && <Button variant="ghost" aria-label="Dismiss navigation" className="fixed inset-0 z-50 h-auto w-full rounded-none bg-shop-green/40 hover:bg-shop-green/40 lg:hidden" onClick={() => setOpen(false)} />}
        <main className="os-workspace min-w-0 flex-1 bg-background p-3 sm:p-4">{children}</main>
      </div>
    </div>
  );
}
