import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type ConnectionKind = "source" | "destination" | "messaging";

export interface Connection {
  kind: ConnectionKind;
  id: string;
  label: string;
  status: string;
  at: number;
}

const EVT = "oasis-connections-change";

/** Nudge every live connection reader after a Connect action. */
export function registerConnection(_kind: ConnectionKind, _id: string, _label: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(EVT));
}

const isKind = (k: string): k is ConnectionKind =>
  k === "source" || k === "destination" || k === "messaging";

/** Real connected systems, read from the `integrations` table. */
export function useConnections(): Connection[] {
  const [list, setList] = useState<Connection[]>([]);

  const sync = useCallback(async () => {
    const { data } = await supabase
      .from("integrations")
      .select("id, kind, provider, label, status, updated_at")
      .order("updated_at", { ascending: false });
    if (!data) return;
    setList(
      data
        .filter((r) => isKind(r.kind))
        .map((r) => ({
          kind: r.kind as ConnectionKind,
          id: r.provider,
          label: r.label,
          status: r.status,
          at: new Date(r.updated_at).getTime(),
        })),
    );
  }, []);

  useEffect(() => {
    void sync();
    const onEvt = () => void sync();
    window.addEventListener(EVT, onEvt);

    const channel = supabase
      .channel("oasis-integrations")
      .on("postgres_changes", { event: "*", schema: "public", table: "integrations" }, onEvt)
      .subscribe();

    return () => {
      window.removeEventListener(EVT, onEvt);
      void supabase.removeChannel(channel);
    };
  }, [sync]);

  return list;
}
