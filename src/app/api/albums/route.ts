import { connection } from 'next/server';
import { authorizeMedia } from '@/data/privateAccess';
import { MOCK_ALBUMS } from '@/data/mockAlbums';

export async function GET(request: Request) {
  await connection();
  const denied = authorizeMedia(request);
  if (denied) return denied;
  const albums = MOCK_ALBUMS.map(album => ({
    ...album,
    photos: album.photos.map(photo => ({
      ...photo,
      src: '/api/albums/' + encodeURIComponent(album.id) + '/' + encodeURIComponent(photo.id),
    })),
  }));
  return Response.json(albums, { headers: { 'Cache-Control': 'private, no-store' } });
}
