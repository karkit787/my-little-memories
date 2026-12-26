import { Album, MOCK_ALBUMS } from '@/data/mockAlbums';
import { PixelIcon } from './PixelArt';

export type OpenAlbum = (album: Album, rect: DOMRect) => void;
export function AlbumsApp({ onAlbum }: { onAlbum: OpenAlbum }) {
  return <div className="tos-page"><h1>Photo Albums</h1><p>Open a familiar memory from the bedroom shelves.</p><div className="tos-album-grid">
    {MOCK_ALBUMS.map(album => <button key={album.id} onClick={e => onAlbum(album, e.currentTarget.getBoundingClientRect())}>
      <PixelIcon name="albums" size={56}/><strong>{album.title}</strong><small>{album.dateRange}</small>
    </button>)}
  </div></div>;
}
