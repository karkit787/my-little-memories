import { NextResponse, type NextRequest } from 'next/server';
import { authorizeMedia } from '@/data/privateAccess';

export function proxy(request: NextRequest) {
  const denied = authorizeMedia(request);
  if (denied) return denied;
  const response = NextResponse.next();
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

export const config = {
  matcher: ['/room/:path*', '/api/media/:path*', '/api/spotify/:path*'],
};
