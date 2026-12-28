import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  getMetaSettings,
  saveMetaSettings,
  type MetaSettingsView,
} from "@/lib/meta-settings.functions";

export const Route = createFileRoute("/admin/meta")({
  head: () => ({
    meta: [
      { title: "Meta API Settings — KnL Admin" },
      {
        name: "description",
        content:
          "Operator-only Meta API configuration: app credentials, long-lived token, Facebook Page and Instagram account used by KnL Engine publishing.",
      },
      { property: "og:title", content: "Meta API Settings — KnL Admin" },
      {
        property: "og:description",
        content: "Configure the Meta app credentials used for Facebook and Instagram publishing.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MetaSettingsPage,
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

function MetaSettingsPage() {
  const read = useServerFn(getMetaSettings);
  const write = useServerFn(saveMetaSettings);

  const [state, setState] = useState<MetaSettingsView | null>(null);
  const [appId, setAppId] = useState("");
  const [appSecret, setAppSecret] = useState("");
  const [token, setToken] = useState("");
  const [pageId, setPageId] = useState("");
  const [igId, setIgId] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void read()
      .then((s) => {
        setState(s);
        setAppId(s.app_id);
        setPageId(s.facebook_page_id);
        setIgId(s.instagram_user_id);
      })
      .catch((err: Error) => toast.error(err.message));
  }, [read]);

  const ready =
    Boolean(state?.has_long_lived_token) &&
    Boolean(pageId.trim() || igId.trim());

  return (
    <div className="mx-auto w-full max-w-[900px] space-y-6 p-5 md:p-8">
      <header>
        <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
          Operator only
        </p>
        <h1 className="mt-1.5 text-lg font-semibold tracking-tight">Meta API Settings</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          Credentials used by native Facebook Page and Instagram publishing. Values are stored in a
          private table that only backend code can read — they are never sent to a browser again
          after saving.
        </p>
      </header>

      <section className="panel p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold tracking-tight">App credentials</h2>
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
            label="App ID"
            hint="Meta app ID from the developer dashboard."
            value={appId}
            onChange={setAppId}
            placeholder="1234567890123456"
          />
          <Field
            label="App secret"
            hint="Kept server-side; used for token operations."
            value={appSecret}
            onChange={setAppSecret}
            secret
            stored={Boolean(state?.has_app_secret)}
            placeholder="app secret"
          />
        </div>

        <div className="mt-5">
          <Field
            label="Long-lived access token"
            hint="Page / user token with pages_manage_posts and instagram_content_publish."
            value={token}
            onChange={setToken}
            secret
            stored={Boolean(state?.has_long_lived_token)}
            placeholder="EAAG…"
          />
        </div>

        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <Field
            label="Facebook Page ID"
            hint="Target page for feed and photo posts."
            value={pageId}
            onChange={setPageId}
            placeholder="1029384756"
          />
          <Field
            label="Instagram user ID"
            hint="Instagram business account linked to that page."
            value={igId}
            onChange={setIgId}
            placeholder="17841400000000000"
          />
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button
            size="sm"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const saved = await write({
                  data: {
                    app_id: appId.trim(),
                    app_secret: appSecret.trim(),
                    long_lived_token: token.trim(),
                    facebook_page_id: pageId.trim(),
                    instagram_user_id: igId.trim(),
                  },
                });
                setState(saved);
                setAppSecret("");
                setToken("");
                toast.success("Meta API settings saved");
              } catch (err) {
                toast.error((err as Error).message || "Could not save the settings");
              } finally {
                setBusy(false);
              }
            }}
          >
            Save configurations
          </Button>
          <span className="tabular text-[11px] text-muted-foreground">
            {state?.updated_at
              ? `Last updated ${new Date(state.updated_at).toLocaleString()}`
              : "Never saved"}
          </span>
        </div>
      </section>
    </div>
  );
}
