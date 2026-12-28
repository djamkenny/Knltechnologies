import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { connectIntegration } from "@/lib/engine.functions";

import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { type SourceField } from "@/lib/oasis-config";
import { registerConnection } from "@/lib/oasis-connections";


export function FieldRow({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string | undefined;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-medium tracking-tight">{label}</span>
      {hint && <span className="block text-[11px] text-muted-foreground">{hint}</span>}
      {children}
    </label>
  );
}

export function CopyField({ value, label }: { value: string; label: string }) {
  return (
    <FieldRow label={label}>
      <div className="flex gap-2">
        <Input readOnly value={value} className="tabular h-8 text-xs" />
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 shrink-0 text-xs"
          onClick={() => {
            void navigator.clipboard.writeText(value);
            toast.success(`${label} copied`);
          }}
        >
          Copy
        </Button>
      </div>
    </FieldRow>
  );
}

export function SourceCard({
  name,
  provider,
  detail,
  enabled,
  onToggle,
  fields,
  values,
  onValue,
}: {
  name: string;
  provider: string;
  detail: string;
  enabled: boolean;
  onToggle: (v: boolean) => void;
  fields: SourceField[];
  values: Record<string, string>;
  onValue: (key: string, value: string) => void;
}) {
  const connect = useServerFn(connectIntegration);
  const [state, setState] = useState<"idle" | "connecting" | "connected">("idle");
  const complete = fields.every((f) => (values[f.key] ?? "").trim().length > 0);

  return (
    <div
      className={cn(
        "panel p-4 transition-colors",
        enabled ? "border-tier1/40 bg-tier1-soft/30" : "opacity-80",
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "mt-1.5 size-1.5 shrink-0 rounded-full",
            enabled ? "bg-tier1" : "bg-muted-foreground/40",
          )}
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium tracking-tight">{name}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{detail}</p>
        </div>
        {state === "connected" ? (
          <span className="text-[11px] text-tier1">✓ Connected</span>
        ) : (
          <Switch checked={enabled} onCheckedChange={onToggle} aria-label={`Enable ${name}`} />
        )}
      </div>

      {enabled && (
        <div className="mt-4 space-y-3 border-t border-border pt-4">
          {fields.map((f) => (
            <FieldRow key={f.key} label={f.label} hint={f.hint}>
              <Input
                value={values[f.key] ?? ""}
                onChange={(e) => {
                  onValue(f.key, e.target.value);
                  setState("idle");
                }}
                placeholder={f.placeholder}
                type={f.secret ? "password" : "text"}
                className="tabular h-8 text-xs"
              />
            </FieldRow>
          ))}
          <div className="flex items-center justify-between gap-3 pt-1">
            <p className="text-[11px] text-muted-foreground">
              Credentials go straight to the automation engine to open the connection.
            </p>
            <Button
              type="button"
              size="sm"
              className="h-8 shrink-0 text-xs"
              disabled={!complete || state === "connecting"}
              onClick={() => {
                setState("connecting");
                const config: Record<string, string> = {};
                const credentials: Record<string, string> = {};
                for (const f of fields) {
                  const v = (values[f.key] ?? "").trim();
                  if (f.secret) credentials[f.key] = v;
                  else config[f.key] = v;
                }
                void connect({
                  data: { kind: "source", provider, label: name, config, credentials },
                })
                  .then((res) => {
                    setState("connected");
                    registerConnection("source", provider, name);
                    if (res.status === "online") {
                      toast.success(`${name} connected`, {
                        description: "Credentials handed to the automation engine.",
                      });
                    } else {
                      toast.warning(`${name} saved`, {
                        description: res.configured
                          ? "The automation engine rejected the handoff — check the credentials."
                          : "Waiting on the automation engine endpoint to be configured.",
                      });
                    }
                  })
                  .catch((err: Error) => {
                    setState("idle");
                    toast.error(`Could not connect ${name}`, { description: err.message });
                  });
              }}
            >

              {state === "connecting"
                ? "Connecting…"
                : state === "connected"
                  ? "Reconnect"
                  : "Connect"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}


export function SelectField({
  label,
  value,
  options,
  onChange,
  hint,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
  hint?: string | undefined;
}) {
  return (
    <FieldRow label={label} hint={hint}>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-8 w-full text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o} value={o} className="text-xs">
              {o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FieldRow>
  );
}

export function TierHead({
  tier,
  title,
  range,
}: {
  tier: 1 | 2 | 3;
  title: string;
  range: string;
}) {
  const dot = tier === 1 ? "bg-tier1" : tier === 2 ? "bg-tier2" : "bg-tier3";
  return (
    <div className="flex items-center gap-2.5">
      <span className={cn("size-1.5 rounded-full", dot)} />
      <p className="text-sm font-semibold tracking-tight">{title}</p>
      <span className="tabular ml-auto text-[11px] text-muted-foreground">{range}</span>
    </div>
  );
}
