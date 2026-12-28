import { describe, expect, it } from "vitest";
import { MAX_YOUTUBE_AUDIO_SECONDS, youtubeAudioDurationError, youtubeVideoId } from "./youtube-audio";

describe("YouTube audio links", () => {
  it.each([
    "https://www.youtube.com/watch?v=aqz-KE-bpKQ",
    "https://youtu.be/aqz-KE-bpKQ?t=20",
    "https://www.youtube.com/shorts/aqz-KE-bpKQ",
    "https://music.youtube.com/watch?v=aqz-KE-bpKQ",
    "https://www.youtube.com/embed/aqz-KE-bpKQ",
  ])("reads the video ID from %s", (url) => {
    expect(youtubeVideoId(url)).toBe("aqz-KE-bpKQ");
  });

  it("rejects unrelated sites and malformed links", () => {
    expect(youtubeVideoId("https://example.com/watch?v=aqz-KE-bpKQ")).toBeNull();
    expect(youtubeVideoId("https://youtube.com.evil.example/watch?v=aqz-KE-bpKQ")).toBeNull();
    expect(youtubeVideoId("not a link")).toBeNull();
  });

  it("accepts song-length audio and rejects anything over fifteen minutes", () => {
    expect(youtubeAudioDurationError(240)).toBeNull();
    expect(youtubeAudioDurationError(MAX_YOUTUBE_AUDIO_SECONDS + 1)).toContain("15 minutes");
  });
});
