import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  MAX_YOUTUBE_AUDIO_BYTES,
  youtubeAudioDurationError,
  youtubeVideoId,
} from "@/lib/youtube-audio";

export interface ImportedStudioAudio {
  name: string;
  url: string;
  duration: number;
  mimeType: string;
  size: number;
  sourceUrl: string;
  author: string;
}

type Ctx = { supabase: unknown; userId: string };
type Rpc = { rpc: (name: string, args: Record<string, unknown>) => Promise<{ data: unknown }> };

async function assertStudioAccess(context: Ctx) {
  const sb = context.supabase as Rpc;
  const { data: isAdmin } = await sb.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (isAdmin) return;
  const { data: allowed } = await sb.rpc("has_studio_access", { _user_id: context.userId });
  if (!allowed) throw new Error("You don't have access to KNL Studio.");
}

async function readLimited(stream: ReadableStream<Uint8Array>): Promise<{ bytes: ArrayBuffer; size: number }> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      size += value.byteLength;
      if (size > MAX_YOUTUBE_AUDIO_BYTES) {
        await reader.cancel("Audio file too large");
        throw new Error("This audio is larger than 25MB. Choose a shorter YouTube video.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const joined = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    joined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { bytes: joined.buffer, size };
}

/** Extract an audio-only YouTube stream and save it in the caller's private media folder. */
export const importYouTubeAudio = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    url: z.string().trim().min(10).max(500),
    rightsConfirmed: z.literal(true),
  }).parse(input))
  .handler(async ({ data, context }): Promise<{ ok: true; audio: ImportedStudioAudio } | { ok: false; error: string }> => {
    const videoId = youtubeVideoId(data.url);
    if (!videoId) return { ok: false, error: "Paste a valid YouTube video or Shorts link." };

    try {
      await assertStudioAccess(context);
      const gatewayKey = process.env["LOVABLE_API_KEY"];
      const connectionKey = process.env["UDC_SAVEAPI_API_KEY"];
      if (!gatewayKey || !connectionKey) {
        return { ok: false, error: "YouTube import needs the SaveAPI connection to be linked to this project first." };
      }

      // Read public metadata without using API credits. SaveAPI prepares the actual M4A.
      const { Innertube } = await import("youtubei.js/cf-worker");
      const youtube = await Innertube.create({ generate_session_locally: true, retrieve_player: false });
      const info = await youtube.getInfo(videoId, { client: "IOS" });
      if (info.playability_status?.status !== "OK") {
        return { ok: false, error: "YouTube could not provide this video. It may be private, restricted or unavailable." };
      }
      if (info.basic_info.is_live || info.basic_info.is_upcoming || info.basic_info.is_live_content) {
        return { ok: false, error: "Choose a finished video, not a live stream or premiere." };
      }
      const duration = Number(info.basic_info.duration ?? 0);
      const durationError = youtubeAudioDurationError(duration);
      if (durationError) return { ok: false, error: durationError };

      const sourceUrl = `https://www.youtube.com/watch?v=${videoId}`;
      const createUrl = new URL("https://connector-gateway.lovable.dev/udc_saveapi/v1/youtube/create");
      createUrl.searchParams.set("url", sourceUrl);
      createUrl.searchParams.set("quality", "m4a");
      const createResponse = await fetch(createUrl, {
        headers: {
          Authorization: `Bearer ${gatewayKey}`,
          "X-Connection-Api-Key": connectionKey,
        },
      });
      const createBody = await createResponse.text();
      if (!createResponse.ok) {
        console.error(`[studio] SaveAPI create failed [${createResponse.status}]: ${createBody.slice(0, 1000)}`);
        const error = createResponse.status === 401 || createResponse.status === 403
          ? "The SaveAPI connection was rejected. KnL needs to check its API key."
          : createResponse.status === 402 || createResponse.status === 429
            ? "The SaveAPI account needs more credits or its usage limit has been reached."
            : "SaveAPI could not prepare this video. Try another public YouTube link.";
        return { ok: false, error };
      }
      const creation = z.object({ url: z.string().url() }).passthrough().parse(JSON.parse(createBody));
      const audioResponse = await fetch(creation.url);
      if (!audioResponse.ok) {
        console.error(`[studio] SaveAPI audio download failed [${audioResponse.status}]`);
        return { ok: false, error: "The prepared song could not be downloaded. Please try the import again." };
      }
      const declaredSize = Number(audioResponse.headers.get("content-length") ?? 0);
      if (declaredSize > MAX_YOUTUBE_AUDIO_BYTES) return { ok: false, error: "This audio is larger than 25MB. Choose a shorter YouTube video." };
      if (!audioResponse.body) return { ok: false, error: "The audio service returned an empty response. Please try again." };
      const { bytes, size } = await readLimited(audioResponse.body);
      if (!size) return { ok: false, error: "The audio service returned an empty file. Try another video." };
      const responseType = (audioResponse.headers.get("content-type") ?? "").split(";")[0]?.trim() ?? "";
      const mimeType = responseType.startsWith("audio/") ? responseType : "audio/mp4";
      const path = `${context.userId}/youtube-${crypto.randomUUID()}.m4a`;

      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error: uploadError } = await supabaseAdmin.storage.from("store-media").upload(path, new Blob([bytes], { type: mimeType }), {
        contentType: mimeType,
        upsert: false,
      });
      if (uploadError) {
        console.error("[studio] YouTube audio storage failed", uploadError.message);
        return { ok: false, error: "The song was extracted but could not be saved. Please try again." };
      }

      return {
        ok: true,
        audio: {
          name: (info.basic_info.title?.trim() || "YouTube song").slice(0, 140),
          url: `/api/public/store-image/${path.split("/").map(encodeURIComponent).join("/")}`,
          duration,
          mimeType,
          size,
          sourceUrl,
          author: (info.basic_info.author?.trim() || info.basic_info.channel?.name || "YouTube").slice(0, 140),
        },
      };
    } catch (error) {
      console.error("[studio] YouTube audio import failed", error instanceof Error ? error.message : error);
      const message = error instanceof Error ? error.message : "";
      if (message.includes("25MB") || message.includes("access")) return { ok: false, error: message };
      return { ok: false, error: "The song could not be imported. Check that the video is public and try again." };
    }
  });
