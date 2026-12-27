import { durableDrive, libraryFiles, liveFile } from './driveSync';
import type { Album } from './mockAlbums';
import { SHELF_ALBUMS } from './shelfAlbums';
import { listDriveChildren, validateDriveFolder, serveDriveFile, privateHeaders, type DriveFile } from './driveMedia';

export type DriveAlbum = { album: Album; files: DriveFile[] };
const folderType = 'application/vnd.google-apps.folder';
let cache: { entries: DriveAlbum[]; expires: number } | undefined;
let pending: Promise<DriveAlbum[]> | undefined;

export async function discoverAlbums(force = false): Promise<DriveAlbum[]> {
  const stored = durableDrive() ? await libraryFiles(force) : null;
  const root = stored ? process.env.DRIVE_IMAGE_FOLDER_ID! : await validateDriveFolder(process.env.DRIVE_IMAGE_FOLDER_ID, 'Images');
  const byParent = new Map<string, DriveFile[]>();
  for (const file of stored || []) {
    for (const parent of file.parents || []) {
      const siblings = byParent.get(parent) || [];
      siblings.push(file);
      byParent.set(parent, siblings);
    }
  }
  const childrenOf = async (id: string) => (stored ? byParent.get(id) || [] : await listDriveChildren(id))
    .filter(file => !file.trashed).sort((a, b) => a.id.localeCompare(b.id));
  const seen = new Set([root]);

  async function build(folder: DriveFile, parentId: string | null): Promise<DriveAlbum> {
    seen.add(folder.id);
    const contents = await childrenOf(folder.id);
    const files = contents.filter(file => file.mimeType.startsWith('image/') && file.mimeType !== 'image/svg+xml' && file.capabilities?.canDownload !== false);
    files.sort((a, b) => photoDate(a).localeCompare(photoDate(b)) || a.id.localeCompare(b.id));
    let hash = 0;
    for (const char of folder.id) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
    const style = SHELF_ALBUMS[hash % SHELF_ALBUMS.length];
    const photos = files.map(file => {
      const src = '/api/albums/' + encodeURIComponent(folder.id) + '/' + encodeURIComponent(file.id);
      return { id: file.id, src, previewSrc: file.thumbnailLink ? src + '?thumbnail=1&v=' + encodeURIComponent(file.modifiedTime || '') : undefined, caption: file.description?.trim() ? file.description : '', date: photoDate(file), rotation: 0 };
    });
    const children: Album[] = [];
    for (const child of contents) {
      if (child.mimeType === folderType && !seen.has(child.id)) children.push((await build(child, folder.id)).album);
    }
    const dates = [...photos.map(photo => photo.date), ...children.flatMap(child => child.dateRange.split(' – '))].filter(Boolean).sort();
    const dateRange = dates.length ? [...new Set([dates[0], dates[dates.length - 1]])].join(' – ') : '';
    const coverPhoto = photos.find(photo => photo.previewSrc) || children.find(child => child.coverPhoto?.previewSrc)?.coverPhoto || photos[0] || children.find(child => child.coverPhoto)?.coverPhoto;
    return { files, album: {
      ...style, id: folder.id, parentId, title: folder.name, description: folder.description || '', dateRange, photos, children, coverPhoto,
      directPhotoCount: photos.length,
      recursivePhotoCount: photos.length + children.reduce((count, child) => count + (child.recursivePhotoCount || 0), 0),
      createdTime: folder.createdTime, modifiedTime: folder.modifiedTime,
    } };
  }

  const entries: DriveAlbum[] = [];
  for (const folder of await childrenOf(root)) {
    if (folder.mimeType === folderType && !seen.has(folder.id)) entries.push(await build(folder, null));
  }
  return entries;
}

function photoDate(file: DriveFile) {
  return (file.imageMediaMetadata?.time || file.createdTime || '').slice(0, 10).replace(/:/g, '-');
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
  if (!live || !live.mimeType.startsWith('image/') || live.mimeType === 'image/svg+xml') return new Response(null, {status:404, headers:privateHeaders});
  return serveDriveFile(request, live);
}
