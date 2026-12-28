import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TikTokAccount } from '@/components/oasis/tiktok-account';
import {
  getPlatformSettings,
  savePlatformSettings,
  type PlatformSettingsView,
} from "@/lib/platform-settings.functions";

export const Route = createFileRoute("/admin/channels")({
  head: () => ({
    meta: [
      { title: "Channel API Settings — KnL Admin" },
      {
        name: "description",
        content:
          "Operator-only credentials for LinkedIn, X and TikTok publishing from the KnL Engine content studio.",
      },
      { property: "og:title", content: "Channel API Settings — KnL Admin" },
      {
        property: "og:description",
        content: "Configure LinkedIn, X and TikTok publishing credentials.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ChannelSettingsPage,
});

interface FieldProps {
  label: string;
  hint: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  secret?: boolean;
  stored?: boolean;
}

function Field({ label, hint, value, onChange, placeholder, secret, stored }: FieldProps) {
  const [reveal, setReveal] = useState(false);
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
          {label}
        </span>
        {secret ? (
          <button
            type="button"
            onClick={() => setReveal((r) => !r)}
            className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:text-foreground"
          >
            {reveal ? "Hide" : "Show"}
          </button>
        ) : null}
      </div>
      <Input
        type={secret && !reveal ? "password" : "text"}
        value={value}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => onChange(e.target.value)}
        placeholder={secret && stored ? "•••••••• stored — leave blank to keep" : placeholder}
        className="font-mono text-xs"
      />
      <p className="text-[11px] text-muted-foreground">{hint}</p>
    </div>
  );
}

interface Spec {
  platform: "linkedin" | "x" | "tiktok";
  name: string;
  blurb: string;
  targetLabel: string;
  targetHint: string;
  targetPlaceholder: string;
  tokenHint: string;
}

const SPECS: Spec[] = [
  {
    platform: "linkedin",
    name: "LinkedIn",
    blurb: "Posts go to the organisation or member feed through the UGC API.",
    targetLabel: "Author URN",
    targetHint: "urn:li:organization:123456 or urn:li:person:abcd1234",
    targetPlaceholder: "urn:li:organization:123456",
    tokenHint: "Access token with w_member_social or w_organization_social.",
  },
  {
    platform: "x",
    name: "X",
    blurb: "Posts are created with the v2 /2/tweets endpoint.",
    targetLabel: "Account handle",
    targetHint: "Used for labelling and permalinks.",
    targetPlaceholder: "knltech",
    tokenHint: "OAuth 2.0 user access token with tweet.write.",
  },
  {
    platform: "tiktok",
    name: "TikTok",
    blurb: "Videos are pulled from a public URL and published, then polled until ready.",
    targetLabel: "Open ID / account",
    targetHint: "TikTok open_id of the publishing account.",
    targetPlaceholder: "open_id…",
    tokenHint: "Access token with video.publish scope.",
  },
];

interface Draft {
  clientId: string;
  clientSecret: string;
  accessToken: string;
  refreshToken: string;
  targetRef: string;
}

function emptyDraft(): Draft {
  return { clientId: "", clientSecret: "", accessToken: "", refreshToken: "", targetRef: "" };
}

function ChannelSettingsPage() {
  const read = useServerFn(getPlatformSettings);
  const write = useServerFn(savePlatformSettings);

  const [state, setState] = useState<Record<string, PlatformSettingsView>>({});
  const [drafts, setDrafts] = useState<Record<string, Draft>>({
    linkedin: emptyDraft(),
    x: emptyDraft(),
    tiktok: emptyDraft(),
  });
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    void read()
      .then((rows) => {
        const map: Record<string, PlatformSettingsView> = {};
        const next: Record<string, Draft> = {};
        for (const row of rows) {
          map[row.platform] = row;
          next[row.platform] = {
            ...emptyDraft(),
            clientId: row.client_id,
            targetRef: row.target_ref,
          };
        }
        setState(map);
        setDrafts((d) => ({ ...d, ...next }));
      })
      .catch((err: Error) => toast.error(err.message));
  }, [read]);

  const update = (platform: string, patch: Partial<Draft>) =>
    setDrafts((d) => ({ ...d, [platform]: { ...(d[platform] ?? emptyDraft()), ...patch } }));

  return (
    <div className="mx-auto w-full max-w-[900px] space-y-6 p-5 md:p-8">
      <header>
        <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
          Operator only
        </p>
        <h1 className="mt-1.5 text-lg font-semibold tracking-tight">Channel API Settings</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          Credentials used by native LinkedIn, X and TikTok publishing. Facebook and Instagram are
          configured separately under Meta API. Values are stored in a private table that only
          backend code can read — they are never sent back to a browser after saving.
        </p>
      </header>

      <section className="space-y-4 border-y border-border py-5" aria-labelledby="tiktok-user-setup">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="tiktok-user-setup" className="text-sm font-semibold">TikTok — individual user accounts</h2>
          <span className="border border-tier1/40 bg-tier1-soft px-2 py-1 text-[10px] uppercase text-tier1">Client linked</span>
        </div>
        <p className="text-xs text-muted-foreground">
          The connected KnL TikTok account is separate from your clients’ accounts. Each client must
          sign in to TikTok and approve access to their own account. Your account is never shared.
        </p>
        <ol className="list-decimal space-y-2 pl-5 text-xs text-foreground">
          <li>In Lovable workspace settings, open App User Connectors → TikTok and configure a client using your TikTok developer app.</li>
          <li>Enable offline access so each user’s connection can be saved and renewed securely.</li>
          <li>Add the authorized redirect URI below to your TikTok developer app.</li>
          <li>Enable TikTok’s Content Posting API and request approval for basic profile access and video publishing.</li>
          <li>Link that client to this project through the TikTok connection card in Lovable.</li>
        </ol>
        <div className="space-y-2">
          <p className="text-[10px] uppercase text-muted-foreground">Authorized redirect URI</p>
          <code className="block break-all border border-border bg-muted px-3 py-2 text-xs">
            https://connector-gateway.lovable.dev/api/v1/app-users/oauth2/callback
          </code>
          <Button variant="outline" size="sm" onClick={async () => {
            try {
              await navigator.clipboard.writeText("https://connector-gateway.lovable.dev/api/v1/app-users/oauth2/callback");
              toast.success("TikTok redirect URI copied");
            } catch { toast.error("Could not copy — select the redirect URI above."); }
          }}>Copy redirect URI</Button>
          <Button variant="link" size="sm" asChild>
            <a href="https://developers.tiktok.com/apps/" target="_blank" rel="noopener noreferrer">Open TikTok developer apps</a>
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Clients connect from Social Media → TikTok. TikTok approval controls available audiences;
          video URL domains must be verified in your TikTok developer app.
        </p>
      </section>

      <TikTokAccount />

      {SPECS.filter((spec) => spec.platform !== "tiktok").map((spec) => {
        const saved = state[spec.platform];
        const draft = drafts[spec.platform] ?? emptyDraft();
        const ready = Boolean(saved?.has_access_token) && Boolean(draft.targetRef.trim());
        return (
          <section key={spec.platform} className="panel p-5 md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold tracking-tight">{spec.name}</h2>
                <p className="mt-1 text-[11px] text-muted-foreground">{spec.blurb}</p>
              </div>
              <span
                className={
                  "border px-2 py-1 text-[10px] uppercase tracking-[0.14em] " +
                  (ready
                    ? "border-tier1/40 bg-tier1-soft text-tier1"
                    : "border-border text-muted-foreground")
                }
              >
                {ready ? "Configured" : "Incomplete"}
              </span>
            </div>

            <div className="mt-5 grid gap-5 md:grid-cols-2">
              <Field
                label="Client / app ID"
                hint="Developer app identifier for this platform."
                value={draft.clientId}
                onChange={(v) => update(spec.platform, { clientId: v })}
                placeholder="client id"
              />
              <Field
                label="Client secret"
                hint="Kept server-side; used for token refresh."
                value={draft.clientSecret}
                onChange={(v) => update(spec.platform, { clientSecret: v })}
                secret
                stored={Boolean(saved?.has_client_secret)}
                placeholder="client secret"
              />
            </div>

            <div className="mt-5 grid gap-5 md:grid-cols-2">
              <Field
                label="Access token"
                hint={spec.tokenHint}
                value={draft.accessToken}
                onChange={(v) => update(spec.platform, { accessToken: v })}
                secret
                stored={Boolean(saved?.has_access_token)}
                placeholder="access token"
              />
              <Field
                label="Refresh token"
                hint="Optional — stored for future token renewal."
                value={draft.refreshToken}
                onChange={(v) => update(spec.platform, { refreshToken: v })}
                secret
                stored={Boolean(saved?.has_refresh_token)}
                placeholder="refresh token"
              />
            </div>

            <div className="mt-5">
              <Field
                label={spec.targetLabel}
                hint={spec.targetHint}
                value={draft.targetRef}
                onChange={(v) => update(spec.platform, { targetRef: v })}
                placeholder={spec.targetPlaceholder}
              />
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button
                size="sm"
                disabled={busy === spec.platform}
                onClick={async () => {
                  setBusy(spec.platform);
                  try {
                    const result = await write({
                      data: {
                        platform: spec.platform,
                        client_id: draft.clientId.trim(),
                        client_secret: draft.clientSecret.trim(),
                        access_token: draft.accessToken.trim(),
                        refresh_token: draft.refreshToken.trim(),
                        target_ref: draft.targetRef.trim(),
                      },
                    });
                    setState((s) => ({ ...s, [spec.platform]: result }));
                    update(spec.platform, { clientSecret: "", accessToken: "", refreshToken: "" });
                    toast.success(`${spec.name} settings saved`);
                  } catch (err) {
                    toast.error((err as Error).message || "Could not save the settings");
                  } finally {
                    setBusy(null);
                  }
                }}
              >
                Save configurations
              </Button>
              <span className="tabular text-[11px] text-muted-foreground">
                {saved?.updated_at
                  ? `Last updated ${new Date(saved.updated_at).toLocaleString()}`
                  : "Never saved"}
              </span>
            </div>
          </section>
        );
      })}
    </div>
  );
}
