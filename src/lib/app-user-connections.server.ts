import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

function encryptionKey() {
  const raw = process.env['APP_USER_CONNECTION_KEY_SECRET'];
  if (!raw) throw new Error('Connection storage is not configured.');
  const key = Buffer.from(raw, 'base64');
  if (key.length !== 32) throw new Error('Invalid connection storage configuration.');
  return key;
}
export function encryptConnectionKey(plain: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const ct = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ct]).toString('base64');
}
export function decryptConnectionKey(stored: string) {
  const buf = Buffer.from(stored, 'base64');
  const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), buf.subarray(0, 12));
  decipher.setAuthTag(buf.subarray(12, 28));
  return Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()]).toString('utf8');
}
export async function saveConnectionKeyForUser(userId: string, connectorId: string, key: string) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { error } = await supabaseAdmin.from('app_user_connections').upsert({ user_id: userId, connector_id: connectorId, connection_key_ciphertext: encryptConnectionKey(key), updated_at: new Date().toISOString() }, { onConflict: 'user_id,connector_id' });
  if (error) throw error;
}
export async function getConnectionKeyForUser(userId: string, connectorId: string) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data, error } = await supabaseAdmin.from('app_user_connections').select('connection_key_ciphertext').eq('user_id', userId).eq('connector_id', connectorId).maybeSingle();
  if (error) throw error;
  return data ? decryptConnectionKey(data.connection_key_ciphertext) : null;
}