import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  listWebhookDeliveries,
  sendWebhookTest,
  retryDelivery,
  drainWebhookQueue,
  type WebhookTestResult,
  type DeliveryView,
} from "@/lib/webhook-tests.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/webhooks")({
  head: () => ({
    meta: [
      { title: "Webhook Tester — KnL Admin" },
      {
        name: "description",
        content:
          "Send sample publish payloads to the KnL social webhook and inspect the full request, response and retry log.",
      },
      { property: "og:title", content: "Webhook Tester — KnL Admin" },
      {
        property: "og:description",
        content: "Troubleshoot social publishing deliveries and automatic retries.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WebhooksPage,
});

const STATUS_TONE: Record<string, string> = {
  succeeded: "border-tier1/50 bg-tier1-soft text-tier1",
  queued: "border-tier2/50 bg-tier2-soft text-tier2",
  processing: "border-tier2/50 bg-tier2-soft text-tier2",
  failed: "border-destructive/50 text-destructive",
  dead: "border-destructive/50 text-destructive",
};

function WebhooksPage() {
  const qc = useQueryClient();
  const [message, setMessage] = useState(
    "Test post from KnL Admin — verifying the publishing webhook.",
  );
  const [link, setLink] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [platforms, setPlatforms] = useState<("facebook" | "instagram")[]>(["facebook"]);
  const [dryRun, setDryRun] = useState(true);
  const [result, setResult] = useState<WebhookTestResult | null>(null);
  const [openLog, setOpenLog] = useState<string | null>(null);

  const deliveries = useQuery({
    queryKey: ["webhook-deliveries"],
    queryFn: async () => (await listWebhookDeliveries()) as DeliveryView[],
  });

  const send = useMutation({
    mutationFn: () =>
      sendWebhookTest({
        data: { message, link, image_url: imageUrl, platforms, dry_run: dryRun },
      }),
    onSuccess: (res) => {
      setResult(res);
      qc.invalidateQueries({ queryKey: ["webhook-deliveries"] });
      if (res.response.ok) toast.success(`Publisher responded ${res.response.status}`);
      else toast.error(`Publisher responded ${res.response.status || "no status"}`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const retry = useMutation({
    mutationFn: (id: string) => retryDelivery({ data: { id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["webhook-deliveries"] });
      toast.success("Retry attempted");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const drain = useMutation({
    mutationFn: () => drainWebhookQueue(),
    onSuccess: (s) => {
      qc.invalidateQueries({ queryKey: ["webhook-deliveries"] });
      toast.success(
        `Processed ${s.processed} • ${s.succeeded} sent • ${s.requeued} requeued • ${s.failed} failed`,
      );
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const togglePlatform = (p: "facebook" | "instagram") =>
    setPlatforms((cur) =>
      cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p],
    );

  return (
    <div className="mx-auto w-full max-w-[1400px] space-y-6 px-4 py-6 md:px-6">
      <header className="space-y-1">
        <h1 className="text-lg font-semibold tracking-tight">Webhook tester</h1>
        <p className="text-xs text-muted-foreground">
          Send a sample payload to the live publishing endpoint and read the full request and
          response. Transient failures are queued and retried automatically with backoff.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <section className="space-y-4 border border-border bg-card p-4">
          <h2 className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
            Sample payload
          </h2>

          <div className="space-y-1.5">
            <Label htmlFor="wh-message">Message</Label>
            <Textarea
              id="wh-message"
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="wh-link">Link (optional)</Label>
            <Input id="wh-link" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://…" />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="wh-image">Image URL (required for Instagram)</Label>
            <Input
              id="wh-image"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://…/photo.jpg"
            />
          </div>

          <div className="space-y-1.5">
            <span className="text-sm font-medium">Platforms</span>
            <div className="flex gap-2">
              {(["facebook", "instagram"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => togglePlatform(p)}
                  className={cn(
                    "border px-3 py-1.5 text-[11px] uppercase tracking-[0.14em]",
                    platforms.includes(p)
                      ? "border-primary/50 bg-tier1-soft text-foreground"
                      : "border-border text-muted-foreground",
                  )}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={dryRun}
              onChange={(e) => setDryRun(e.target.checked)}
            />
            Dry run (validate only — do not publish)
          </label>

          <div className="flex gap-2">
            <Button onClick={() => send.mutate()} disabled={send.isPending}>
              {send.isPending ? "Sending…" : "Send test POST"}
            </Button>
            <Button variant="outline" onClick={() => drain.mutate()} disabled={drain.isPending}>
              {drain.isPending ? "Working…" : "Run retry queue"}
            </Button>
          </div>
        </section>

        <section className="space-y-3 border border-border bg-card p-4">
          <h2 className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
            Request / response log
          </h2>
          {!result ? (
            <p className="text-xs text-muted-foreground">No test sent yet.</p>
          ) : (
            <div className="space-y-3 text-xs">
              <div>
                <p className="tabular text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                  Request
                </p>
                <pre className="mt-1 max-h-56 overflow-auto border border-border bg-muted/40 p-2 tabular">
{`${result.request.method} ${result.request.url}
${Object.entries(result.request.headers).map(([k, v]) => `${k}: ${v}`).join("\n")}

${result.request.body}`}
                </pre>
              </div>
              <div>
                <p className="tabular text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                  Response · {result.response.status || "—"} · {result.response.ms} ms
                </p>
                <pre className="mt-1 max-h-72 overflow-auto border border-border bg-muted/40 p-2 tabular">
{`${Object.entries(result.response.headers).map(([k, v]) => `${k}: ${v}`).join("\n")}

${result.response.body}`}
                </pre>
              </div>
            </div>
          )}
        </section>
      </div>

      <section className="space-y-3 border border-border bg-card p-4">
        <h2 className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
          Deliveries
        </h2>
        {deliveries.isLoading ? (
          <p className="text-xs text-muted-foreground">Loading…</p>
        ) : !deliveries.data?.length ? (
          <p className="text-xs text-muted-foreground">No deliveries recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {deliveries.data.map((d) => (
              <div key={d.id} className="border border-border p-3 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className={cn(
                      "border px-2 py-0.5 text-[10px] uppercase tracking-[0.14em]",
                      STATUS_TONE[d.status] ?? "border-border text-muted-foreground",
                    )}
                  >
                    {d.status}
                  </span>
                  <span className="tabular text-muted-foreground">
                    {new Date(d.created_at).toLocaleString()}
                  </span>
                  <span className="tabular text-muted-foreground">
                    attempt {d.attempts}/{d.max_attempts}
                  </span>
                  <span className="text-muted-foreground">{d.platforms.join(", ")}</span>
                  <span className="text-muted-foreground">{d.source}</span>
                  {d.status === "queued" ? (
                    <span className="tabular text-tier2">
                      next {new Date(d.next_attempt_at).toLocaleTimeString()}
                    </span>
                  ) : null}
                  <div className="ml-auto flex gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setOpenLog(openLog === d.id ? null : d.id)}
                    >
                      {openLog === d.id ? "Hide log" : "View log"}
                    </Button>
                    {d.status !== "succeeded" ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => retry.mutate(d.id)}
                        disabled={retry.isPending}
                      >
                        Retry now
                      </Button>
                    ) : null}
                  </div>
                </div>

                {d.last_error ? (
                  <p className="mt-2 text-destructive">{d.last_error}</p>
                ) : null}

                {openLog === d.id ? (
                  <pre className="mt-2 max-h-72 overflow-auto border border-border bg-muted/40 p-2 tabular">
{`payload:
${d.payload}

results:
${JSON.stringify(d.results, null, 2)}

log:
${(d.log ?? [])
  .map((l: DeliveryView["log"][number]) => `[${l.at}] #${l.attempt} ${l.stage}${l.transient ? " (transient)" : ""} — ${l.detail}`)
  .join("\n")}`}
                  </pre>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
