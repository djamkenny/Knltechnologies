export const TIKTOK_SCOPES = ['user.info.basic', 'video.publish'];
export interface TikTokCreator {
  nickname: string; username: string; avatar: string;
  privacyOptions: string[]; commentDisabled: boolean; duetDisabled: boolean; stitchDisabled: boolean; maxDuration: number;
}
export function validateTikTokPost(videoUrl: string, privacy: string, consent: boolean, options: string[]) {
  if (!consent) throw new Error('Confirm consent to send this video to TikTok.');
  const url = new URL(videoUrl);
  if (url.protocol !== 'https:') throw new Error('TikTok needs an HTTPS video URL.');
  if (!privacy || !options.includes(privacy)) throw new Error('Choose an available TikTok audience.');
}