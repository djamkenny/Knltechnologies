import { normalizeDirection, type CreativeDirection, type CreativeEngine } from "@/lib/creative";

/** Load the saved creative direction; null when this engine has it switched off. */
export async function loadCreativeDirection(engine: CreativeEngine): Promise<CreativeDirection | null> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("creative_direction" as never)
      .select("direction")
      .eq("id", true)
      .maybeSingle();
    if (error) console.error("[creative] direction read failed:", error.message);
    const d = normalizeDirection((data as { direction?: unknown } | null)?.direction);
    return d.engines[engine] ? d : null;
  } catch {
    return null;
  }
}

/** SEO keywords/location from the direction, usable even when visuals are off. */
export async function loadSeoDirection(): Promise<CreativeDirection["seo"]> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("creative_direction" as never)
      .select("direction")
      .eq("id", true)
      .maybeSingle();
    return normalizeDirection((data as { direction?: unknown } | null)?.direction).seo;
  } catch {
    return normalizeDirection(null).seo;
  }
}
