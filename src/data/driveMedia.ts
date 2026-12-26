import { createHash, timingSafeEqual } from 'node:crypto';
import { MemoryVideo } from './videoLibrary';

const root = () => process.env.DRIVE_VIDEO_FOLDER_ID;
export const driveEnabled = () => Boolean(root());
const API = 'https://www.googleapis.com/drive/v3/files';
type DriveFile = { id: string; name: string; mimeType: string; createdTime?: string; modifiedTime?: string; thumbnailLink?: string; videoMediaMetadata?: { durationMillis?: string }; capabilities?: { canDownload?: boolean } };
type Entry = { video: MemoryVideo; file: DriveFile };
let token: { value: string; expires: number } | undefined;
let cached: { entries: Entry[]; expires: number } | undefined;
let syncing: Promise<Entry[]> | undefined;
const thumbs = new Map<string, { bytes: ArrayBuffer; type: string; expires: number }>();

export function authorizeMedia(request: Request): Response | null {
  const password = process.env.MEDIA_ACCESS_PASSWORD;
  const supplied = request.headers.get('authorization');
  const digest = (value: string) => createHash('sha256').update(value).digest();
  const expected = 'Basic ' + Buffer.from(`memories:${password || ''}`).toString('base64');
  if (password && supplied && timingSafeEqual(digest(supplied), digest(expected))) return null;
  return new Response('Private library. Sign in as memories.', { status: 401, headers: { 'WWW-Authenticate': 'Basic realm="Little Memories", charset="UTF-8"', 'Cache-Control': 'no-store' } });
}

async function accessToken() {
  if (token && token.expires > Date.now()) return token.value;
  const clientId = process.env.DRIVE_CLIENT_ID, clientSecret = process.env.DRIVE_CLIENT_SECRET, refreshToken = process.env.DRIVE_REFRESH_TOKEN;
  if (!clientId || !clientSecret || !refreshToken) throw new Error('Drive credentials are missing');
  const response = await fetch('https://oauth2.googleapis.com/token', { method:'POST', body:new URLSearchParams({client_id:clientId,client_secret:clientSecret,refresh_token:refreshToken,grant_type:'refresh_token'}), cache:'no-store' });
  if (!response.ok) throw new Error('Drive authentication failed');
  const data = await response.json() as { access_token: string; expires_in: number };
  token = {value:data.access_token,expires:Date.now()+Math.max(0,data.expires_in-60)*1000};
  return token.value;
}
async function driveFetch(url: string, options: RequestInit = {}) {
  const headers = new Headers(options.headers);
  headers.set('Authorization', 'Bearer '+await accessToken());
  return fetch(url, {...options,headers,cache:'no-store'});
}
async function discover(): Promise<Entry[]> {
  const folder = root();
  if (!folder || !/^[\w-]+$/.test(folder)) throw new Error('Invalid video root');
  const entries: Entry[] = [];
  const pending = [{ id: folder, category: 'Everyday' }];
  const seen = new Set<string>();
  while (pending.length) {
    const current = pending.shift()!;
    if (seen.has(current.id)) continue;
    seen.add(current.id);
    let page: string | undefined;
    do {
      const params = new URLSearchParams({q:`'${current.id}' in parents and trashed = false`,fields:'nextPageToken,files(id,name,mimeType,createdTime,modifiedTime,thumbnailLink,videoMediaMetadata(durationMillis),capabilities(canDownload))',pageSize:'1000',supportsAllDrives:'true',includeItemsFromAllDrives:'true'});
      if(page)params.set('pageToken',page);
      const response = await driveFetch(API+'?'+params);
      if(!response.ok)throw new Error('Drive discovery failed');
      const data = await response.json() as {files:DriveFile[];nextPageToken?:string};
      for(const file of data.files || []) {
        if(file.mimeType==='application/vnd.google-apps.folder')pending.push({id:file.id,category:file.name});
        else if(file.mimeType.startsWith('video/') && file.capabilities?.canDownload) {
          const id=encodeURIComponent(file.id);
          entries.push({file,video:{id:file.id,title:file.name.replace(/\.[^.]+$/,''),category:current.category,date:(file.createdTime||file.modifiedTime||'').slice(0,10),duration:Number(file.videoMediaMetadata?.durationMillis||0)/1000,src:'/api/media/'+id,thumbnail:file.thumbnailLink?'/api/media/'+id+'?thumbnail=1':undefined,description:'From your private video library.'}});
        }
      }
      page=data.nextPageToken;
    }while(page);
  }
  return entries;
}
export async function driveLibrary(force=false): Promise<Entry[]> {
  if(!force && cached && cached.expires>Date.now())return cached.entries;
  if(!syncing)syncing=discover().then(entries=>{cached={entries,expires:Date.now()+300000};thumbs.clear();return entries;}).finally(()=>{syncing=undefined;});
  return syncing;
}
export async function serveDriveVideo(request: Request,id:string) {
  const denied=authorizeMedia(request);if(denied)return denied;
  const entry=(await driveLibrary()).find(item=>item.file.id===id);
  if(!entry)return new Response('Video not found',{status:404});
  if(new URL(request.url).searchParams.has('thumbnail')) {
    const link=entry.file.thumbnailLink;
    if(!link)return new Response(null,{status:404});
    const url=new URL(link);
    if(url.protocol!=='https:' || !(url.hostname==='googleusercontent.com'||url.hostname.endsWith('.googleusercontent.com')))return new Response(null,{status:404});
    let thumb=thumbs.get(id);
    if(!thumb || thumb.expires<Date.now()){
      const response=await driveFetch(url.href,{redirect:'error'});
      if(!response.ok)return new Response(null,{status:404});
      const type=response.headers.get('content-type')||'';
      if(!type.startsWith('image/'))return new Response(null,{status:404});
      const bytes=await response.arrayBuffer();
      if(bytes.byteLength>2_000_000)return new Response(null,{status:413});
      thumb={bytes,type,expires:Date.now()+300000};if(thumbs.size>=100)thumbs.clear();thumbs.set(id,thumb);
    }
    return new Response(thumb.bytes,{headers:{'Content-Type':thumb.type,'Cache-Control':'private, max-age=300','X-Content-Type-Options':'nosniff'}});
  }
  const range=request.headers.get('range');
  if(range && !/^bytes=(?:\d+-\d*|-\d+)$/.test(range))return new Response(null,{status:416});
  const upstream=await driveFetch(API+'/'+encodeURIComponent(id)+'?alt=media&supportsAllDrives=true',{headers:range?{Range:range}:{},signal:request.signal});
  if(!upstream.ok && upstream.status!==416)return new Response('Video unavailable',{status:502});
  const headers=new Headers({'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});
  for(const name of ['content-type','content-length','content-range','accept-ranges']){const value=upstream.headers.get(name);if(value)headers.set(name,value);}
  return new Response(upstream.body,{status:upstream.status,headers});
}
