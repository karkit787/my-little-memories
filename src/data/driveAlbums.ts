import { durableDrive, libraryFiles, liveFile } from './driveSync';
import type { Album } from './mockAlbums';
import { SHELF_ALBUMS } from './shelfAlbums';
import { listDriveChildren, validateDriveFolder, serveDriveFile, type DriveFile } from './driveMedia';

export type DriveAlbum = { album: Album; files: DriveFile[] };
let cache: { entries: DriveAlbum[]; expires: number } | undefined;
let pending: Promise<DriveAlbum[]> | undefined;

export async function discoverAlbums(force = false): Promise<DriveAlbum[]> {
  const stored = durableDrive() ? await libraryFiles(force) : null;
  const root = stored ? process.env.DRIVE_IMAGE_FOLDER_ID! : await validateDriveFolder(process.env.DRIVE_IMAGE_FOLDER_ID, 'Images');
  const folders = (stored ? stored.filter(file => file.parents?.includes(root)) : await listDriveChildren(root)).filter(file => file.mimeType === 'application/vnd.google-apps.folder');
  const entries: DriveAlbum[] = [];
  for (const folder of folders) {
    const files = (stored ? stored.filter(file => file.parents?.includes(folder.id)) : await listDriveChildren(folder.id)).filter(file => file.mimeType.startsWith('image/') && file.mimeType !== 'image/svg+xml' && file.capabilities?.canDownload !== false);
    files.sort((a, b) => photoDate(a).localeCompare(photoDate(b)) || a.id.localeCompare(b.id));
    let hash = 0;
    for (const char of folder.id) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
    const style = SHELF_ALBUMS[hash % SHELF_ALBUMS.length];
    const photos = files.map(file => {
      const src = '/api/albums/' + encodeURIComponent(folder.id) + '/' + encodeURIComponent(file.id);
      return { id: file.id, src, previewSrc: file.thumbnailLink ? src + '?thumbnail=1&v=' + encodeURIComponent(file.modifiedTime || '') : src, caption: file.name, date: photoDate(file), rotation: 0 };
    });
    const dates = photos.map(photo => photo.date).filter(Boolean);
    const dateRange = dates.length ? [...new Set([dates[0], dates[dates.length - 1]])].join(' \u2013 ') : '';
    entries.push({ album: { ...style, id: folder.id, title: folder.name, description: '', dateRange, photos }, files });
  }
  return entries.sort((a, b) => a.album.id.localeCompare(b.album.id));
}

function photoDate(file: DriveFile) {
  return (file.imageMediaMetadata?.time || file.createdTime || file.modifiedTime || '').slice(0, 10).replace(/:/g, '-');
}

export async function driveAlbums(force = false) {
  if (durableDrive()) return discoverAlbums(force);
  if (!force && cache && cache.expires > Date.now()) return cache.entries;
  if (!pending) pending = discoverAlbums().then(entries => {
    cache = { entries, expires: Date.now() + 300000 };
    return entries;
  }).finally(() => { pending = undefined; });
  return pending;
}

export async function serveDrivePhoto(request: Request, albumId: string, photoId: string) {
  const live = await liveFile(photoId, process.env.DRIVE_IMAGE_FOLDER_ID!, albumId);
  if (!live || !live.mimeType.startsWith('image/') || live.mimeType === 'image/svg+xml') return new Response(null, {status:404});
  return serveDriveFile(request, live);
}
