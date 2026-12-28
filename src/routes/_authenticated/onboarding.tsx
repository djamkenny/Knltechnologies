import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { registerConnection } from "@/lib/oasis-connections";
import { ConfigDetail } from "@/components/oasis/config-detail";
import { EngineMonitor } from "@/components/oasis/engine-monitor";
import { LeadConsole } from "@/components/oasis/lead-console";
import { getEngineSettings, saveEngineSettings } from "@/lib/engine.functions";
import {
  FieldRow,
  SelectField,
  SourceCard,
  TierHead,
} from "@/components/oasis/setup-parts";

import {
  bookingProviders,
  campaigns,
  defaultSources,
  defaultTier1Template,
  espProviders,
} from "@/lib/oasis-config";



export const Route = createFileRoute("/_authenticated/onboarding")({
  head: () => ({
    meta: [
      { title: "Setup — KnL Engine" },
      {
        name: "description",
        content:
          "Connect KnL Engine lead sources, map CRM destinations per tier and define automated follow-up rules — all from one setup section.",
      },
      { property: "og:title", content: "Setup — KnL Engine" },
      {
        property: "og:description",
        content: "Connect inbound sources, tier routing and messaging from a single setup screen.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SetupPage,
});

function SetupPage() {
  const [sources, setSources] = useState(defaultSources);
  const [creds, setCreds] = useState<Record<string, Record<string, string>>>({});


  const [t1On, setT1On] = useState(true);
  const [t1Provider, setT1Provider] = useState(bookingProviders[0]!);
  const [t1Msg, setT1Msg] = useState(defaultTier1Template);
  const [t2On, setT2On] = useState(true);
  const [t2Provider, setT2Provider] = useState(espProviders[0]!);
  const [t2Campaign, setT2Campaign] = useState(campaigns[0]!);
  const [t3Mode, setT3Mode] = useState("Send standard acknowledgment email");

  const [tier1Min, setTier1Min] = useState(80);
  const [tier2Min, setTier2Min] = useState(50);
  const [snapVersion, setSnapVersion] = useState(0);

  const active = sources.filter((s) => s.enabled);

  
  const saveSettings = useServerFn(saveEngineSettings);
  const loadSettings = useServerFn(getEngineSettings);

  /** Hydrate the form with whatever is currently saved so it can be edited. */
  useEffect(() => {
    void loadSettings()
      .then((s) => {
        if (!s) return;
        const th = (s.thresholds ?? {}) as { tier1?: number; tier2?: number };
        if (typeof th.tier1 === "number") setTier1Min(th.tier1);
        if (typeof th.tier2 === "number") setTier2Min(th.tier2);

 const rawMsg = (s.messaging ?? {}) as Record<string, unknown>;
        const messaging: Record<string, Record<string, unknown>> = {};
        for (const [k, v] of Object.entries(rawMsg)) {
          const flat = /^(tier[123])_(.+)$/.exec(k);
          if (flat) (messaging[flat[1]!] ??= {})[flat[2]!] = v;
          else if (v && typeof v === "object")
            messaging[k] = { ...(messaging[k] ?? {}), ...(v as Record<string, unknown>) };
        }
        const str = (v: unknown) => (typeof v === "string" && v.length > 0 ? v : null);


        const m1 = messaging["tier1"] ?? {};
        if (typeof m1["enabled"] === "boolean") setT1On(m1["enabled"]);
        if (str(m1["provider"])) setT1Provider(String(m1["provider"]));
        if (str(m1["template"])) setT1Msg(String(m1["template"]));

        const m2 = messaging["tier2"] ?? {};
        if (typeof m2["enabled"] === "boolean") setT2On(m2["enabled"]);
        if (str(m2["provider"])) setT2Provider(String(m2["provider"]));
        if (str(m2["campaign"])) setT2Campaign(String(m2["campaign"]));

        const m3 = messaging["tier3"] ?? {};
        if (str(m3["action"])) setT3Mode(String(m3["action"]));
      })
      .catch(() => undefined);
  }, [loadSettings]);




  return (
    <div className="mx-auto max-w-[1200px] px-5 py-8">
      <h1 className="text-2xl font-semibold tracking-tight">Setup</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Enter your credentials and hit connect — the automation engine opens each connection for you
      </p>

      <div className="mt-6 space-y-6">
        <LeadConsole />
        <EngineMonitor />
        <ConfigDetail refreshKey={snapVersion} />
      </div>

      <div className="mt-10 space-y-10">
        <section className="space-y-4">
          <div className="flex items-baseline justify-between border-b border-border pb-2">
            <h2 className="text-sm font-semibold tracking-tight">Scoring thresholds</h2>
            <span className="text-[11px] text-muted-foreground">tier cut-offs used by the engine</span>
          </div>
          <div className="panel grid gap-3 p-5 md:grid-cols-2">
            <FieldRow label="Tier 1 minimum score" hint="hot leads at or above this score">
              <Input
                type="number"
                min={0}
                max={100}
                value={tier1Min}
                onChange={(e) => setTier1Min(Number(e.target.value))}
                className="tabular h-8 text-xs"
              />
            </FieldRow>
            <FieldRow label="Tier 2 minimum score" hint="anything below this becomes Tier 3">
              <Input
                type="number"
                min={0}
                max={100}
                value={tier2Min}
                onChange={(e) => setTier2Min(Number(e.target.value))}
                className="tabular h-8 text-xs"
              />
            </FieldRow>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex items-baseline justify-between border-b border-border pb-2">
            <h2 className="text-sm font-semibold tracking-tight">Lead sources</h2>
            <span className="tabular text-[11px] text-muted-foreground">
              {active.length} of {sources.length} channels active
            </span>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {sources.map((s) => (
              <SourceCard
                key={s.id}
                name={s.name}
                provider={s.id}

                detail={s.detail}
                enabled={s.enabled}
                fields={s.fields}
                values={creds[s.id] ?? {}}
                onValue={(key, value) =>
                  setCreds((prev) => ({
                    ...prev,
                    [s.id]: { ...(prev[s.id] ?? {}), [key]: value },
                  }))
                }
                onToggle={(v) =>
                  setSources((prev) => prev.map((p) => (p.id === s.id ? { ...p, enabled: v } : p)))
                }
              />
            ))}
          </div>
        </section>


        <section className="space-y-4">
          <div className="flex items-baseline justify-between border-b border-border pb-2">
            <h2 className="text-sm font-semibold tracking-tight">Messaging rules</h2>
            <span className="text-[11px] text-muted-foreground">automated follow-up per tier</span>
          </div>

          <div className="panel p-5">
            <TierHead tier={1} title="Tier 1 — instant booking link" range="sla 120s" />
            <div className="mt-4 flex items-center justify-between border-b border-border pb-4">
              <span className="text-xs text-muted-foreground">Send instant meeting booking link</span>
              <Switch checked={t1On} onCheckedChange={setT1On} />
            </div>
            {t1On && (
              <div className="mt-4 space-y-3">
                <SelectField
                  label="Booking provider"
                  value={t1Provider}
                  options={bookingProviders}
                  onChange={setT1Provider}
                />
                <FieldRow
                  label="Message template"
                  hint="Dynamic tags: {{first_name}} · {{meeting_link}} · {{company}}"
                >
                  <Textarea
                    value={t1Msg}
                    onChange={(e) => setT1Msg(e.target.value)}
                    rows={4}
                    className="text-xs"
                  />
                </FieldRow>
              </div>
            )}
          </div>

          <div className="panel p-5">
            <TierHead tier={2} title="Tier 2 — nurture sequence" range="sla 60m" />
            <div className="mt-4 flex items-center justify-between border-b border-border pb-4">
              <span className="text-xs text-muted-foreground">Trigger nurture sequence</span>
              <Switch checked={t2On} onCheckedChange={setT2On} />
            </div>
            {t2On && (
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <SelectField
                  label="Email provider"
                  value={t2Provider}
                  options={espProviders}
                  onChange={setT2Provider}
                />
                <SelectField
                  label="Campaign / tag"
                  value={t2Campaign}
                  options={campaigns}
                  onChange={setT2Campaign}
                />
              </div>
            )}
          </div>

          <div className="panel p-5">
            <TierHead tier={3} title="Tier 3 — acknowledgment" range="sla 24h" />
            <div className="mt-4">
              <SelectField
                label="Action"
                value={t3Mode}
                options={["Send standard acknowledgment email", "No action (log only)"]}
                onChange={setT3Mode}
              />
            </div>
          </div>
        </section>
      </div>

      <div className="mt-8 flex items-center justify-end gap-3 border-t border-border pt-4">
        <span className="text-[11px] text-muted-foreground">
          Changes apply to the live automation pipeline
        </span>
        <Button
          type="button"
          size="sm"
          className="h-8 text-xs"
          onClick={() => {
            void saveSettings({
              data: {
                thresholds: { tier1: tier1Min, tier2: tier2Min },
                messaging: {
                  tier1: { enabled: t1On, provider: t1Provider, template: t1Msg },
                  tier2: { enabled: t2On, provider: t2Provider, campaign: t2Campaign },
                  tier3: { action: t3Mode },
                },
              },
            })
              .then(() => {
                registerConnection("messaging", "tier-1", `Tier 1 · ${t1Provider}`);
                registerConnection("messaging", "tier-2", `Tier 2 · ${t2Provider}`);
                setSnapVersion((v) => v + 1);
                toast.success("Configuration saved", {
                  description:
                    "Routing and messaging rules now travel with every lead sent to the automation engine.",
                });
              })
              .catch((err: Error) =>
                toast.error("Could not save configuration", { description: err.message }),
              );
          }}
        >
          Save configuration
        </Button>
      </div>
    </div>
  );
}
