import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  deleteSocialChannel,
  saveSocialChannel,
} from "@/lib/social-channels.functions";
import { getSocialOAuthStatus, startSocialOAuth } from "@/lib/social-oauth.functions";
import {
  connectLinkedInChannel,
  getLinkedInStatus,
  sendLinkedInTestPost,
  type LinkedInStatus,
} from "@/lib/linkedin.functions";
import {
  channelStatusTone,
  publicationTone,
  publishModes,
  requirementFor,
  type SocialChannel,
  type SocialPublication,
} from "@/lib/social-channels";
import { OAUTH_MESSAGE, socialOAuthProviders } from "@/lib/social-oauth";
import { platformLabel, socialPlatforms } from "@/lib/social";
import { cn } from "@/lib/utils";
import { TikTokAccount } from './tiktok-account';
import facebookLogo from '@/assets/channels/facebook.svg.asset.json';
import instagramLogo from '@/assets/channels/instagram.svg.asset.json';


interface Draft {
  id: string | null;
  platform: string;
  account_label: string;
  handle: string;
  target_ref: string;
  publish_mode: "engine" | "publisher" | "webhook";
  webhook_url: string;
  token: string;
}

const emptyDraft = (): Draft => ({
  id: null,
  platform: "instagram",
  account_label: "",
  handle: "",
  target_ref: "",
  publish_mode: "engine",
  webhook_url: "",
  token: "",
});

/** Connect the pages an account publishes to, and see the publish log. */
export function SocialChannels({
  channels,
  publications,
  onRefresh,
}: {
  channels: SocialChannel[];
  publications: SocialPublication[];
  onRefresh: () => void;
}) {
  const save = useServerFn(saveSocialChannel);
  const remove = useServerFn(deleteSocialChannel);
  const startOAuth = useServerFn(startSocialOAuth);
  const oauthStatus = useServerFn(getSocialOAuthStatus);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [available, setAvailable] = useState<Record<string, boolean>>({});
  const popupRef = useRef<Window | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [statusError, setStatusError] = useState(false);
  const [connecting, setConnecting] = useState<string | null>(null);

  const set = (patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  const req = requirementFor(draft?.platform ?? "instagram");

  /** Everything the pipeline needs before this page can actually publish. */
  const invalid = !draft
    ? null
    : !draft.account_label.trim()
      ? "Give the page a name so you can recognise it later."
      : draft.publish_mode === "webhook"
        ? /^https:\/\/\S+$/.test(draft.webhook_url.trim())
          ? null
          : "Enter the https address we should POST approved posts to."
        : !draft.target_ref.trim()
          ? `${req.targetLabel} is required.`
          : !draft.token.trim() && !draft.id
            ? `${req.tokenLabel} is required to publish from this page.`
            : null;


  useEffect(() => {
    void (oauthStatus() as Promise<{ platform: string; configured: boolean }[]>)
      .then((rows) =>
        setAvailable(Object.fromEntries(rows.map((r) => [r.platform, r.configured]))),
      )
      .catch(() => { setAvailable({}); setStatusError(true); })
      .finally(() => setLoadingStatus(false));
  }, [oauthStatus]);

  /** Open the provider consent screen in a popup and wait for the callback. */
  const connectWith = async (platform: string) => {
    if (connecting) return;
    setConnecting(platform);
    const popup = window.open("", "knl-social-oauth", "width=620,height=760");
    popupRef.current = popup;
    try {
      const res = (await startOAuth({ data: { platform } })) as {
        ok: boolean;
        url?: string;
        error?: string;
      };
      if (!res.ok || !res.url) {
        popup?.close();
        toast.error(res.error ?? "Could not start the authorization.");
        setConnecting(null);
        return;
      }
      if (popup) {
        popup.location.href = res.url;
        const timer = window.setInterval(() => {
          if (popup.closed) {
            window.clearInterval(timer);
            setConnecting((c) => (c === platform ? null : c));
            popupRef.current = null;
            onRefresh();
          }
        }, 500);
      } else window.location.href = res.url;
    } catch {
      popup?.close();
      toast.error("Could not start the authorization.");
      setConnecting(null);
    }
  };

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      let host = "";
      try { host = new URL(event.origin).hostname; } catch { return; }
      const allowed =
        event.origin === window.location.origin ||
        host === "knltechnologies.com" || host.endsWith(".knltechnologies.com") ||
        host.endsWith(".lovable.app");
      if (!allowed || event.source !== popupRef.current) return;
      const data = event.data as
        | { type?: string; ok?: boolean; platform?: string; connected?: number; error?: string }
        | undefined;
      if (!data || data.type !== OAUTH_MESSAGE) return;
      setConnecting(null);
      if (data.ok) {
        toast.success(
          `${data.connected ?? 1} ${platformLabel(data.platform ?? "")} account(s) connected`,
        );
        onRefresh();
      } else {
        toast.error(data.error ?? "Authorization failed.");
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [onRefresh]);

  const submit = async () => {
    if (!draft) return;
    setBusy(true);
    try {
      const res = (await save({ data: { ...draft, status: "connected" } })) as {
        ok: boolean;
        error: string | null;
      };
      if (!res.ok) toast.error(res.error ?? "Could not save this page");
      else {
        toast.success(draft.id ? "Page updated" : "Page connected");
        setDraft(null);
        onRefresh();
      }
    } catch {
      toast.error("Could not save this account. Please try again.");
    } finally {
      setBusy(false);
    }
  };



  return (
    <div className="mt-4 flex flex-col gap-4">
      <section className="min-w-0 border-b border-border pb-5">

        <h2 className="text-sm font-semibold tracking-tight">Social accounts</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Your business’s accounts
        </p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {socialOAuthProviders.filter((p) => p.id !== 'tiktok').map((p) => {
            const ready = available[p.id];
            const accounts = channels.filter((c) => c.platform === p.id);
            const logo = p.id === "facebook" ? facebookLogo.url : p.id === "instagram" ? instagramLogo.url : null;
            return (
              <div
                key={p.id}
                className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border border-border px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-sm font-medium">{logo && <img src={logo} alt="" className="size-5 object-contain" />}{p.label}</p>
                  <p className="mt-1 break-words text-xs text-muted-foreground">{loadingStatus ? "Checking…" : statusError ? "Connection status unavailable" : !ready ? "Setup required" : accounts.length ? accounts.map((c) => c.account_label).join(", ") : "Not connected"}</p>
                </div>
                <Button
                  size="sm"
                  variant={ready ? "default" : "outline"}
                  className="ml-auto"
                  disabled={loadingStatus || !ready || !!connecting}
                  onClick={() => void connectWith(p.id)}
                >
                  {connecting === p.id ? "Connecting…" : loadingStatus ? "Checking…" : ready ? accounts.length ? "Add account" : "Connect" : "Setup required"}
                </Button>
              </div>
            );
          })}
        </div>

      </section>

      <TikTokAccount />
      <LinkedInConnect onRefresh={onRefresh} />
      <section className="min-w-0 border-b border-border pb-5">

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold tracking-tight">Connected pages</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {channels.length} account{channels.length === 1 ? "" : "s"}
            </p>
          </div>
          <Button size="sm" onClick={() => setDraft(emptyDraft())}>
            Advanced connection
          </Button>
        </div>

        {channels.length === 0 ? (
          <p className="mt-4 text-[11px] text-muted-foreground">
            No accounts connected yet.
          </p>
        ) : (

          <div className="mt-4 flex flex-col gap-2">
            {channels.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center gap-3 border border-border px-3 py-2"
              >
                <div className="min-w-0 flex-1 basis-full sm:basis-auto">
                  <p className="text-[12px] font-medium">{c.account_label}</p>
                  <p className="tabular break-words text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                    {platformLabel(c.platform)}
                    {c.handle ? ` · ${c.handle}` : ""} ·{" "}
                    {c.publish_mode === "webhook"
                      ? "own webhook"
                      : c.publish_mode === "publisher"
                        ? "social publisher"
                        : "automation engine"} ·{" "}
                    {c.connected_via === "oauth" ? "authorized" : "manual token"}
                    {c.publish_mode !== "webhook" && !c.has_credentials
                      ? " · token missing"
                      : ""}
                  </p>

                </div>
                <span
                  className={cn(
                    "tabular border px-1.5 py-0.5 text-[10px] uppercase tracking-[0.12em]",
                    channelStatusTone[c.status] ?? channelStatusTone['disabled'],
                  )}
                >
                  {c.status.replace("_", " ")}
                </span>
                {c.last_error && (
                  <span className="max-w-[280px] truncate text-[11px] text-destructive">
                    {c.last_error}
                  </span>
                )}
                <div className="ml-auto flex items-center gap-2">
                  {c.connected_via === "oauth" && <Button size="sm" variant="outline" disabled={!!connecting || !available[c.platform]} onClick={() => void connectWith(c.platform)}>Reconnect</Button>}
                  <Button size="sm" variant="ghost"
                    className="text-[11px] text-muted-foreground underline-offset-2 hover:underline"
                    onClick={() =>
                      setDraft({
                        id: c.id,
                        platform: c.platform,
                        account_label: c.account_label,
                        handle: c.handle ?? "",
                        target_ref: c.target_ref ?? "",
                        publish_mode:
                          c.publish_mode === "webhook"
                            ? "webhook"
                            : c.publish_mode === "publisher"
                              ? "publisher"
                              : "engine",
                        webhook_url: c.webhook_url ?? "",
                        token: "",
                      })
                    }
                  >
                    Edit
                  </Button>
                  <Button size="sm" variant="ghost"
                    className="text-[11px] text-muted-foreground hover:text-destructive"
                    onClick={() => {
                      if (!window.confirm(`Disconnect ${c.account_label}?`)) return;
                      void remove({ data: { id: c.id } }).then((result) => {
                        if (!result.ok) { toast.error(result.error ?? "Could not disconnect account"); return; }
                        toast.success("Account disconnected");
                        onRefresh();
                      }).catch(() => toast.error("Could not disconnect account"));
                    }}
                  >
                    Disconnect
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {draft && (
          <div className="mt-4 border border-border p-4">
            <h3 className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
              {draft.id ? "Edit page" : "New page"}
            </h3>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <div>
                <Label className="text-[11px]">Platform</Label>
                <select
                  className="mt-1 h-9 w-full border border-border bg-background px-2 text-[12px]"
                  value={draft.platform}
                  onChange={(e) => set({ platform: e.target.value })}
                >
                  {socialPlatforms.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label className="text-[11px]">Page name</Label>
                <Input
                  className="mt-1"
                  placeholder="KnL Technologies — Instagram"
                  value={draft.account_label}
                  onChange={(e) => set({ account_label: e.target.value })}
                />
              </div>
              <div>
                <Label className="text-[11px]">Handle</Label>
                <Input
                  className="mt-1"
                  placeholder="@knltech"
                  value={draft.handle}
                  onChange={(e) => set({ handle: e.target.value })}
                />
              </div>
              <div>
                <Label className="text-[11px]">Delivery</Label>
                <select
                  className="mt-1 h-9 w-full border border-border bg-background px-2 text-[12px]"
                  value={draft.publish_mode}
                  onChange={(e) => set({ publish_mode: e.target.value as Draft["publish_mode"] })}
                >
                  {publishModes.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  {publishModes.find((m) => m.id === draft.publish_mode)?.hint}
                </p>
              </div>

              {draft.publish_mode !== "webhook" ? (
                <>
                  <div>
                    <Label className="text-[11px]">{req.targetLabel}</Label>
                    <Input
                      className="mt-1"
                      value={draft.target_ref}
                      onChange={(e) => set({ target_ref: e.target.value })}
                    />
                    <p className="mt-1 text-[10px] text-muted-foreground">{req.targetHint}</p>
                  </div>
                  <div>
                    <Label className="text-[11px]">{req.tokenLabel}</Label>
                    <Input
                      className="mt-1"
                      type="password"
                      placeholder={draft.id ? "Leave blank to keep the saved token" : ""}
                      value={draft.token}
                      onChange={(e) => set({ token: e.target.value })}
                    />
                    <p className="mt-1 text-[10px] text-muted-foreground">{req.tokenHint}</p>
                  </div>
                </>
              ) : (
                <div className="md:col-span-2">
                  <Label className="text-[11px]">Webhook address</Label>
                  <Input
                    className="mt-1"
                    placeholder="https://hooks.example.com/social"
                    value={draft.webhook_url}
                    onChange={(e) => set({ webhook_url: e.target.value })}
                  />
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    We POST the approved post as JSON to this address.
                  </p>
                </div>
              )}
            </div>
            {invalid && <p className="mt-3 text-[11px] text-destructive">{invalid}</p>}
            <div className="mt-3 flex items-center gap-2">
              <Button size="sm" disabled={busy || !!invalid} onClick={() => void submit()}>
                {busy ? "Saving…" : draft.id ? "Save page" : "Connect page"}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setDraft(null)}>
                Cancel
              </Button>
            </div>

          </div>
        )}
      </section>

      <details className="min-w-0 border-b border-border pb-5">
        <summary className="cursor-pointer text-sm font-semibold">Publishing history</summary>
        {publications.length === 0 ? (
          <p className="mt-3 text-[11px] text-muted-foreground">Nothing published yet.</p>
        ) : (
          <div className="mt-3 flex flex-col gap-1">
            {publications.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center gap-3 border-b border-border py-2 last:border-b-0"
              >
                <span className="tabular text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  {new Date(p.created_at).toLocaleString()} · {platformLabel(p.platform)}
                </span>
                <span
                  className={cn(
                    "tabular text-[10px] uppercase tracking-[0.14em]",
                    publicationTone[p.status] ?? "text-muted-foreground",
                  )}
                >
                  {p.status}
                </span>
                {p.external_url && (
                  <a
                    href={p.external_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] underline-offset-2 hover:underline"
                  >
                    View post
                  </a>
                )}
                {p.error && <span className="min-w-0 break-words text-[11px] text-destructive">{p.error}</span>}
              </div>
            ))}
          </div>
        )}
      </details>
    </div>
  );
}

/** Inline picker shown on an approved post so it can be published. */
export function PublishBar({
  channels,
  disabled,
  onPublish,
}: {
  channels: SocialChannel[];
  disabled: boolean;
  onPublish: (ids: string[]) => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  if (channels.length === 0) return null;

  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
      <span className="tabular text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
        Publish to
      </span>
      {channels.map((c) => (
        <button
          key={c.id}
          onClick={() => toggle(c.id)}
          className={cn(
            "border px-2 py-1 text-[11px]",
            selected.includes(c.id)
              ? "border-foreground text-foreground"
              : "border-border text-muted-foreground hover:text-foreground",
          )}
        >
          {c.account_label}
        </button>
      ))}
      <Button
        size="sm"
        disabled={disabled || selected.length === 0}
        onClick={() => onPublish(selected)}
      >
        Publish now
      </Button>
    </div>
  );
}

/** KnL-managed LinkedIn connection — no tokens, publishing runs server-side. */
function LinkedInConnect({ onRefresh }: { onRefresh: () => void }) {
  const status = useServerFn(getLinkedInStatus);
  const connect = useServerFn(connectLinkedInChannel);
  const test = useServerFn(sendLinkedInTestPost);
  const [state, setState] = useState<LinkedInStatus | null>(null);
  const [org, setOrg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void (status() as Promise<LinkedInStatus>).then(setState).catch(() => setState(null));
  }, [status]);

  const add = async (organization: string) => {
    setBusy(true);
    try {
      const res = (await connect({ data: { organization, label: "" } })) as {
        ok: boolean;
        error: string | null;
      };
      if (!res.ok) {
        toast.error(res.error ?? "Could not connect LinkedIn.");
        return;
      }
      toast.success(organization ? "Company page connected" : "LinkedIn profile connected");
      if (organization) setOrg("");
      onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const runTest = async (organization: string) => {
    setBusy(true);
    try {
      const res = (await test({
        data: {
          text: "KnL Engine is now publishing to LinkedIn. Test post.",
          organization,
        },
      })) as { ok: boolean; detail: string };
      if (res.ok)
        toast.success(
          organization ? "Test post published to the company page" : res.detail,
        );
      else toast.error(res.detail);
    } finally {
      setBusy(false);
    }
  };


  if (!state || !state.configured) return null;

  return (
    <section className="panel p-5">
      <h2 className="text-sm font-semibold tracking-tight">LinkedIn</h2>
      {!state.configured ? (
        <p className="mt-1 text-xs text-muted-foreground">
          LinkedIn publishing is not switched on for this workspace yet — ask KnL to enable it.
        </p>
      ) : state.error ? (
        <p className="mt-1 text-xs text-destructive">{state.error}</p>
      ) : (
        <>
          <p className="mt-1 text-xs text-muted-foreground">
            Authorized as{" "}
            <span className="font-medium text-foreground">{state.member?.name}</span> — approved
            posts publish straight to LinkedIn. No tokens are stored in this account.
          </p>
          <div className="mt-4 flex flex-wrap items-end gap-3">
            <Button size="sm" disabled={busy} onClick={() => void add("")}>
              Publish as this profile
            </Button>
            <div className="flex min-w-0 flex-wrap items-end gap-2">
              <div className="min-w-0">
                <Label className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                  Company page ID
                </Label>
                <Input
                  value={org}
                  onChange={(e) => setOrg(e.target.value)}
                  placeholder="e.g. 12345678"
                  className="mt-1 h-8 w-44 text-xs"
                />
              </div>
              <Button
                size="sm"
                variant="outline"
                disabled={busy || !org.trim()}
                onClick={() => void add(org)}
              >
                Add page
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={busy || !org.trim()}
                onClick={() => void runTest(org)}
              >
                Test page post
              </Button>
            </div>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => void runTest("")}>
              Send test post
            </Button>

          </div>
          <p className="mt-2 text-[10px] text-muted-foreground">
            Company pages need the connection to be authorized with organization posting rights;
            profile posting works today.
          </p>
        </>
      )}
    </section>
  );
}
