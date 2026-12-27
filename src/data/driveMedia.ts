import { durableDrive, libraryFiles, liveFile } from './driveSync';
import type { MemoryVideo } from './videoLibrary';

const API = 'https://www.googleapis.com/drive/v3/files';
const FOLDER = 'application/vnd.google-apps.folder';
export const driveEnabled = () => Boolean(process.env.DRIVE_VIDEO_FOLDER_ID || process.env.DRIVE_IMAGE_FOLDER_ID || process.env.DRIVE_CLIENT_ID || process.env.DRIVE_CLIENT_SECRET || process.env.DRIVE_REFRESH_TOKEN);
export const privateHeaders = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
export type DriveFile = { id: string; name: string; description?: string; mimeType: string; createdTime?: string; modifiedTime?: string; thumbnailLink?: string; imageMediaMetadata?: { time?: string }; videoMediaMetadata?: { durationMillis?: string }; capabilities?: { canDownload?: boolean }; trashed?: boolean; parents?: string[] };
type Entry = { video: MemoryVideo; file: DriveFile };
let token: { value: string; expires: number } | undefined;
let refreshing: Promise<string> | undefined;
let cached: { entries: Entry[]; expires: number } | undefined;
let syncing: Promise<Entry[]> | undefined;

async function accessToken() {
  if (token && token.expires > Date.now()) return token.value;
  if (!refreshing) refreshing = (async () => {
    const clientId = process.env.DRIVE_CLIENT_ID, clientSecret = process.env.DRIVE_CLIENT_SECRET, refreshToken = process.env.DRIVE_REFRESH_TOKEN;
    if (!clientId || !clientSecret || !refreshToken) throw new Error('Google Drive OAuth credentials are missing.');
    const response = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, refresh_token: refreshToken, grant_type: 'refresh_token' }), cache: 'no-store' });
    if (!response.ok) throw new Error('Google Drive authentication failed. Check the OAuth client and refresh token.');
    const data = await response.json() as { access_token: string; expires_in: number };
    token = { value: data.access_token, expires: Date.now() + Math.max(0, data.expires_in - 60) * 1000 };
    return token.value;
  })().finally(() => { refreshing = undefined; });
  return refreshing;
}

export async function driveFetch(url: string, options: RequestInit = {}) {
  const headers = new Headers(options.headers);
  const value = await accessToken();
  headers.set('Authorization', 'Bearer ' + value);
  let response = await fetch(url, { ...options, headers, cache: 'no-store', redirect: 'error' });
  if (response.status === 401) {
    if (token?.value === value) token = undefined;
    headers.set('Authorization', 'Bearer ' + await accessToken());
    response = await fetch(url, { ...options, headers, cache: 'no-store', redirect: 'error' });
  }
  return response;
}

export async function validateDriveFolder(id: string | undefined, label: string) {
  if (!id || !/^[\w-]+$/.test(id)) throw new Error('Missing or invalid Google Drive ' + label + ' folder ID.');
  const response = await driveFetch(API + '/' + encodeURIComponent(id) + '?fields=id,mimeType,trashed&supportsAllDrives=true');
  if (!response.ok) throw new Error('Google Drive ' + label + ' folder is inaccessible (HTTP ' + response.status + ').');
  const folder = await response.json() as DriveFile;
  if (folder.mimeType !== FOLDER || folder.trashed) throw new Error('Google Drive ' + label + ' folder is unavailable.');
  return id;
}

export async function listDriveChildren(id: string) {
  if (!/^[\w-]+$/.test(id)) throw new Error('Invalid Google Drive folder ID.');
  const files: DriveFile[] = [];
  let page: string | undefined;
  do {
    const params = new URLSearchParams({ q: "'" + id + "' in parents and trashed = false", fields: 'nextPageToken,files(id,name,description,mimeType,parents,createdTime,modifiedTime,thumbnailLink,imageMediaMetadata(time),videoMediaMetadata(durationMillis),capabilities(canDownload))', pageSize: '1000', supportsAllDrives: 'true', includeItemsFromAllDrives: 'true' });
    if (page) params.set('pageToken', page);
    const response = await driveFetch(API + '?' + params);
    if (!response.ok) throw new Error('Google Drive listing failed (HTTP ' + response.status + ').');
    const data = await response.json() as { files: DriveFile[]; nextPageToken?: string };
    files.push(...(data.files || []));
    page = data.nextPageToken;
  } while (page);
  return files;
}

async function discover(force = false): Promise<Entry[]> {
  const stored = durableDrive() ? await libraryFiles(force) : null;
  const folder = stored ? process.env.DRIVE_VIDEO_FOLDER_ID! : await validateDriveFolder(process.env.DRIVE_VIDEO_FOLDER_ID, 'Videos');
  const entries: Entry[] = [];
  const pending = [{ id: folder, category: 'Everyday' }];
  const seen = new Set<string>();
  while (pending.length) {
    const current = pending.shift()!;
    if (seen.has(current.id)) continue;
    seen.add(current.id);
    for (const file of (stored ? stored.filter(file => file.parents?.includes(current.id)) : await listDriveChildren(current.id))) {
      if (file.mimeType === FOLDER) pending.push({ id: file.id, category: file.name });
      else if (file.mimeType.startsWith('video/') && file.capabilities?.canDownload !== false) {
        const src = '/api/media/' + encodeURIComponent(file.id);
        entries.push({ file, video: { id: file.id, title: file.name, category: current.category, date: (file.createdTime || file.modifiedTime || '').slice(0, 10), duration: Number(file.videoMediaMetadata?.durationMillis || 0) / 1000, src, thumbnail: file.thumbnailLink ? src + '?thumbnail=1&v=' + encodeURIComponent(file.modifiedTime || '') : undefined, description: '' } });
      }
    }
  }
  return entries;
}

export async function driveLibrary(force = false): Promise<Entry[]> {
  if (durableDrive()) return discover(force);
  if (!force && cached && cached.expires > Date.now()) return cached.entries;
  if (!syncing) syncing = discover().then(entries => { cached = { entries, expires: Date.now() + 300000 }; return entries; }).finally(() => { syncing = undefined; });
  return syncing;
}

export async function serveDriveFile(request: Request, file: DriveFile) {
  const thumbnail = new URL(request.url).searchParams.has('thumbnail');
  let url = API + '/' + encodeURIComponent(file.id) + '?alt=media&supportsAllDrives=true';
  if (thumbnail && file.thumbnailLink) {
    const link = new URL(file.thumbnailLink);
    if (link.protocol !== 'https:' || !(link.hostname === 'googleusercontent.com' || link.hostname.endsWith('.googleusercontent.com'))) return new Response(null, { status: 404, headers: privateHeaders });
    url = link.href;
  }
  const range = request.headers.get('range');
  if (range && !/^bytes=(?:\d+-\d*|-\d+)$/.test(range)) return new Response(null, { status: 416, headers: privateHeaders });
  const upstream = await driveFetch(url, { headers: range && !thumbnail ? { Range: range } : {}, signal: request.signal });
  if (!upstream.ok && upstream.status !== 416) return new Response('Media unavailable', { status: 502, headers: privateHeaders });
  const type = upstream.headers.get('content-type') || file.mimeType;
  if (!(type.startsWith('image/') || type.startsWith('video/') || type === 'application/octet-stream') || (thumbnail && !type.startsWith('image/')) || type.includes('svg')) return new Response(null, { status: 415, headers: privateHeaders });
  const headers = new Headers({ ...privateHeaders, 'Content-Type': type });
  for (const name of ['content-length', 'content-range', 'accept-ranges']) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(upstream.body, { status: upstream.status, headers });
}

export async function serveDriveVideo(request: Request, id: string) {
  const file = await liveFile(id, process.env.DRIVE_VIDEO_FOLDER_ID!);
  if (!file || !file.mimeType.startsWith('video/')) return new Response(null, {status:404,headers:privateHeaders});
  return serveDriveFile(request, file);
}

export function driveError(error: unknown) {
  const message = error instanceof Error && error.message.startsWith('Google Drive ') ? error.message : 'Google Drive request failed. Check connectivity and configuration.';
  return Response.json({ error: message }, { status: 503, headers: privateHeaders });
}
