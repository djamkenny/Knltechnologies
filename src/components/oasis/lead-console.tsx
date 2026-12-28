import { Fragment, useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Activity, ChevronDown, Gauge, Send, Share2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { TierBadge } from "@/components/oasis/tier-badge";
import {
  deleteLeadDestination,
  getSetupMetrics,
  listEngineLeads,
  listLeadDestinations,
  saveLeadDestination,
  setDestinationStatus,
  simulateInboundLead,
  testDestinationWebhook,
} from "@/lib/engine.functions";

import type { Tier } from "@/lib/oasis-live";
import { cn } from "@/lib/utils";

import {
  DEFAULT_ENGINE_TEST_URL,
  getEngineEndpoint,
} from "@/lib/oasis-engine-endpoint";


type Provider = "google_sheets" | "slack" | "airtable" | "hubspot";

const providers: { value: Provider; label: string }[] = [
  { value: "google_sheets", label: "Google Sheets" },
  { value: "slack", label: "Slack Webhook" },
  { value: "airtable", label: "Airtable" },
  { value: "hubspot", label: "HubSpot CRM" },
];

interface EngineLeadRow {
  leadId: string;
  stage: string;
  score: number | null;
  tier: number | null;
  routedTo: string | null;
  name: string | null;
  company: string | null;
  email: string | null;
  receivedAt: string;
  raw: string;
}

interface DestinationRow {
  id: string;
  provider: string;
  label: string;
  status: string;
  lastError: string | null;
  updatedAt: string;
  hasToken: boolean;
  webhookUrl: string;
  alertChannel: string;
  airtableBaseId: string;
  airtableTableName: string;
  apiUrl: string;
  tierTrigger: string;
}



const field =
  "w-full border border-border bg-transparent px-3 py-2 text-xs outline-none placeholder:text-muted-foreground focus:border-primary/50";

function Label({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
      {children}
    </span>
  );
}

function Metric({
  label,
  value,
  caption,
  icon: Icon,
}: {
  label: string;
  value: string;
  caption: string;
  icon: typeof Users;
}) {
  return (
    <div className="panel flex flex-col justify-between gap-5 p-5">
      <div className="flex items-start justify-between">
        <Label>{label}</Label>
        <Icon className="size-3.5 text-muted-foreground" strokeWidth={1.5} />
      </div>
      <div>
        <p className="tabular text-[30px] font-semibold leading-none tracking-tight">{value}</p>
        <p className="mt-1.5 text-[11px] text-muted-foreground">{caption}</p>
      </div>
    </div>
  );
}

export function LeadConsole() {
  const fetchMetrics = useServerFn(getSetupMetrics);
  const fetchLeads = useServerFn(listEngineLeads);
  const fetchDestinations = useServerFn(listLeadDestinations);
  const saveDestination = useServerFn(saveLeadDestination);
  const changeStatus = useServerFn(setDestinationStatus);
  const removeDestination = useServerFn(deleteLeadDestination);
  const testWebhook = useServerFn(testDestinationWebhook);
  const simulate = useServerFn(simulateInboundLead);

  const [metrics, setMetrics] = useState({
    totalLeads: 0,
    avgScore: 0,
    destinations: 0,
    online: 0,
    health: 100,
  });
  const [leads, setLeads] = useState<EngineLeadRow[]>([]);
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [destinations, setDestinations] = useState<DestinationRow[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Destination form
  const [provider, setProvider] = useState<Provider>("google_sheets");
  const [label, setLabel] = useState("Primary revenue sheet");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [alertChannel, setAlertChannel] = useState("");
  const [apiToken, setApiToken] = useState("");
  const [baseId, setBaseId] = useState("");
  const [tableName, setTableName] = useState("");
  const [apiUrl, setApiUrl] = useState("");
  const [tierTrigger, setTierTrigger] = useState<"tier1" | "tier2" | "all">("all");
  const [savingDest, setSavingDest] = useState(false);
  const [testing, setTesting] = useState(false);

  // Simulator
  const [sim, setSim] = useState({
    name: "Dana Whitfield",
    email: "dana@northwind.io",
    company: "Northwind Logistics",
    phone: "+1 415 555 0139",
    team_size: "50-200",
    item_title: "Fleet routing automation",
    request_kind: "service" as "product" | "service",
    quantity: "1",
    budget: "",
    message: "We need automated routing for ~600 inbound leads a month.",
  });
  const [target, setTarget] = useState(DEFAULT_ENGINE_TEST_URL);
  const [sending, setSending] = useState(false);
  const [response, setResponse] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [m, l, d] = await Promise.all([fetchMetrics(), fetchLeads(), fetchDestinations()]);
      setMetrics(m as typeof metrics);
      setLeads((l as { leads: EngineLeadRow[] }).leads);
      setDestinations((d as { destinations: DestinationRow[] }).destinations);
    } catch {
      /* keep last snapshot */
    }
  }, [fetchMetrics, fetchLeads, fetchDestinations]);

  const resetForm = () => {
    setEditingId(null);
    setProvider("google_sheets");
    setLabel("Primary revenue sheet");
    setWebhookUrl("");
    setAlertChannel("");
    setApiToken("");
    setBaseId("");
    setTableName("");
    setApiUrl("");
    setTierTrigger("all");
  };

  const editDestination = (d: DestinationRow) => {
    setEditingId(d.id);
    setProvider(d.provider as Provider);
    setLabel(d.label);
    setWebhookUrl(d.webhookUrl);
    setAlertChannel(d.alertChannel);
    setApiToken("");
    setBaseId(d.airtableBaseId);
    setTableName(d.airtableTableName);
    setApiUrl(d.apiUrl ?? "");
    setTierTrigger((d.tierTrigger as "tier1" | "tier2" | "all") ?? "all");
    if (typeof window !== "undefined")
      document.getElementById("destination-form")?.scrollIntoView({ behavior: "smooth" });
  };

  const toggleDestination = async (d: DestinationRow) => {
    setBusyId(d.id);
    try {
      const next = d.status === "disabled" ? "online" : "disabled";
      await changeStatus({ data: { id: d.id, status: next } });
      toast.success(`${d.label} ${next === "online" ? "activated" : "disabled"}`);
      await refresh();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const connectDestination = async (d: DestinationRow) => {
    const url =
      d.provider === "slack"
        ? d.alertChannel || d.webhookUrl
        : d.provider === "airtable"
          ? d.apiUrl || d.webhookUrl
          : d.webhookUrl;
    if (!url) {
      toast.error("This destination has no webhook URL — edit it first");
      return;
    }
    setBusyId(d.id);
    try {
      const res = (await testWebhook({ data: { url } })) as { ok: boolean; status: number; body: string };
      if (res.ok) {
        await changeStatus({ data: { id: d.id, status: "online" } });
        toast.success(`${d.label} connected · endpoint responded ${res.status}`);
      } else {
        toast.error(`${d.label} did not respond · ${res.status || ""} ${res.body}`.trim());
      }
      await refresh();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const dropDestination = async (d: DestinationRow) => {
    setBusyId(d.id);
    try {
      await removeDestination({ data: { id: d.id } });
      if (editingId === d.id) resetForm();
      toast.success(`${d.label} removed`);
      await refresh();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };


  useEffect(() => {
    setTarget(getEngineEndpoint());
  }, []);

  useEffect(() => {

    void refresh();
    const poll = window.setInterval(() => void refresh(), 5000);
    return () => window.clearInterval(poll);
  }, [refresh]);

  const onSaveDestination = async () => {
    setSavingDest(true);
    try {
      await saveDestination({
        data: {
          provider,
          label,
          webhook_url: webhookUrl,
          alert_channel: alertChannel,
          api_token: apiToken,
          airtable_base_id: baseId,
          airtable_table_name: tableName,
          api_url: apiUrl,
          tier_trigger: tierTrigger,
        },
      });
      toast.success(`${label} saved · routing ${tierTrigger === "all" ? "all tiers" : tierTrigger}`);
      setEditingId(null);
      void refresh();

    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSavingDest(false);
    }
  };

  const onTest = async () => {
    const url =
      provider === "slack"
        ? alertChannel || webhookUrl
        : provider === "airtable"
          ? apiUrl || webhookUrl
          : webhookUrl;
    if (!url) {
      toast.error("Add an endpoint URL first");
      return;
    }
    setTesting(true);
    try {
      const res = (await testWebhook({ data: { url } })) as {
        ok: boolean;
        status: number;
        body: string;
      };
      if (res.ok) toast.success(`Endpoint responded ${res.status}`);
      else toast.error(`Test failed · ${res.status || ""} ${res.body}`.trim());
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setTesting(false);
    }
  };

  const onSimulate = async () => {
    setSending(true);
    setResponse(null);
    try {
      const res = (await simulate({
        data: {
          url: target,
          lead_data: {
            name: sim.name,
            email: sim.email,
            company: sim.company,
            phone: sim.phone,
            team_size: sim.team_size,
            item_title: sim.item_title,
            request_kind: sim.request_kind,
            quantity: Number(sim.quantity) || 1,
            ...(sim.budget.trim() !== "" && Number.isFinite(Number(sim.budget))
              ? { budget: Number(sim.budget) }
              : {}),
            message: sim.message,
          },
        },
      })) as {
        ok: boolean;
        status: number;
        body: string;
        payload: string | null;
      };
      setResponse(
        `HTTP ${res.status || "—"} ${res.ok ? "OK" : "FAILED"}\n\n${res.body || "(empty response)"}\n\n— payload sent —\n${res.payload ?? ""}`,
      );
      if (res.ok) toast.success("Lead accepted by the automation engine");
      else toast.error("Engine rejected the submission");
      void refresh();
    } catch (err) {
      setResponse((err as Error).message);
      toast.error((err as Error).message);
    } finally {
      setSending(false);
    }
  };

  const showWebhook = provider !== "airtable" && provider !== "hubspot";
  const showToken = provider === "airtable" || provider === "hubspot";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">
            KnL Engine Intelligence &amp; Lead Engine
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Configure destinations, fire test leads and watch the engine callbacks land.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 border border-tier1/30 bg-tier1-soft px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-tier1">
          <span className="size-1.5 animate-pulse rounded-full bg-current" />
          Active · live production mode
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          label="Total leads processed"
          value={metrics.totalLeads.toLocaleString()}
          caption="all-time inbound records"
          icon={Users}
        />
        <Metric
          label="Avg. qualification score"
          value={`${metrics.avgScore}%`}
          caption="AI scoring across scored leads"
          icon={Gauge}
        />
        <Metric
          label="Routing destinations"
          value={`${metrics.online} connected`}
          caption={`${metrics.destinations} configured`}
          icon={Share2}
        />
        <Metric
          label="Automation health"
          value={`${metrics.health}%`}
          caption="successful engine events"
          icon={Activity}
        />
      </div>

      <section id="destination-form" className="panel p-5 md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold tracking-tight">Where should new leads be sent?</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              This is for enquiries from your capture page only. Orders from your Mall storefront
              are sent separately — set those under My storefront. Credentials are stored securely.
            </p>

          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground underline-offset-4 hover:underline"
            >
              Editing · new destination
            </button>
          )}
        </div>


        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="space-y-1.5">
            <Label>Destination provider</Label>
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value as Provider)}
              className={field}
            >
              {providers.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5">
            <Label>Provider name / label</Label>
            <Input value={label} onChange={(e) => setLabel(e.target.value)} className="text-xs" />
          </label>

          {showWebhook && (
            <label className="space-y-1.5 md:col-span-2">
              <Label>
                {provider === "google_sheets" ? "Google Sheet web app URL" : "Webhook URL"}
              </Label>
              <Input
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder={
                  provider === "google_sheets"
                    ? "https://script.google.com/macros/s/.../exec"
                    : "https://your-endpoint.example/leads"
                }
                className="text-xs"
              />
              {provider === "google_sheets" && (
                <span className="block text-[11px] text-muted-foreground">
                  Each qualified lead is added as a new row in that sheet.
                </span>
              )}
            </label>

          )}

          {provider === "slack" && (
            <label className="space-y-1.5 md:col-span-2">
              <Label>Alert channel / webhook</Label>
              <Input
                value={alertChannel}
                onChange={(e) => setAlertChannel(e.target.value)}
                placeholder="#revops-hot-leads"
                className="text-xs"
              />
            </label>
          )}

          {provider === "airtable" && (
            <>
              <label className="space-y-1.5">
                <Label>Base ID</Label>
                <Input
                  value={baseId}
                  onChange={(e) => setBaseId(e.target.value)}
                  placeholder="appXXXXXXXXXXXXXX"
                  className="text-xs"
                />
              </label>
              <label className="space-y-1.5 md:col-span-2">
                <Label>Airtable API endpoint</Label>
                <Input
                  value={apiUrl}
                  onChange={(e) => {
                    const next = e.target.value;
                    setApiUrl(next);
                    const m = next.match(/airtable\.com\/v0\/(app[a-zA-Z0-9]+)\/([^/?#]+)/);
                    if (m) {
                      setBaseId(m[1] ?? "");
                      setTableName(decodeURIComponent(m[2] ?? ""));
                    }
                  }}
                  placeholder="https://api.airtable.com/v0/appXXXX/tblXXXX"
                  className="text-xs"
                />
              </label>
              <label className="space-y-1.5">
                <Label>Table name</Label>
                <Input
                  value={tableName}
                  onChange={(e) => setTableName(e.target.value)}
                  placeholder="Warm pipeline"
                  className="text-xs"
                />
              </label>
            </>
          )}

          {showToken && (
            <label className="space-y-1.5 md:col-span-2">
              <Label>API token / key</Label>
              <Input
                type="password"
                value={apiToken}
                onChange={(e) => setApiToken(e.target.value)}
                placeholder="••••••••••••"
                className="text-xs"
              />
            </label>
          )}

          <label className="space-y-1.5">
            <Label>Auto-qualify tier trigger</Label>
            <select
              value={tierTrigger}
              onChange={(e) => setTierTrigger(e.target.value as "tier1" | "tier2" | "all")}
              className={field}
            >
              <option value="tier1">Tier 1 only</option>
              <option value="tier2">Tier 2 only</option>
              <option value="all">All tiers</option>
            </select>
          </label>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <Button size="sm" onClick={() => void onSaveDestination()} disabled={savingDest}>
            {savingDest ? "Saving…" : editingId ? "Update destination" : "Save destination"}
          </Button>
          <Button size="sm" variant="outline" onClick={() => void onTest()} disabled={testing}>
            {testing ? "Testing…" : "Test webhook connection"}
          </Button>
        </div>

        <div className="mt-6 border-t border-border pt-5">
          <div className="flex items-baseline justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-[0.14em]">
              Saved destinations
            </h4>
            <span className="tabular text-[11px] text-muted-foreground">
              {destinations.filter((d) => d.status !== "disabled").length} active ·{" "}
              {destinations.length} total
            </span>
          </div>

          {destinations.length === 0 ? (
            <p className="mt-4 text-xs text-muted-foreground">
              No destination saved yet — configure one above and hit save.
            </p>
          ) : (
            <ul className="mt-4 space-y-2">
              {destinations.map((d) => {
                const active = d.status !== "disabled";
                const busy = busyId === d.id;
                return (
                  <li
                    key={d.id}
                    className={cn(
                      "flex flex-wrap items-center gap-3 border border-border px-4 py-3",
                      !active && "opacity-60",
                      editingId === d.id && "border-primary/50 bg-accent/30",
                    )}
                  >
                    <span
                      className={cn(
                        "size-1.5 shrink-0 rounded-full",
                        active ? "bg-tier1" : "bg-muted-foreground/50",
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium">{d.label}</p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {providers.find((p) => p.value === d.provider)?.label ?? d.provider} ·{" "}
                        {d.tierTrigger === "all" ? "all tiers" : d.tierTrigger} ·{" "}
                        {d.webhookUrl || d.alertChannel || d.apiUrl || d.airtableBaseId || "no endpoint"}
                        {d.hasToken ? " · token on file" : ""}
                      </p>
                      {d.lastError && (
                        <p className="truncate text-[11px] text-tier2">{d.lastError}</p>
                      )}
                    </div>
                    <span
                      className={cn(
                        "text-[10px] uppercase tracking-[0.14em]",
                        active ? "text-tier1" : "text-muted-foreground",
                      )}
                    >
                      {active ? d.status : "disabled"}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-[11px]"
                        onClick={() => editDestination(d)}
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-[11px]"
                        disabled={busy}
                        onClick={() => void connectDestination(d)}
                      >
                        Connect
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-[11px]"
                        disabled={busy}
                        onClick={() => void toggleDestination(d)}
                      >
                        {active ? "Disable" : "Activate"}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 text-[11px] text-muted-foreground"
                        disabled={busy}
                        onClick={() => void dropDestination(d)}
                      >
                        Remove
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>


      <section className="panel p-5 md:p-6">
        <h3 className="text-sm font-semibold tracking-tight">Live lead payload simulator</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Fires a synthetic inbound lead — with your live destination config attached — straight at
          the automation engine.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          <label className="space-y-1.5">
            <Label>Request type</Label>
            <select
              value={sim.request_kind}
              onChange={(e) =>
                setSim((p) => ({ ...p, request_kind: e.target.value as "product" | "service" }))
              }
              className="h-9 w-full border border-border bg-background px-3 text-xs outline-none"
            >
              <option value="product">Product purchase</option>
              <option value="service">Service request</option>
            </select>
          </label>
          {(
            [
              ["item_title", "Product / service"],
              ["name", "Buyer name"],
              ["email", "Email"],
              ["phone", "Phone"],
              ["company", "Company"],
              ["quantity", sim.request_kind === "product" ? "Quantity" : "Units / sessions"],
              ["budget", "Budget"],
              ["team_size", "Team size"],
            ] as const
          ).map(([key, text]) => (
            <label key={key} className="space-y-1.5">
              <Label>{text}</Label>
              <Input
                type={key === "quantity" || key === "budget" ? "number" : "text"}
                min={key === "quantity" ? 1 : key === "budget" ? 0 : undefined}
                value={sim[key]}
                onChange={(e) => setSim((p) => ({ ...p, [key]: e.target.value }))}
                className="text-xs"
              />
            </label>
          ))}
          <label className="space-y-1.5 md:col-span-3">
            <Label>
              {sim.request_kind === "product" ? "Delivery details / notes" : "What do you need?"}
            </Label>
            <Textarea
              value={sim.message}
              onChange={(e) => setSim((p) => ({ ...p, message: e.target.value }))}
              className="min-h-20 text-xs"
            />
          </label>
        </div>

        <div className="mt-5">
          <Button size="sm" onClick={() => void onSimulate()} disabled={sending}>
            <Send className="mr-1.5 size-3.5" strokeWidth={1.5} />
            {sending ? "Submitting…" : "Submit lead to engine"}
          </Button>
        </div>

        {response && (
          <pre className="tabular mt-4 max-h-72 overflow-auto border border-border bg-muted/40 p-4 text-[11px] leading-relaxed">
            {response}
          </pre>
        )}
      </section>

      <section className="panel">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <h3 className="text-sm font-semibold tracking-tight">
              Recent inbound leads &amp; callback telemetry
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {leads.length} records returned by the engine · expand a row for the full payload
            </p>
          </div>
        </div>

        <div className="overflow-x-auto border-t border-border">
          <table className="w-full text-left text-xs">
            <thead className="tabular text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              <tr className="border-b border-border">
                <th className="px-5 py-2 font-medium">Timestamp</th>
                <th className="px-3 py-2 font-medium">Lead ID</th>
                <th className="px-3 py-2 font-medium">Name &amp; email</th>
                <th className="px-3 py-2 font-medium">Score / tier</th>
                <th className="px-3 py-2 font-medium">Routed to</th>
                <th className="px-5 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {leads.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-muted-foreground">
                    No engine callbacks yet — submit a lead above to see telemetry land here.
                  </td>
                </tr>
              ) : (
                leads.map((l) => {
                  const open = openRow === l.leadId;
                  const failed = l.stage === "error";
                  const done = l.stage === "delivered";
                  return (
                    <Fragment key={l.leadId}>
                      <tr
                        onClick={() => setOpenRow(open ? null : l.leadId)}
                        className="cursor-pointer border-b border-border/70 transition-colors hover:bg-accent/40"
                      >
                        <td className="tabular px-5 py-3 text-muted-foreground">
                          {new Date(l.receivedAt).toLocaleTimeString()}
                        </td>
                        <td className="tabular px-3 py-3 text-muted-foreground">
                          {l.leadId.slice(0, 8)}
                        </td>
                        <td className="px-3 py-3">
                          <p className="font-medium">{l.name ?? l.company ?? "—"}</p>
                          <p className="text-[11px] text-muted-foreground">{l.email ?? "—"}</p>
                        </td>
                        <td className="px-3 py-3">
                          <span className="tabular mr-2">{l.score ?? "—"}</span>
                          {l.tier ? <TierBadge tier={l.tier as Tier} /> : null}
                        </td>
                        <td className="px-3 py-3 text-muted-foreground">{l.routedTo ?? "—"}</td>
                        <td className="px-5 py-3">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1.5 text-[11px]",
                              failed ? "text-tier2" : done ? "text-tier1" : "text-muted-foreground",
                            )}
                          >
                            <span className="size-1.5 rounded-full bg-current" />
                            {failed ? "Failed" : done ? "Success" : "Pending"}
                            <ChevronDown
                              className={cn("size-3 transition-transform", open && "rotate-180")}
                              strokeWidth={1.5}
                            />
                          </span>
                        </td>
                      </tr>
                      {open && (
                        <tr className="border-b border-border/70 bg-muted/30">
                          <td colSpan={6} className="px-5 py-4">
                            <pre className="tabular max-h-80 overflow-auto text-[11px] leading-relaxed">
                              {JSON.stringify(JSON.parse(l.raw || "{}"), null, 2)}
                            </pre>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
