import type { Album } from '@/data/mockAlbums';
import { useMediaAccess } from '../MediaAccessProvider';
import { PixelIcon } from './PixelArt';

export type OpenAlbum = (album: Album, rect: DOMRect) => void;
export function AlbumsApp({ onAlbum }: { onAlbum: OpenAlbum }) {
  const { albums, checking, libraryError, refresh } = useMediaAccess();
  return <div className="tos-page"><h1>Photo Albums</h1><p>Open a familiar memory from the bedroom shelves.</p><button disabled={checking} onClick={() => void refresh()}>Refresh library</button>{checking && <p>Checking library…</p>}{libraryError && <p role="alert">{libraryError}</p>}{!checking && !libraryError && !albums.length && <p>No album folders yet.</p>}<div className="tos-album-grid">
    {albums.map(album => <button key={album.id} onClick={e => onAlbum(album, e.currentTarget.getBoundingClientRect())}>
      <PixelIcon name="albums" size={56}/><strong>{album.title}</strong><small>{album.dateRange}</small><small>{album.recursivePhotoCount ?? album.photos.length} photographs{album.children?.length ? ` · ${album.children.length} chapters` : ""}</small>
    </button>)}
  </div></div>;
}
