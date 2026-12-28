import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateTikTokPost } from './tiktok-rules';
test('requires explicit publishing consent', () => { assert.throws(() => validateTikTokPost('https://example.com/video.mp4', 'SELF_ONLY', false, ['SELF_ONLY']), /consent/); });
test('rejects audiences not granted by the creator', () => { assert.throws(() => validateTikTokPost('https://example.com/video.mp4', 'PUBLIC_TO_EVERYONE', true, ['SELF_ONLY']), /audience/); });
test('accepts the creator’s chosen available audience', () => { assert.doesNotThrow(() => validateTikTokPost('https://example.com/video.mp4', 'SELF_ONLY', true, ['SELF_ONLY'])); });
test('requires HTTPS video media', () => { assert.throws(() => validateTikTokPost('http://example.com/video.mp4', 'SELF_ONLY', true, ['SELF_ONLY']), /HTTPS/); });