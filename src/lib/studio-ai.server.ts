import { createOpenAI } from "@ai-sdk/openai";
import { streamText } from "ai";
import { z } from "zod";
import { SITE_URL } from "@/lib/site";
import { storeAsset } from "@/lib/marketing.server";
import { ownImage, ownText, type StudioAI } from "@/lib/studio-providers.server";

const GATEWAY = "https://ai.gateway.lovable.dev/v1";
const TEXT_MODEL = "openai/gpt-6-astra";
const IMAGE_MODEL = "openai/gpt-image-2.5-sunburst";

const storySchema = z.object({
  title: z.string(),
  logline: z.string(),
  characterBible: z.string(),
  visualBible: z.string(),
  scenes: z.array(z.object({
    title: z.string(),
    purpose: z.string(),
    location: z.string(),
    action: z.string(),
    continuity: z.string(),
    shots: z.array(z.object({
      framing: z.string(),
      camera: z.string(),
      action: z.string(),
      speaker: z.string(),
      dialogue: z.string(),
    })),
  })),
});

export type GeneratedStudioStory = z.infer<typeof storySchema>;

function gatewayMessage(status: number, body: string) {
  let safe = body.slice(0, 240);
  try {
    const parsed = JSON.parse(body) as { message?: string; error?: { message?: string } };
    safe = parsed.message ?? parsed.error?.message ?? safe;
  } catch { /* response was not JSON */ }
  if (status === 401) return "The AI service is not configured.";
  return safe || `Generation failed (${status}).`;
}

function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1];
  const source = fenced ?? text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  return JSON.parse(source);
}

function prose(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(prose).filter(Boolean).join("; ");
  if (value && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>)
      .map(([key, item]) => `${key.replace(/([A-Z])/g, " $1")}: ${prose(item)}`)
      .filter((item) => !item.endsWith(": "))
      .join("; ");
  }
  return value == null ? "" : String(value);
}

function normalizeStoryShape(value: unknown): unknown {
  if (!value || typeof value !== "object") return value;
  const story = value as Record<string, unknown>;
  const scenes = Array.isArray(story["scenes"]) ? story["scenes"].map((rawScene) => {
    if (!rawScene || typeof rawScene !== "object") return rawScene;
    const scene = rawScene as Record<string, unknown>;
    const shots = Array.isArray(scene["shots"]) ? scene["shots"].map((rawShot) => {
      if (!rawShot || typeof rawShot !== "object") return rawShot;
      const shot = rawShot as Record<string, unknown>;
      return {
        ...shot,
        framing: prose(shot["framing"]),
        camera: prose(shot["camera"]),
        action: prose(shot["action"]),
        speaker: prose(shot["speaker"]),
        dialogue: prose(shot["dialogue"] ?? shot["voiceover"]),
      };
    }) : scene["shots"];
    return { ...scene, title: prose(scene["title"]), purpose: prose(scene["purpose"]), location: prose(scene["location"]), action: prose(scene["action"]), continuity: prose(scene["continuity"]), shots };
  }) : story["scenes"];
  return { ...story, title: prose(story["title"]), logline: prose(story["logline"]), characterBible: prose(story["characterBible"]), visualBible: prose(story["visualBible"]), scenes };
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function completeStory(value: unknown, idea: string, sceneCount = 3): GeneratedStudioStory {
  const source = record(normalizeStoryShape(value));
  const sourceScenes = Array.isArray(source["scenes"]) ? source["scenes"] : [];
  const sceneNames = ["The Beginning", "The Turning Point", "The Resolution"];
  const framings = ["Wide establishing shot", "Medium character shot", "Close-up detail shot"];
  const characterBible = prose(source["characterBible"]) || "One named lead character with a locked face, hair, body, skin tone, wardrobe and signature prop throughout every shot.";
  const visualBible = prose(source["visualBible"]) || "Cinematic 35mm realism with one consistent color palette, lighting direction and production design.";
  const scenes = Array.from({ length: Math.max(sceneCount, Math.min(sourceScenes.length, 12)) }, (_, sceneIndex) => {
    const rawScene = record(sourceScenes[sceneIndex]);
    const rawShots = Array.isArray(rawScene["shots"]) ? rawScene["shots"] : [];
    const previous = sceneIndex === 0
      ? "Establish the lead character, wardrobe, signature prop, lighting and starting position."
      : `Continue directly from Scene ${sceneIndex}, preserving the lead character's face, hair, body, wardrobe, prop, lighting and final physical position.`;
    return {
      title: prose(rawScene["title"]) || sceneNames[sceneIndex] || `Scene ${sceneIndex + 1}`,
      purpose: prose(rawScene["purpose"]) || `Advance the story through ${sceneNames[sceneIndex]?.toLowerCase() ?? "the next event"}.`,
      location: prose(rawScene["location"]) || "The same established story location",
      action: prose(rawScene["action"]) || `${idea}. The action progresses naturally from the preceding moment.`,
      continuity: prose(rawScene["continuity"]) || previous,
      shots: Array.from({ length: 3 }, (_, shotIndex) => {
        const rawShot = record(rawShots[shotIndex]);
        const framing = prose(rawShot["framing"]) || framings[shotIndex] || "Medium shot";
        return {
          framing,
          camera: prose(rawShot["camera"]) || `${framing}; hold a distinct angle and preserve screen direction from the previous shot.`,
          action: prose(rawShot["action"]) || `Show the next clear beat of Scene ${sceneIndex + 1} while preserving character and prop continuity.`,
          speaker: prose(rawShot["speaker"]) || "The visible speaking character",
          dialogue: prose(rawShot["dialogue"] ?? rawShot["voiceover"]) || `Write a short, natural line that directly fits this moment: ${idea}`,
        };
      }),
    };
  });
  return storySchema.parse({
    title: prose(source["title"]) || "Untitled Studio Story",
    logline: prose(source["logline"]) || idea,
    characterBible,
    visualBible,
    scenes,
  });
}

const SYSTEM = "You are a grounded film director, natural-dialogue writer and continuity supervisor. Treat every person, relationship, place, profession and situation in the user's idea as a fixed fact. Never replace them with a different genre, metaphor, fantasy, fairy tale, mystery or unrelated plot. Return only valid JSON with no markdown.";

/** Run one text prompt on the caller's AI route and return raw text. */
export async function runStudioText(ai: StudioAI, prompt: string): Promise<string> {
  if (ai.kind === "own") return ownText(ai, SYSTEM, prompt);
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new Error("The AI service is not configured.");
  const provider = createOpenAI({
    baseURL: GATEWAY,
    apiKey,
    headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
  });
  const result = streamText({
    model: provider.responses(TEXT_MODEL),
    system: SYSTEM,
    prompt,
    providerOptions: {
      openai: {
        forceReasoning: true,
        reasoningEffort: "medium",
        reasoningSummary: "auto",
        store: false,
        include: ["reasoning.encrypted_content"],
      },
    },
  });
  return await result.text;
}

const storyRules = (sceneCount: number) => `STORY FIDELITY IS MANDATORY: stay in the setting and situation the user described. Do not invent an unrelated conflict, quest, magical element, conspiracy, furry or fairy-tale character, product, profession or location. Expand only with ordinary actions and dialogue that would naturally happen there. For example, if the brief describes a nurse checking a child in a hospital, keep the nurse, child and hospital in every scene; show a routine compassionate check-up, the nurse asking how the child feels, the child answering naturally, and the nurse reassuring or guiding the child.\n\nReturn one JSON object with title, logline, characterBible, visualBible, and exactly ${sceneCount} scenes. The characterBible must identify every recurring person and lock their role, age range, appearance, wardrobe and natural speaking personality. Each scene must contain title, purpose, location, action, continuity, and exactly 3 shots. Each shot must contain framing, camera, action, speaker, and dialogue. The speaker must name the person visibly speaking in that shot. Every scene must continue the final physical position, wardrobe, props, lighting and action of the scene before it. Keep all recurring people, faces, hair, bodies, wardrobe, roles and distinguishing details consistent throughout. Use three genuinely different camera views per scene. Dialogue must be a short, believable line that the named visible speaker would say in that exact situation, and must logically answer or lead into adjacent dialogue. No narrator or voice-over. Use contractions and varied phrasing where natural. Avoid slogans, exposition, announcer language, melodrama and generic motivational lines. Keep the speaker's face and mouth visible so the video can lip-sync the exact line.`;

export async function planStudioStory(idea: string, ai: StudioAI, opts: { scenes?: number | undefined; context?: string | undefined } = {}): Promise<GeneratedStudioStory> {
  const sceneCount = opts.scenes ?? 3;
  const text = await runStudioText(ai, `Create a literal, coherent film production plan from this exact brief: ${idea}\n\n${opts.context ? `${opts.context}\n\n` : ""}${storyRules(sceneCount)}`);
  try {
    return completeStory(extractJson(text), idea, sceneCount);
  } catch (error) {
    console.error("[studio] story plan parse failed", error);
    return completeStory({}, idea, sceneCount);
  }
}

const outlineSchema = z.object({
  title: z.string(),
  logline: z.string(),
  characterBible: z.string(),
  visualBible: z.string(),
  chapters: z.array(z.object({ title: z.string(), summary: z.string(), continuity: z.string() })),
});
export type FilmOutline = z.infer<typeof outlineSchema>;

/** Movie-length outline: one chapter per ~2 minutes of film. */
export async function planFilmOutline(idea: string, minutes: number, ai: StudioAI): Promise<FilmOutline> {
  const chapters = Math.max(1, Math.round(minutes / 2));
  const text = await runStudioText(ai, `Create a literal film outline for a ${minutes}-minute film from this exact brief: ${idea}\n\nKeep every person, role, place and situation from the brief. No fantasy, fairy-tale or unrelated plot. Return one JSON object with title, logline, characterBible (lock every recurring person's role, age range, appearance, wardrobe and speaking personality), visualBible (palette, lighting, lens, production design), and exactly ${chapters} chapters. Each chapter has title, summary (what happens, 2-4 sentences, ordinary believable events) and continuity (where each person physically is, what they wear and hold, and the lighting at the END of the chapter, so the next chapter continues from it). Chapters must follow one continuous story with a clear beginning, development and resolution.`);
  try {
    const raw = record(extractJson(text));
    const list = Array.isArray(raw["chapters"]) ? raw["chapters"] : [];
    return outlineSchema.parse({
      title: prose(raw["title"]) || "Untitled film",
      logline: prose(raw["logline"]) || idea,
      characterBible: prose(raw["characterBible"]) || "Lock each character's face, hair, body, wardrobe and props across the film.",
      visualBible: prose(raw["visualBible"]) || "Cinematic 35mm realism with one consistent palette and lighting.",
      chapters: Array.from({ length: chapters }, (_, i) => {
        const c = record(list[i]);
        return { title: prose(c["title"]) || `Chapter ${i + 1}`, summary: prose(c["summary"]) || idea, continuity: prose(c["continuity"]) || "Continue directly from the previous moment." };
      }),
    });
  } catch (error) {
    console.error("[studio] outline parse failed", error);
    throw new Error("The film outline could not be read. Try again.");
  }
}

async function fetchReference(url: string): Promise<File | null> {
  const absolute = url.startsWith("http") || url.startsWith("data:") ? url : `${SITE_URL}${url}`;
  const response = await fetch(absolute);
  if (!response.ok) return null;
  const type = response.headers.get("content-type")?.split(";")[0] ?? "image/png";
  return new File([await response.arrayBuffer()], "continuity-reference.png", { type });
}

export async function createStudioFrame(input: {
  story: string;
  characterBible: string;
  visualBible: string;
  scene: string;
  continuity: string;
  framing: string;
  camera: string;
  action: string;
  speaker?: string | undefined;
  dialogue?: string | undefined;
  previousFrame?: string | undefined;
  characterImage?: string | undefined;
}, ai: StudioAI): Promise<string> {
  const prompt = [
    "Create one cinematic 16:9 storyboard keyframe, with no text, captions, logos or borders.",
    `Whole story: ${input.story}`,
    `LOCKED CHARACTER BIBLE: ${input.characterBible}`,
    `LOCKED VISUAL BIBLE: ${input.visualBible}`,
    `Current scene: ${input.scene}`,
    `Continuity entering this shot: ${input.continuity}`,
    `Camera framing: ${input.framing}. Camera direction: ${input.camera}.`,
    `Visible action at this exact frame: ${input.action}`,
    input.dialogue
      ? `${input.speaker || "The named speaker"} is visibly speaking this exact line in the shot: "${input.dialogue}". Stage that person's face and mouth clearly enough for natural dialogue animation. Other people listen naturally and do not move their mouths as if speaking.`
      : "The lead character is not speaking in this frame.",
    input.previousFrame
      ? "Use the supplied previous frame as the identity and continuity reference. Preserve the same character face, hair, body, skin tone, wardrobe, props, palette and lighting; change only the camera view and story action described above."
      : "Establish the lead character exactly from the locked character bible so all later frames can preserve this identity.",
    !input.previousFrame && input.characterImage
      ? "The supplied photo is the user's own lead character. Keep that exact person's face, skin tone, hair and body; place them into this shot."
      : "",
  ].filter(Boolean).join("\n");
  const reference = input.previousFrame ?? input.characterImage;

  if (ai.kind === "own") return ownImage(ai, prompt, reference);
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new Error("The AI service is not configured.");
  let response: Response;
  if (reference) {
    const file = await fetchReference(reference);
    if (!file) throw new Error("The reference picture could not be read.");
    const form = new FormData();
    form.append("model", IMAGE_MODEL);
    form.append("prompt", prompt);
    form.append("image", file);
    form.append("output_format", "png");
    response = await fetch(`${GATEWAY}/images/edits`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
    });
  } else {
    response = await fetch(`${GATEWAY}/images/generations`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: IMAGE_MODEL, prompt, output_format: "png" }),
    });
  }
  const body = await response.text();
  if (!response.ok) throw new Error(gatewayMessage(response.status, body));
  const json = JSON.parse(body) as { data?: { b64_json?: string }[] };
  const encoded = json.data?.[0]?.b64_json;
  if (!encoded) throw new Error("The frame generator returned no image.");
  const bytes = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
  const url = await storeAsset(bytes.buffer as ArrayBuffer, `studio/${crypto.randomUUID()}.png`, "image/png");
  if (!url) throw new Error("The generated frame could not be saved.");
  return url;
}
