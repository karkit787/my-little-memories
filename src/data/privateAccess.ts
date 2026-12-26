import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const MEDIA_COOKIE = 'lm_media_session';
export const MEDIA_SESSION_SECONDS = 30 * 24 * 60 * 60;
const password = () => process.env.MEDIA_ACCESS_PASSWORD;

function equal(a: string, b: string) {
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}

export function validMediaPassword(value: unknown) {
  const secret = password();
  return !!secret && typeof value === 'string' && equal(value, secret);
}

function signature(payload: string, secret: string) {
  return createHmac('sha256', secret).update('little-memories-media:' + payload).digest('base64url');
}

export function createMediaSession() {
  const secret = password();
  if (!secret) throw new Error('Media access is not configured');
  const payload = Date.now() + MEDIA_SESSION_SECONDS * 1000 + '.' + randomBytes(32).toString('base64url');
  return payload + '.' + signature(payload, secret);
}

export function authorizeMedia(request: Request): Response | null {
  const secret = password();
  const cookie = request.headers.get('cookie')?.split(';').map(value => value.trim()).find(value => value.startsWith(MEDIA_COOKIE + '='))?.slice(MEDIA_COOKIE.length + 1);
  if (secret && cookie) {
    const [expiry, nonce, mac, ...rest] = cookie.split('.');
    if (!rest.length && /^\d{13}$/.test(expiry) && Number(expiry) > Date.now() && /^[A-Za-z0-9_-]{43}$/.test(nonce || '') && mac && equal(mac, signature(expiry + '.' + nonce, secret))) return null;
  }
  return Response.json({ error: 'Sign in to view private memories.' }, { status: 401, headers: { 'Cache-Control': 'private, no-store' } });
}
