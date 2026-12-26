import type { Album } from './mockAlbums';
import { SHELF_ALBUMS } from './shelfAlbums';
import { listDriveChildren, validateDriveFolder, serveDriveFile, type DriveFile } from './driveMedia';

export type DriveAlbum = { album: Album; files: DriveFile[] };
let cache: { entries: DriveAlbum[]; expires: number } | undefined;
let pending: Promise<DriveAlbum[]> | undefined;

export async function discoverAlbums(): Promise<DriveAlbum[]> {
  const root = await validateDriveFolder(process.env.DRIVE_IMAGE_FOLDER_ID, 'Images');
  const folders = (await listDriveChildren(root)).filter(file => file.mimeType === 'application/vnd.google-apps.folder');
  const entries: DriveAlbum[] = [];
  for (const folder of folders) {
    const files = (await listDriveChildren(folder.id)).filter(file => file.mimeType.startsWith('image/') && file.mimeType !== 'image/svg+xml' && file.capabilities?.canDownload !== false);
    files.sort((a, b) => photoDate(a).localeCompare(photoDate(b)) || a.id.localeCompare(b.id));
    let hash = 0;
    for (const char of folder.id) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
    const style = SHELF_ALBUMS[hash % SHELF_ALBUMS.length];
    const photos = files.map(file => {
      const src = '/api/albums/' + encodeURIComponent(folder.id) + '/' + encodeURIComponent(file.id);
      return { id: file.id, src, previewSrc: file.thumbnailLink ? src + '?thumbnail=1' : src, caption: file.name, date: photoDate(file), rotation: 0 };
    });
    const dates = photos.map(photo => photo.date).filter(Boolean);
    const dateRange = dates.length ? [...new Set([dates[0], dates[dates.length - 1]])].join(' – ') : '';
    entries.push({ album: { ...style, id: folder.id, title: folder.name, description: '', dateRange, photos }, files });
  }
  return entries.sort((a, b) => a.album.id.localeCompare(b.album.id));
}

function photoDate(file: DriveFile) {
  return (file.imageMediaMetadata?.time || file.createdTime || file.modifiedTime || '').slice(0, 10).replace(/:/g, '-');
}

export async function driveAlbums(force = false) {
  if (!force && cache && cache.expires > Date.now()) return cache.entries;
  if (!pending) pending = discoverAlbums().then(entries => {
    cache = { entries, expires: Date.now() + 300000 };
    return entries;
  }).finally(() => { pending = undefined; });
  return pending;
}

export async function serveDrivePhoto(request: Request, albumId: string, photoId: string) {
  const file = (await driveAlbums()).find(entry => entry.album.id === albumId)?.files.find(item => item.id === photoId);
  if (!file) return new Response(null, { status: 404, headers: { 'Cache-Control': 'private, no-store' } });
  return serveDriveFile(request, file);
}

