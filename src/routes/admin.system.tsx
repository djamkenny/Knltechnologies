import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  getEngineIntakeEndpoint,
  setEngineIntakeEndpoint,
  pingEngineEndpoint,
} from "@/lib/engine.functions";
import {
  DEFAULT_ENGINE_TEST_URL,
  getEngineEndpoint,
  setEngineEndpoint,
} from "@/lib/oasis-engine-endpoint";
import {
  getPublishWebhook,
  setPublishWebhook,
  testPublishWebhook,
} from "@/lib/publish-webhook.functions";
import {
  listCreditOrders,
  markCreditOrderPaid,
  type CreditOrder,
} from "@/lib/social.functions";



export const Route = createFileRoute("/admin/system")({
  head: () => ({
    meta: [
      { title: "Administration — KnL Engine" },
      {
        name: "description",
        content:
          "Operator-only controls for the KnL Engine: target engine endpoint and low-level transport settings.",
      },
      { property: "og:title", content: "Administration — KnL Engine" },
      {
        property: "og:description",
        content: "Operator-only controls for the KnL Engine transport layer.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdministrationPage,
});

function AdministrationPage() {
  const [url, setUrl] = useState(DEFAULT_ENGINE_TEST_URL);
  const [liveUrl, setLiveUrl] = useState("");
  const [liveSource, setLiveSource] = useState<"override" | "environment">("environment");
  const [probe, setProbe] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const readLive = useServerFn(getEngineIntakeEndpoint);
  const writeLive = useServerFn(setEngineIntakeEndpoint);
  const ping = useServerFn(pingEngineEndpoint);

  useEffect(() => {
    setUrl(getEngineEndpoint());
    void readLive().then((r) => {
      setLiveUrl(r.url);
      setLiveSource(r.source);
    });
  }, [readLive]);

  return (
    <div className="mx-auto w-full max-w-[900px] space-y-6 p-5 md:p-8">
      <header>
        <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
          Operator only
        </p>
        <h1 className="mt-1.5 text-lg font-semibold tracking-tight">Administration</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          Low-level transport controls moved off the Setup page. Changing these affects where lead
          traffic is delivered.
        </p>
      </header>

      <section className="panel p-5 md:p-6">
        <h2 className="text-sm font-semibold tracking-tight">Live engine intake endpoint</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Every captured lead — landing page, public intake API and internal dispatch — is posted
          here. Source: {liveSource === "override" ? "operator override" : "environment default"}.
        </p>

        <div className="mt-5 space-y-1.5">
          <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
            Endpoint URL
          </span>
          <Input
            value={liveUrl}
            onChange={(e) => setLiveUrl(e.target.value)}
            placeholder="https://…"
            className="font-mono text-xs"
          />
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <Button
            size="sm"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await writeLive({ data: { url: liveUrl } });
                const r = await readLive();
                setLiveUrl(r.url);
                setLiveSource(r.source);
                toast.success("Live intake endpoint saved");
              } catch (err) {
                toast.error((err as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            Save live endpoint
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setProbe(null);
              try {
                const r = await ping();
                setProbe(
                  r.ok
                    ? `OK ${r.status} — ${r.url}`
                    : `Failed ${r.status || ""} ${r.detail || "no response"}`,
                );
                if (r.ok) toast.success("Engine accepted the test payload");
                else toast.error("Engine rejected the test payload");
              } finally {
                setBusy(false);
              }
            }}
          >
            Send test payload
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await writeLive({ data: { url: "" } });
                const r = await readLive();
                setLiveUrl(r.url);
                setLiveSource(r.source);
                toast.message("Reverted to the environment endpoint");
              } finally {
                setBusy(false);
              }
            }}
          >
            Use environment default
          </Button>
        </div>

        {probe ? (
          <p className="mt-4 break-all rounded border border-border/70 bg-muted/40 p-3 font-mono text-[11px]">
            {probe}
          </p>
        ) : null}
      </section>

      <section className="panel p-5 md:p-6">
        <h2 className="text-sm font-semibold tracking-tight">Simulator target endpoint</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Destination used only by the payload simulator on the Setup page.
        </p>

        <div className="mt-5 space-y-1.5">
          <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
            Endpoint URL
          </span>
          <Input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="font-mono text-xs"
          />
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <Button
            size="sm"
            onClick={() => {
              setEngineEndpoint(url);
              toast.success("Simulator endpoint saved");
            }}
          >
            Save endpoint
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setEngineEndpoint(DEFAULT_ENGINE_TEST_URL);
              setUrl(DEFAULT_ENGINE_TEST_URL);
              toast.message("Reset to default endpoint");
            }}
          >
            Reset to default
          </Button>
        </div>
      </section>

      <PublishWebhookPanel />

      <CreditOrdersPanel />
    </div>
  );
}

/** Configuration + live test for the external publishing automation webhook. */
function PublishWebhookPanel() {
  const read = useServerFn(getPublishWebhook);
  const write = useServerFn(setPublishWebhook);
  const test = useServerFn(testPublishWebhook);

  const [url, setUrl] = useState("");
  const [source, setSource] = useState<"override" | "environment" | "none">("none");
  const [platform, setPlatform] = useState("facebook");
  const [accountId, setAccountId] = useState("");
  const [caption, setCaption] = useState(
    "KnL Engine test payload — publishing workflow check.",
  );
  const [mediaUrl, setMediaUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<string | null>(null);

  const refresh = () => {
    void read().then((r) => {
      setUrl(r.url);
      setSource(r.source);
    });
  };
  useEffect(refresh, [read]);

  return (
    <section className="panel p-5 md:p-6">
      <h2 className="text-sm font-semibold tracking-tight">Automation publishing webhook</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Approved social posts are dispatched here with the publishing account&apos;s own token and
        account id. Source:{" "}
        {source === "override"
          ? "operator override"
          : source === "environment"
            ? "environment default"
            : "not configured"}
        .
      </p>

      <div className="mt-5 space-y-1.5">
        <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
          Webhook URL
        </span>
        <Input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://…/webhook/knl-publish"
          className="font-mono text-xs"
        />
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div className="space-y-1.5">
          <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
            Test platform
          </span>
          <Input value={platform} onChange={(e) => setPlatform(e.target.value)} className="text-xs" />
        </div>
        <div className="space-y-1.5">
          <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
            Test account id
          </span>
          <Input
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
            placeholder="page or profile id"
            className="text-xs"
          />
        </div>
        <div className="space-y-1.5 md:col-span-2">
          <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
            Test caption
          </span>
          <Input value={caption} onChange={(e) => setCaption(e.target.value)} className="text-xs" />
        </div>
        <div className="space-y-1.5 md:col-span-2">
          <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
            Test media URL (optional)
          </span>
          <Input
            value={mediaUrl}
            onChange={(e) => setMediaUrl(e.target.value)}
            placeholder="https://…/image.jpg"
            className="font-mono text-xs"
          />
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        <Button
          size="sm"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await write({ data: { url } });
              refresh();
              toast.success("Publishing webhook saved");
            } catch (err) {
              toast.error((err as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          Save webhook
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setLog(null);
            try {
              const r = await test({
                data: {
                  caption,
                  mediaUrl,
                  targetPlatform: platform,
                  targetAccountId: accountId,
                },
              });
              setLog(
                [
                  `POST ${r.url || "(not configured)"}`,
                  r.payload,
                  "",
                  `${r.ok ? "OK" : "FAILED"} — ${r.detail}`,
                ].join("\n"),
              );
              if (r.ok) toast.success("Workflow accepted the test payload");
              else toast.error("Workflow rejected the test payload");
            } catch (err) {
              toast.error((err as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          Send test payload
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await write({ data: { url: "" } });
              refresh();
              toast.message("Reverted to the environment webhook");
            } finally {
              setBusy(false);
            }
          }}
        >
          Use environment default
        </Button>
      </div>

      {log ? (
        <pre className="mt-4 max-h-72 overflow-auto whitespace-pre-wrap break-all rounded border border-border/70 bg-muted/40 p-3 font-mono text-[11px]">
          {log}
        </pre>
      ) : null}
    </section>
  );
}

/** Manual settlement of content credit purchases. */
function CreditOrdersPanel() {
  const load = useServerFn(listCreditOrders);
  const settle = useServerFn(markCreditOrderPaid);
  const [orders, setOrders] = useState<(CreditOrder & { partner_name: string })[]>([]);
  const [refs, setRefs] = useState<Record<string, string>>({});
  const [working, setWorking] = useState<string | null>(null);

  const refresh = () => {
    void load().then((r) => setOrders(r as (CreditOrder & { partner_name: string })[]));
  };
  useEffect(refresh, [load]);

  return (
    <section className="panel p-5 md:p-6">
      <h2 className="text-sm font-semibold tracking-tight">Content credit requests</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Confirm payment to add the credits to that account's balance.
      </p>
      {orders.length === 0 ? (
        <p className="mt-4 text-[11px] text-muted-foreground">No credit requests yet.</p>
      ) : (
        <div className="mt-4 flex flex-col gap-2">
          {orders.map((o) => (
            <div
              key={o.id}
              className="flex flex-wrap items-center gap-3 border border-border px-3 py-2"
            >
              <div className="min-w-[180px]">
                <p className="text-[12px] font-medium">{o.partner_name}</p>
                <p className="tabular text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  {o.pack} · {o.credits} posts · {o.currency} {Number(o.amount).toFixed(0)} ·{" "}
                  {new Date(o.created_at).toLocaleDateString()}
                </p>
              </div>
              {o.status === "paid" ? (
                <span className="tabular ml-auto text-[10px] uppercase tracking-[0.14em] text-emerald-600">
                  Paid{o.reference ? ` · ${o.reference}` : ""}
                </span>
              ) : (
                <>
                  <Input
                    className="ml-auto max-w-[220px]"
                    placeholder="Payment reference"
                    value={refs[o.id] ?? ""}
                    onChange={(e) => setRefs({ ...refs, [o.id]: e.target.value })}
                  />
                  <Button
                    size="sm"
                    disabled={working === o.id}
                    onClick={async () => {
                      setWorking(o.id);
                      try {
                        const res = (await settle({
                          data: { id: o.id, reference: refs[o.id] ?? "" },
                        })) as { ok: boolean; error: string | null };
                        if (!res.ok) toast.error(res.error ?? "Could not settle");
                        else {
                          toast.success("Credits added");
                          refresh();
                        }
                      } finally {
                        setWorking(null);
                      }
                    }}
                  >
                    Mark paid
                  </Button>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}


