/** YouTube link validation shared by the Studio importer and its server endpoint. */

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

/** Accept normal, Shorts, embed, mobile, Music and shortened YouTube links. */
export function youtubeVideoId(input: string): string | null {
  try {
    const url = new URL(input.trim());
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    let id: string | null = null;
    if (host === "youtu.be") id = url.pathname.split("/").filter(Boolean)[0] ?? null;
    if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com") {
      if (url.pathname === "/watch") id = url.searchParams.get("v");
      else {
        const parts = url.pathname.split("/").filter(Boolean);
        if (parts[0] === "shorts" || parts[0] === "embed" || parts[0] === "live") id = parts[1] ?? null;
      }
    }
    return id && VIDEO_ID.test(id) ? id : null;
  } catch {
    return null;
  }
}

export const MAX_YOUTUBE_AUDIO_SECONDS = 15 * 60;
export const MAX_YOUTUBE_AUDIO_BYTES = 25 * 1024 * 1024;

export function youtubeAudioDurationError(seconds: number): string | null {
  if (!Number.isFinite(seconds) || seconds <= 0) return "This video does not have a usable audio length.";
  if (seconds > MAX_YOUTUBE_AUDIO_SECONDS) return "Choose a YouTube video no longer than 15 minutes.";
  return null;
}
