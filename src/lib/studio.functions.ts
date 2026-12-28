import { createServerFn } from "@tanstack/react-start";
import { productionById, productionContext } from "@/lib/studio-productions";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { FilmOutline, GeneratedStudioStory } from "@/lib/studio-ai.server";

type Ctx = { supabase: unknown; userId: string };

/** Admins or active/invited Studio testers only. Returns whether the caller is an admin. */
async function assertStudioAccess(context: Ctx): Promise<boolean> {
  const sb = context.supabase as {
    rpc: (n: string, a: Record<string, unknown>) => Promise<{ data: unknown }>;
  };
  const { data: isAdmin } = await sb.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (isAdmin) return true;
  const { data: ok } = await sb.rpc("has_studio_access", { _user_id: context.userId });
  if (!ok) throw new Error("You don't have access to KNL Studio. Ask the KnL team for an invite.");
  return false;
}

async function aiFor(context: Ctx, job: "text" | "image" | "video" = "text") {
  const isAdmin = await assertStudioAccess(context);
  const { resolveStudioAI } = await import("@/lib/studio-providers.server");
  return resolveStudioAI(context.userId, isAdmin, job);
}

/** Runs a KnL-AI job with credit charge first and refund on failure (own keys are never charged). */
async function billed<T>(ai: Awaited<ReturnType<typeof aiFor>>, job: "text" | "image" | "video", run: () => Promise<T>): Promise<T> {
  const { chargeStudio, refundStudio } = await import("@/lib/studio-providers.server");
  await chargeStudio(ai, job);
  try {
    return await run();
  } catch (e) {
    await refundStudio(ai, job).catch(() => undefined);
    throw e;
  }
}

async function log(context: Ctx, ai: { kind: string }, kind: string, status: string, detail?: string) {
  const { logUsage } = await import("@/lib/studio-providers.server");
  await logUsage(context.userId, kind, ai.kind === "lovable" ? "knl" : ((ai as { provider?: string }).provider ?? "own-key"), status, detail).catch(() => undefined);
}

const fail = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

/** Build the editable story, continuity bible, camera plan and character dialogue before media generation. */
export const generateStudioPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    idea: z.string().min(10).max(2000),
    scenes: z.number().int().min(1).max(12).optional(),
    context: z.string().max(6000).optional(),
    production: z.string().max(40).optional(),
    lyrics: z.string().max(3000).optional(),
    ownCharacter: z.boolean().optional(),
  }).parse(input))
  .handler(async ({ data, context }): Promise<{ ok: true; plan: GeneratedStudioStory } | { ok: false; error: string }> => {
    try {
      const ai = await aiFor(context);
      const { planStudioStory } = await import("@/lib/studio-ai.server");
      const plan = await billed(ai, "text", () => planStudioStory(data.idea, ai, { scenes: data.scenes, context: [productionContext(data.production, { lyrics: data.lyrics, ownCharacter: data.ownCharacter }), data.context].filter(Boolean).join("\n\n") }));
      await log(context, ai, "plan", "ok");
      return { ok: true, plan };
    } catch (error) {
      console.error("[studio] story planning failed", error);
      return { ok: false, error: fail(error, "The story plan could not be created.") };
    }
  });

/** Movie-length outline (chapters) for films up to 20 minutes. */
export const generateFilmOutline = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ idea: z.string().min(10).max(3000), minutes: z.number().int().min(1).max(20) }).parse(input))
  .handler(async ({ data, context }): Promise<{ ok: true; outline: FilmOutline } | { ok: false; error: string }> => {
    try {
      const ai = await aiFor(context);
      const { planFilmOutline } = await import("@/lib/studio-ai.server");
      const outline = await billed(ai, "text", () => planFilmOutline(data.idea, data.minutes, ai));
      await log(context, ai, "outline", "ok");
      return { ok: true, outline };
    } catch (error) {
      return { ok: false, error: fail(error, "The film outline could not be created.") };
    }
  });

/** Generate one continuity-aware still frame after the written plan is approved. */
export const generateStudioFrame = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    story: z.string().min(3).max(3000),
    characterBible: z.string().min(3).max(3000),
    visualBible: z.string().min(3).max(2000),
    scene: z.string().min(1).max(1500),
    continuity: z.string().min(1).max(1500),
    framing: z.string().min(1).max(500),
    camera: z.string().min(1).max(500),
    action: z.string().min(1).max(1000),
    speaker: z.string().max(120).optional(),
    dialogue: z.string().max(300).optional(),
    previousFrame: z.string().max(2000).optional(),
    characterImage: z.string().max(2000).optional(),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const ai = await aiFor(context, "image");
    const { createStudioFrame } = await import("@/lib/studio-ai.server");
    try {
      const url = await billed(ai, "image", () => createStudioFrame(data, ai));
      await log(context, ai, "frame", "ok");
      return { ok: true, url };
    } catch (error) {
      await log(context, ai, "frame", "failed", fail(error, ""));
      throw error;
    }
  });

/** Start a real video render for one storyboard shot. */
export const startStudioShot = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        story: z.string().min(3).max(3000),
        scene: z.string().max(1500),
        framing: z.string().max(500),
        style: z.string().max(120).default(""),
        consistent: z.boolean().default(true),
        seconds: z.number().int().min(3).max(10).default(6),
        aspect: z.enum(["16:9", "9:16"]).default("16:9"),
        speaker: z.string().max(120).default(""),
        dialogue: z.string().max(300).default(""),
        delivery: z.string().max(120).default(""),
        music: z.string().max(120).default(""),
        imageUrl: z.string().max(2000).default(""),
        characterBible: z.string().max(3000).default(""),
        continuity: z.string().max(1500).default(""),
        action: z.string().max(1000).default(""),
        camera: z.string().max(500).default(""),
        production: z.string().max(40).default("film"),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    let ai;
    try { ai = await aiFor(context, "video"); } catch (e) { return { ok: false, job_id: null, error: fail(e, "No access.") }; }
    const sings = productionById(data.production).voice === "sings";
    const sound = [
      data.dialogue
        ? `On-camera dialogue: ${data.speaker || "the visible speaking character"} ${sings ? "sings and lip-syncs exactly this lyric on the beat of the song" : "speaks exactly this line"}: "${data.dialogue}". Only this named person ${sings ? "sings" : "speaks"}. Delivery is ${sings ? "a heartfelt musical performance" : data.delivery || "natural and conversational"}. Their facial expression, breathing, jaw and mouth movements must feel human and match every spoken word with convincing lip synchronization. The voice comes from this visible person in the scene. Other characters listen and keep their mouths still. No narrator, no voice-over, no off-screen speaker, and no subtitles or captions.`
        : "No spoken dialogue and no narrator.",
      data.music
        ? sings ? `The song: ${data.music}, mixed prominently with the performer's vocal.` : `Background music: ${data.music}, mixed softly beneath${data.dialogue ? " the character's speech" : " natural ambient sound"}.`
        : "Ambient sound only, no music.",
    ].join(" ");
    const prompt = [
      `Cinematic ${data.framing.toLowerCase()} for "${data.scene}".`,
      `Story: ${data.story}.`,
      "Literal story rule: preserve the people, roles, location and situation from the approved story. Do not introduce fantasy, fairy-tale elements, unrelated plots, new professions or a different setting.",
      data.characterBible ? `Character continuity bible (must remain exact): ${data.characterBible}.` : "",
      data.continuity ? `Continuity from the preceding shot: ${data.continuity}.` : "",
      data.action ? `Action in this shot: ${data.action}.` : "",
      data.dialogue ? "Keep the speaking character's face and mouth visible for the full line; use natural pauses, eye movement and restrained gestures." : "",
      data.camera ? `Camera movement: ${data.camera}.` : "",
      data.style ? `Visual reference: ${data.style}.` : "",
      data.consistent ? "Keep characters, wardrobe, palette and lighting consistent with the rest of the film." : "",
      "Film look, 35mm, natural motion, no on-screen text, no logos.",
      sound,
    ].filter(Boolean).join(" ").slice(0, 7000);

    if (ai.kind === "own") {
      try {
        const { ownStartVideo } = await import("@/lib/studio-providers.server");
        const job = await ownStartVideo(ai, prompt, { imageUrl: data.imageUrl || undefined, aspect: data.aspect });
        await log(context, ai, "video", "started");
        return { ok: true, job_id: job, error: null };
      } catch (e) {
        await log(context, ai, "video", "failed", fail(e, ""));
        return { ok: false, job_id: null, error: fail(e, "The video could not start.") };
      }
    }
    const { startPromoVideo } = await import("@/lib/marketing.server");
    const { chargeStudio, refundStudio } = await import("@/lib/studio-providers.server");
    try { await chargeStudio(ai, "video"); } catch (e) { return { ok: false, job_id: null, error: fail(e, "Not enough credits.") }; }
    const r = await startPromoVideo(prompt, { seconds: Math.min(data.seconds, 8), aspect: data.aspect, imageUrl: data.imageUrl || null, engine: "custom_video" });
    if (!r.ok) await refundStudio(ai, "video").catch(() => undefined);
    await log(context, ai, "video", r.ok ? "started" : "failed", r.error);
    return { ok: r.ok, job_id: r.jobId ?? null, error: r.error ?? null };
  });

/** Poll a studio render; stores the finished clip and returns its link. */
export const checkStudioShot = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ job_id: z.string().min(1).max(400) }).parse(input))
  .handler(async ({ data, context }) => {
    await assertStudioAccess(context);
    const { jobProvider, getOwnKey, ownPollVideo } = await import("@/lib/studio-providers.server");
    const provider = jobProvider(data.job_id);
    if (provider) {
      try {
        const r = await ownPollVideo(await getOwnKey(context.userId, provider), data.job_id);
        return { ok: r.status !== "failed", status: r.status, url: r.url ?? null, error: r.error ?? null };
      } catch (e) {
        return { ok: false, status: "failed", url: null, error: fail(e, "Render check failed.") };
      }
    }
    const { pollPromoVideo } = await import("@/lib/marketing.server");
    const r = await pollPromoVideo(data.job_id, "studio");
    return { ok: r.ok, status: r.status, url: r.url ?? null, error: r.error ?? null };
  });
