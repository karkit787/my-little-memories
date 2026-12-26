import { connection } from 'next/server';
import { authorizeMedia } from '@/data/privateAccess';
import { driveEnabled, driveError } from '@/data/driveMedia';
import { serveDrivePhoto } from '@/data/driveAlbums';
import { MOCK_ALBUMS } from '@/data/mockAlbums';

export async function GET(request: Request, { params }: { params: Promise<{ albumId: string; photoId: string }> }) {
  await connection();
  const denied = authorizeMedia(request);
  if (denied) return denied;
  const { albumId, photoId } = await params;
  if (driveEnabled()) {
    try { return await serveDrivePhoto(request, albumId, photoId); }
    catch (error) { return driveError(error); }
  }
  const photo = MOCK_ALBUMS.find(album => album.id === albumId)?.photos.find(item => item.id === photoId);
  const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
  if (!photo) return new Response(null, { status: 404, headers });
  try {
    const url = new URL(photo.src);
    if (url.protocol !== 'https:' || url.hostname !== 'images.unsplash.com') return new Response(null, { status: 404, headers });
    const upstream = await fetch(url, { cache: 'no-store', redirect: 'error', signal: request.signal });
    const type = upstream.headers.get('content-type') || '';
    if (!upstream.ok || !type.startsWith('image/')) return new Response(null, { status: 502, headers });
    return new Response(upstream.body, { headers: { ...headers, 'Content-Type': type } });
  } catch {
    return new Response(null, { status: 502, headers });
  }
}
