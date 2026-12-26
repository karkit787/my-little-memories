import { connection } from 'next/server';
import { authorizeMedia } from '@/data/privateAccess';
import { MOCK_ALBUMS } from '@/data/mockAlbums';
import { driveAlbums } from '@/data/driveAlbums';
import { driveEnabled, driveError, privateHeaders } from '@/data/driveMedia';

export async function GET(request: Request) {
  await connection();
  const denied = authorizeMedia(request);
  if (denied) return denied;
  try {
    if (driveEnabled()) {
      const entries = await driveAlbums(new URL(request.url).searchParams.has('refresh'));
      return Response.json(entries.map(entry => entry.album), { headers: privateHeaders });
    }
    const albums = MOCK_ALBUMS.map(album => ({
      ...album, title: album.title + ' (Demo)',
      photos: album.photos.map(photo => ({ ...photo, src: '/api/albums/' + encodeURIComponent(album.id) + '/' + encodeURIComponent(photo.id) })),
    }));
    return Response.json(albums, { headers: privateHeaders });
  } catch (error) { return driveError(error); }
}
