import { createFileRoute, Link } from "@tanstack/react-router";
import { Building2, ShieldCheck, Users } from "lucide-react";

export const Route = createFileRoute("/login")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Sign in — Oasis HR" },
      { name: "description", content: "Choose the Oasis HR login portal for your account." },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: LoginSelector,
});

const portals = [
  {
    to: "/hr-login" as const,
    title: "Agency & recruiters",
    description: "Agency owners, recruiters and placed employees.",
    icon: Building2,
  },
  {
    to: "/team-login" as const,
    title: "Work team",
    description: "Team members and employees with assigned work.",
    icon: Users,
  },
  {
    to: "/admin-login" as const,
    title: "Administrator",
    description: "System administrators and agency management.",
    icon: ShieldCheck,
  },
];

function LoginSelector() {
  return (
    <main className="grid min-h-screen place-items-center bg-muted/40 px-4 py-10 text-foreground">
      <section className="w-full max-w-2xl">
        <div className="mb-6 text-center">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Oasis HR</p>
          <h1 className="mt-2 font-shop-display text-3xl font-bold">Choose sign-in</h1>
          <p className="mt-2 text-sm text-muted-foreground">Select the portal that belongs to your account.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {portals.map(({ to, title, description, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="group border border-border bg-card p-5 transition-colors hover:border-shop-coral"
            >
              <Icon className="size-6 text-shop-coral" />
              <h2 className="mt-4 font-semibold">{title}</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</p>
              <span className="mt-5 block text-xs font-semibold text-shop-coral">Sign in</span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
