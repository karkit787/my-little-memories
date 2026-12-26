import { connection, NextRequest, NextResponse } from 'next/server';
import { authorizeMedia, createMediaSession, MEDIA_COOKIE, MEDIA_SESSION_SECONDS, validMediaPassword } from '@/data/privateAccess';

const headers = { 'Cache-Control': 'private, no-store' };
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers });

export async function GET(request: NextRequest) {
  await connection();
  return json({ authenticated: !authorizeMedia(request) });
}

export async function POST(request: NextRequest) {
  await connection();
  // Accept only same-origin JSON requests. Fetch Metadata also covers HTTPS reverse proxies.
  const origin = request.headers.get('origin');
  const sameOrigin = request.headers.get('sec-fetch-site') === 'same-origin' || origin === request.nextUrl.origin;
  if (!sameOrigin || !request.headers.get('content-type')?.startsWith('application/json')) return json({ error: 'Invalid request.' }, 403);
  const body = await request.json().catch(() => null);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(request.nextUrl.hostname);
  const secure = !local || request.nextUrl.protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https';
  const options = { httpOnly: true, secure, sameSite: 'strict' as const, path: '/api', maxAge: MEDIA_SESSION_SECONDS };
  if (body?.logout === true) {
    const response = json({ authenticated: false });
    response.cookies.set(MEDIA_COOKIE, '', { ...options, maxAge: 0 });
    return response;
  }
  if (!process.env.MEDIA_ACCESS_PASSWORD) return json({ error: 'Private media access is not configured.' }, 503);
  if (!validMediaPassword(body?.password)) return json({ error: 'That password did not match.' }, 401);
  const response = json({ authenticated: true });
  response.cookies.set(MEDIA_COOKIE, createMediaSession(), options);
  return response;
}
