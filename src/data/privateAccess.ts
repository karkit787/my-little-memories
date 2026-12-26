import { createHash, timingSafeEqual } from 'node:crypto';

export function authorizeMedia(request: Request): Response | null {
  const password = process.env.MEDIA_ACCESS_PASSWORD;
  const supplied = request.headers.get('authorization');
  const digest = (value: string) => createHash('sha256').update(value).digest();
  const expected = 'Basic ' + Buffer.from(`memories:${password || ''}`).toString('base64');
  if (password && supplied && timingSafeEqual(digest(supplied), digest(expected))) return null;
  return new Response('Private room. Sign in as memories.', {
    status: 401,
    headers: { 'WWW-Authenticate': 'Basic realm="Little Memories", charset="UTF-8"', 'Cache-Control': 'no-store' },
  });
}
