import { randomUUID, createHash, timingSafeEqual } from 'node:crypto';
import { driveFetch, listDriveChildren, validateDriveFolder, type DriveFile } from './driveMedia';

const folderType = 'application/vnd.google-apps.folder';
const api = 'https://www.googleapis.com/drive/v3/';
const fields = 'id,name,description,mimeType,parents,trashed,createdTime,modifiedTime,thumbnailLink,imageMediaMetadata(time),videoMediaMetadata(durationMillis),capabilities(canDownload)';
type Channel = { id: string; token: string; resourceId: string; expiration: number };
const metadataSchema = 2;
type Snapshot = { schema?: number; files: Record<string, DriveFile>; cursor: string; version: string; lastSync: number; lastFull: number };
type Status = { schema?: number; version: string; lastSync: number; lastFull: number; processed: string; channels: Channel[]; error?: string; retryAt?: number; failures?: number; watchRetryAt?: number };
const roots = () => [process.env.DRIVE_IMAGE_FOLDER_ID, process.env.DRIVE_VIDEO_FOLDER_ID].filter((id): id is string => Boolean(id));
const key = () => 'little-memories:drive:v1:{' + createHash('sha256').update(roots().join(':')).digest('hex') + '}';
const storage = () => Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
export const durableDrive = storage;
async function redis<T>(command: (string | number)[]): Promise<T> {
  const url = new URL(process.env.UPSTASH_REDIS_REST_URL!);
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw Error('Google Drive storage configuration invalid.');
  const response = await fetch(url.origin, {method:'POST', headers:{Authorization:'Bearer '+process.env.UPSTASH_REDIS_REST_TOKEN,'Content-Type':'application/json'},body:JSON.stringify(command),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
  const data = await response.json();
  if (!response.ok || data.error || !Object.hasOwn(data,'result')) throw Error('Google Drive metadata storage unavailable.');
  return data.result;
}
async function read<T>(suffix: string): Promise<T | null> {
  const value = await redis<string|null>(['EVAL',"return redis.call('GET',KEYS[1])",1,key()+suffix]);
  return value ? JSON.parse(value) : null;
}
const emptyStatus = (): Status => ({version:'',lastSync:0,lastFull:0,processed:'',channels:[]});
async function status() { return await read<Status>(':status') || emptyStatus(); }
class DriveHttpError extends Error { constructor(public status: number) { super('Google Drive API request failed (HTTP '+status+').'); } }
async function json<T>(path: string, init?: RequestInit): Promise<T> {
  for (let attempt=0; ; attempt++) {
    const response = await driveFetch(api+path, {...init,signal:AbortSignal.timeout(15000)});
    if (response.ok) return response.json();
    if (attempt>=3 || ![403,429,500,502,503,504].includes(response.status)) throw new DriveHttpError(response.status);
    const after = Number(response.headers.get('retry-after') || 0)*1000;
    await new Promise(resolve=>setTimeout(resolve,Math.min(15000,Math.max(after,500*2**attempt+Math.random()*500))));
  }
}
async function startToken() { return (await json<{startPageToken:string}>('changes/startPageToken?supportsAllDrives=true')).startPageToken; }
function inside(files: Record<string,DriveFile>, id: string, targets=roots(), seen=new Set<string>()): boolean {
  if (targets.includes(id)) return true;
  if (seen.has(id)) return false;
  seen.add(id);
  const file=files[id];
  return !!file && !file.trashed && !!file.parents?.some(parent=>(targets.includes(parent) || files[parent]?.mimeType===folderType) && inside(files,parent,targets,seen));
}
async function walk(id:string, files:Record<string,DriveFile>, seen=new Set<string>()) {
  if(seen.has(id)) return;
  seen.add(id);
  for(const child of await listDriveChildren(id)) {
    files[child.id]={...child,parents:child.parents || [id]};
    if(child.mimeType===folderType) await walk(child.id,files,seen);
  }
}
async function full():Promise<Snapshot> {
  const cursor=await startToken();
  const files:Record<string,DriveFile>=Object.create(null);
  for(const root of roots()) { await validateDriveFolder(root,'library'); await walk(root,files); }
  return {schema:metadataSchema,files,cursor,version:'',lastSync:0,lastFull:Date.now()};
}
type Change = {fileId:string;removed?:boolean;file?:DriveFile};
async function incremental(snapshot:Snapshot) {
  let cursor=snapshot.cursor;
  const priorIds=new Set(Object.keys(snapshot.files));
  for (;;) {
    const params=new URLSearchParams({pageToken:cursor,pageSize:'1000',includeRemoved:'true',supportsAllDrives:'true',includeItemsFromAllDrives:'true',fields:'nextPageToken,newStartPageToken,changes(fileId,removed,file('+fields+'))'});
    const page=await json<{changes?:Change[];nextPageToken?:string;newStartPageToken?:string}>('changes?'+params);
    for(const change of page.changes || []) {
      const id=change.fileId;
      if(roots().includes(id)) { if(change.removed || change.file?.trashed) throw Error('Google Drive configured root unavailable.'); continue; }
      const file=change.file;
      if(change.removed || !file || file.trashed) { delete snapshot.files[id]; continue; }
      snapshot.files[id]=file;
    }
    if(page.nextPageToken) {cursor=page.nextPageToken;continue;}
    if(!page.newStartPageToken) throw Error('Google Drive changes cursor missing.');
    const seen=new Set<string>();
    for(const file of Object.values(snapshot.files)) {
      if(file.mimeType===folderType && !priorIds.has(file.id) && inside(snapshot.files,file.id)) await walk(file.id,snapshot.files,seen);
    }
    for(const id of Object.keys(snapshot.files)) if(!inside(snapshot.files,id)) delete snapshot.files[id];
    snapshot.cursor=page.newStartPageToken;
    return;
  }
}
const hash = (files:Record<string,DriveFile>) => createHash('sha256').update(JSON.stringify(
  Object.keys(files).sort().map(id => {
    const file=files[id];
    return [id,file.name,file.description,file.mimeType,[...(file.parents || [])].sort(),file.createdTime,file.modifiedTime,
      file.thumbnailLink,file.imageMediaMetadata?.time,file.videoMediaMetadata?.durationMillis,file.capabilities?.canDownload];
  })
)).digest('hex');
const release = "if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('DEL',KEYS[1]) end return 0";
const commit = "if redis.call('GET',KEYS[1])~=ARGV[1] then return 0 end redis.call('SET',KEYS[2],ARGV[2]); redis.call('SET',KEYS[3],ARGV[3]); return 1";
async function renew(state:Status,cursor:string,owner:string) {
  const address=process.env.DRIVE_WEBHOOK_URL;
  if(!address || (state.watchRetryAt || 0)>Date.now()) return;
  const webhook=new URL(address);
  if(webhook.protocol!=='https:' || webhook.pathname!=='/api/drive/webhook' || webhook.username || webhook.password || webhook.search || webhook.hash) throw Error('Google Drive webhook URL invalid.');
  const now=Date.now();
  if(state.channels.some(channel=>channel.expiration>now+2*86400000)) return;
  const channel={id:randomUUID(),token:randomUUID()+randomUUID(),resourceId:'',expiration:now+6*86400000};
  // Google can send its initial sync message before returning the resource ID.
  // Keep a short-lived registration intent and confirm the resource against the watch response.
  await redis(['SET',key()+':register:'+channel.id,JSON.stringify(channel),'EX',300]);
  const registered=await json<{id:string;resourceId:string;expiration:string}>('changes/watch?'+new URLSearchParams({pageToken:cursor,supportsAllDrives:'true'}),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:channel.id,token:channel.token,type:'web_hook',address,expiration:String(channel.expiration)})});
  channel.resourceId=registered.resourceId;
  channel.expiration=Number(registered.expiration);
  if(registered.id!==channel.id || !channel.resourceId || !Number.isFinite(channel.expiration)) throw Error('Google Drive watch registration failed.');
  const prior=state.channels;
  state.channels=[channel,...prior.filter(item=>item.expiration>now)];
  const saved=await redis<number>(['EVAL',"if redis.call('GET',KEYS[1])~=ARGV[1] then return 0 end redis.call('SET',KEYS[2],ARGV[2]); return 1",2,key()+':lock',key()+':status',owner,JSON.stringify(state)]);
  if(!saved) throw Error('Google Drive synchronisation lease expired.');
  const earlyResource=await read<string>(':handshake:'+channel.id);
  if(earlyResource && earlyResource===channel.resourceId) {
    await redis(['SET',key()+':signal',JSON.stringify({id:randomUUID(),time:Date.now()})]);
  }
  await redis(['DEL',key()+':register:'+channel.id,key()+':handshake:'+channel.id]);
  for(const old of prior.filter(item=>item.expiration>now)) {
    try {const response=await driveFetch(api+'channels/stop',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:old.id,resourceId:old.resourceId})});if(response.ok || response.status===404) state.channels=state.channels.filter(item=>item.id!==old.id);} catch { /* expiration bounds cleanup */ }
  }
}
export async function synchronize(force=false, metadataOnly=false):Promise<Snapshot|null> {
  const state=await status();
  const signal=await read<{id:string;time:number}>(':signal');
  const now=Date.now();
  if(!force && (state.retryAt || 0)>now) return metadataOnly ? null : read<Snapshot>(':snapshot');
  if(!force && state.schema===metadataSchema && state.version && now-state.lastSync<10000) return metadataOnly ? null : read<Snapshot>(':snapshot');
  if(!force && state.schema===metadataSchema && state.version && state.processed===(signal?.id || '') && now-state.lastSync<300000 && (!process.env.DRIVE_WEBHOOK_URL || (state.watchRetryAt || 0)>now || state.channels.some(c=>c.expiration>now+2*86400000))) return metadataOnly ? null : read<Snapshot>(':snapshot');
  const owner=randomUUID();
  if(await redis(['SET',key()+':lock',owner,'NX','PX',300000])!=='OK') return metadataOnly ? null : read<Snapshot>(':snapshot');
  try {
    const latest=await status();
    const pending=await read<{id:string;time:number}>(':signal');
    let snapshot=await read<Snapshot>(':snapshot');
    try {
      if(!snapshot || snapshot.schema!==metadataSchema || force || now-snapshot.lastFull>=86400000) snapshot=await full();
      try { await incremental(snapshot); } catch(error) { if(!(error instanceof DriveHttpError) || ![400,410].includes(error.status)) throw error; snapshot=await full(); await incremental(snapshot); }
      snapshot.version=hash(snapshot.files);
      snapshot.lastSync=Date.now();
      Object.assign(latest,{schema:metadataSchema,version:snapshot.version,lastSync:snapshot.lastSync,lastFull:snapshot.lastFull,processed:pending?.id || '',error:undefined,retryAt:0,failures:0});
      if(await redis<number>(['EVAL',commit,3,key()+':lock',key()+':snapshot',key()+':status',owner,JSON.stringify(snapshot),JSON.stringify(latest)])!==1) throw Error('Google Drive synchronisation lease expired.');
      try { await renew(latest,snapshot.cursor,owner); } catch { latest.error='Google Drive webhook registration failed.'; latest.watchRetryAt=Date.now()+300000; }
      await redis(['EVAL',commit,3,key()+':lock',key()+':snapshot',key()+':status',owner,JSON.stringify(snapshot),JSON.stringify(latest)]);
      return snapshot;
    } catch(error) {
      latest.failures=(latest.failures || 0)+1;
      latest.retryAt=Date.now()+Math.min(300000,1000*2**Math.min(latest.failures,8))+Math.random()*1000;
      latest.error=error instanceof DriveHttpError ? error.message : 'Google Drive synchronisation failed. Retry pending.';
      await redis(['EVAL',"if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('SET',KEYS[2],ARGV[2]) end return 0",2,key()+':lock',key()+':status',owner,JSON.stringify(latest)]);
      const cached=await read<Snapshot>(':snapshot');
      if(cached) return cached;
      throw error;
    }
  } finally { await redis(['EVAL',release,1,key()+':lock',owner]); }
}
export async function libraryFiles(force=false) {
  const snapshot=await synchronize(force);
  if(!snapshot) throw Error('Google Drive initial synchronisation in progress.');
  return Object.values(snapshot.files);
}
export async function notify(headers:Headers) {
  if(!storage()) return false;
  const state=await status();
  const channel=state.channels.find(c=>c.id===headers.get('x-goog-channel-id') && c.resourceId===headers.get('x-goog-resource-id') && c.expiration>Date.now());
  const token=headers.get('x-goog-channel-token') || '';
  const equal=(a:string,b:string)=>timingSafeEqual(createHash('sha256').update(a).digest(),createHash('sha256').update(b).digest());
  const id=headers.get('x-goog-channel-id') || '';
  const resource=headers.get('x-goog-resource-id') || '';
  if(!channel && /^[a-f0-9-]{36}$/.test(id) && resource && headers.get('x-goog-resource-state')==='sync' && headers.get('x-goog-message-number')==='1') {
    const intent=await read<Channel>(':register:'+id);
    // Acknowledge the handshake only. It cannot schedule work before resource confirmation.
    if(!intent || !equal(intent.token,token)) return false;
    await redis(['SET',key()+':handshake:'+id,JSON.stringify(resource),'EX',300,'NX']);
    return 'handshake' as const;
  }
  if(!channel || !equal(channel.token,token) || !['sync','change'].includes(headers.get('x-goog-resource-state') || '') || !/^\d{1,30}$/.test(headers.get('x-goog-message-number') || '')) return false;
  const message = headers.get('x-goog-message-number')!;
  await redis(['EVAL',"if redis.call('SET',KEYS[1],'1','NX','EX',86400) then redis.call('SET',KEYS[2],ARGV[1]); return 1 end return 0",2,key()+':notification:'+channel.id+':'+message,key()+':signal',JSON.stringify({id:randomUUID(),time:Date.now()})]);
  return true;
}
export async function libraryVersion() { return {version:(await status()).version}; }
export async function diagnostics() {
  const state=await status(),signal=await read<{id:string;time:number}>(':signal');
  const snapshot=await read<Snapshot>(':snapshot');
  const files=Object.values(snapshot?.files || {});
  const albums=files.filter(f=>f.mimeType===folderType && inside(snapshot!.files,f.id,[process.env.DRIVE_IMAGE_FOLDER_ID || '']));
  const albumIds=new Set(albums.map(f=>f.id));
  const photos=files.filter(f=>f.mimeType.startsWith('image/') && f.mimeType!=='image/svg+xml' && f.capabilities?.canDownload!==false && f.parents?.some(id=>albumIds.has(id)));
  const videos=files.filter(f=>f.mimeType.startsWith('video/') && f.capabilities?.canDownload!==false && inside(snapshot!.files,f.id,[process.env.DRIVE_VIDEO_FOLDER_ID || '']));
  return {connection:state.lastSync ? (state.error ? 'degraded' : 'connected') : 'pending',webhookRegistered:state.channels.some(c=>c.expiration>Date.now()),version:state.version,lastSync:state.lastSync,lastFull:state.lastFull,webhookExpiration:Math.max(0,...state.channels.map(c=>c.expiration)),lastNotification:signal?.time || 0,pending:state.processed!==(signal?.id || '') || !state.version,error:state.error || '',albums:albums.length,photos:photos.length,videos:videos.length};
}
export async function liveFile(id:string,root:string,album?:string):Promise<DriveFile|null> {
  if (!root || (album && album===root)) return null;
  const fetchFile=async(id:string)=>{try{return await json<DriveFile>('files/'+encodeURIComponent(id)+'?supportsAllDrives=true&fields='+encodeURIComponent(fields));}catch(e){if(e instanceof DriveHttpError && [403,404].includes(e.status))return null;throw e;}};
  const file=await fetchFile(id);
  if(!file || file.trashed || file.capabilities?.canDownload===false) return null;
  if(album && !file.parents?.includes(album)) return null;
  const seen=new Set<string>();
  async function ancestor(id:string):Promise<boolean>{
    if(seen.has(id))return false;
    seen.add(id);
    const parent=await fetchFile(id);
    if(!parent || parent.trashed || parent.mimeType!==folderType)return false;
    if(id===root)return true;
    for(const next of parent.parents || [])if(await ancestor(next))return true;
    return false;
  }
  for(const parent of file.parents || [])if((!album || parent===album) && await ancestor(parent))return file;
  return null;
}
