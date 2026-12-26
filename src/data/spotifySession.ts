import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, readdir, rename, rm, stat, utimes, writeFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';

export const SESSION_COOKIE = 'lm_spotify_session';
export const STATE_COOKIE = 'lm_spotify_state';
export const SESSION_SECONDS = 90 * 24 * 60 * 60;
export const SCOPES = [
  'streaming', 'user-read-email', 'user-read-private', 'user-read-playback-state', 'user-modify-playback-state',
  'playlist-read-private', 'playlist-read-collaborative', 'user-library-read', 'user-read-recently-played',
].join(' ');
export type Tokens = { accessToken: string; refreshToken: string; expiresAt: number; sessionExpiresAt: number; scope: string };
type Config = { clientId: string; secret: string; redirect: URL; key: Buffer; directory: string };

export function spotifyConfig(): Config | null {
  const clientId=process.env.SPOTIFY_CLIENT_ID,secret=process.env.SPOTIFY_CLIENT_SECRET;
  const redirect=process.env.SPOTIFY_REDIRECT_URI,key=process.env.SPOTIFY_TOKEN_ENCRYPTION_KEY;
  if(!clientId||!secret||!redirect||!key||!/^[a-f0-9]{64}$/i.test(key))return null;
  try {
    const url=new URL(redirect);
    const loopback=['127.0.0.1','[::1]'].includes(url.hostname);
    if((url.protocol!=='https:'&&!(url.protocol==='http:'&&loopback))||url.pathname!=='/api/spotify/callback'||url.search||url.hash||url.username||url.password)return null;
    const directory=resolve(/* turbopackIgnore: true */ process.env.SPOTIFY_TOKEN_DIRECTORY||'.spotify-sessions');
    // Runtime secrets must never be included in public static assets.
    const publicDirectory=resolve(process.cwd(),'public');
    const comparable=(path:string)=>process.platform==='win32'?path.toLowerCase():path;
    if(comparable(directory)===comparable(publicDirectory)||comparable(directory).startsWith(comparable(publicDirectory)+sep))return null;
    return {clientId,secret,redirect:url,key:Buffer.from(key,'hex'),directory};
  }catch{return null;}
}
export const randomId=()=>randomBytes(32).toString('base64url');
export const sessionMarker=(id:string)=>createHash('sha256').update('spotify-session:'+id).digest('base64url');
export function validId(id: string|undefined): id is string {return !!id&&/^[A-Za-z0-9_-]{43}$/.test(id);}
export function sameState(a: string|undefined,b:string|null) {
  return validId(a)&&validId(b||undefined)&&timingSafeEqual(Buffer.from(a),Buffer.from(b!));
}
function recordPath(config:Config,id:string) {
  if(!validId(id))throw new Error('Invalid session');
  return resolve(config.directory,createHash('sha256').update(id).digest('hex')+'.enc');
}
export function encryptTokens(tokens:Tokens,key:Buffer,id:string) {
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);
  cipher.setAAD(Buffer.from(id));
  const content=Buffer.concat([cipher.update(JSON.stringify(tokens),'utf8'),cipher.final()]);
  return Buffer.concat([iv,cipher.getAuthTag(),content]);
}
export function decryptTokens(data:Buffer,key:Buffer,id:string):Tokens {
  const decipher=createDecipheriv('aes-256-gcm',key,data.subarray(0,12));
  decipher.setAAD(Buffer.from(id));decipher.setAuthTag(data.subarray(12,28));
  return JSON.parse(Buffer.concat([decipher.update(data.subarray(28)),decipher.final()]).toString('utf8')) as Tokens;
}
export async function readTokens(config:Config,id:string):Promise<Tokens|null> {
  try {
    const tokens=decryptTokens(await readFile(recordPath(config,id)),config.key,id);
    if(tokens.sessionExpiresAt<=Date.now()){await deleteTokens(config,id);return null;}
    return tokens;
  }catch{return null;}
}
export async function writeTokens(config:Config,id:string,tokens:Tokens,stage?:(operation:string)=>void) {
  stage?.('session directory creation');
  await mkdir(config.directory,{recursive:true,mode:0o700});
  stage?.('session record preparation');
  const file=recordPath(config,id),temp=file+'.'+randomId()+'.tmp';
  try {
    stage?.('token encryption');
    const encrypted=encryptTokens(tokens,config.key,id);
    stage?.('session file write');
    await writeFile(temp,encrypted,{mode:0o600,flag:'wx'});
    const expiry=new Date(tokens.sessionExpiresAt);
    stage?.('session file expiry');
    await utimes(temp,expiry,expiry);
    stage?.('session file rename');
    await rename(temp,file);
  }finally{await rm(temp,{force:true}).catch(()=>{});}
}
export async function deleteTokens(config:Config,id:string) {
  if(validId(id))await rm(recordPath(config,id),{force:true});
}
let lastPruned=0;
export async function pruneExpiredTokens(config:Config) {
  if(Date.now()-lastPruned<3600000)return;
  lastPruned=Date.now();
  try{
    const entries=await readdir(config.directory,{withFileTypes:true});
    await Promise.all(entries.filter(entry=>entry.isFile()&&/^[a-f0-9]{64}\.enc$/.test(entry.name)).map(async entry=>{
      const path=resolve(config.directory,entry.name);
      try{if((await stat(path)).mtimeMs<=Date.now())await rm(path,{force:true});}catch{}
    }));
  }catch{}
}
export class SpotifyError extends Error {
  constructor(public status:number,message:string,public retryAfter?:string,public upstream?:{status:number;error:string}){super(message);}
}
type TokenResponse = {access_token:string;refresh_token?:string;expires_in:number;scope?:string};
async function exchange(config:Config,body:URLSearchParams,stage?:(operation:string)=>void):Promise<TokenResponse> {
  stage?.('token exchange request');
  const response=await fetch('https://accounts.spotify.com/api/token',{
    method:'POST',
    headers:{'Authorization':'Basic '+Buffer.from(config.clientId+':'+config.secret).toString('base64'),'Content-Type':'application/x-www-form-urlencoded'},
    body,cache:'no-store',signal:AbortSignal.timeout(15000),
  });
  if(!response.ok){
    stage?.('token exchange rejected');
    const result=await response.json().catch(()=>null) as {error?:string}|null;
    // Only standard OAuth error identifiers may be logged. Descriptions may contain secrets.
    const knownErrors=['invalid_request','invalid_client','invalid_grant','unauthorized_client','unsupported_grant_type','invalid_scope','server_error','temporarily_unavailable'];
    const upstream={status:response.status,error:result?.error&&knownErrors.includes(result.error)?result.error:'unknown'};
    if(result?.error==='invalid_grant')throw new SpotifyError(401,'Spotify authorisation expired or was revoked. Reconnect your account.',undefined,upstream);
    throw new SpotifyError(response.status===429?429:502,'Spotify token exchange is unavailable. Check the app configuration or try again.',response.headers.get('retry-after')||undefined,upstream);
  }
  stage?.('token response parsing');
  const data=await response.json() as TokenResponse;
  stage?.('token response validation');
  if(!data||!data.access_token||!Number.isFinite(data.expires_in))throw new SpotifyError(502,'Spotify returned an invalid token response.');
  return data;
}
export async function exchangeCode(config:Config,code:string,stage?:(operation:string)=>void):Promise<Tokens> {
  const data=await exchange(config,new URLSearchParams({grant_type:'authorization_code',code,redirect_uri:config.redirect.href}),stage);
  stage?.('refresh token validation');
  if(!data.refresh_token)throw new SpotifyError(502,'Spotify did not return a refresh token.');
  return {accessToken:data.access_token,refreshToken:data.refresh_token,expiresAt:Date.now()+data.expires_in*1000,sessionExpiresAt:Date.now()+SESSION_SECONDS*1000,scope:data.scope||''};
}
// Per-session serialization prevents concurrent refreshes or disconnect from reviving a deleted record.
const locks=new Map<string,Promise<unknown>>();
export async function withSession<T>(id:string,fn:()=>Promise<T>):Promise<T>{
  const previous=locks.get(id)||Promise.resolve();
  const task=previous.catch(()=>{}).then(fn);
  locks.set(id,task);
  try{return await task;}finally{if(locks.get(id)===task)locks.delete(id);}
}
export async function accessToken(config:Config,id:string,rejectedToken?:string):Promise<string>{
  return withSession(id,async()=>{
    const record=await readTokens(config,id);
    if(!record)throw new SpotifyError(401,'Connect your Spotify account.');
    if(record.expiresAt>Date.now()+60000&&record.accessToken!==rejectedToken)return record.accessToken;
    try {
      const data=await exchange(config,new URLSearchParams({grant_type:'refresh_token',refresh_token:record.refreshToken}));
      const updated={...record,accessToken:data.access_token,refreshToken:data.refresh_token||record.refreshToken,expiresAt:Date.now()+data.expires_in*1000,scope:data.scope||record.scope};
      await writeTokens(config,id,updated);
      return updated.accessToken;
    }catch(error){if(error instanceof SpotifyError&&error.status===401)await deleteTokens(config,id);throw error;}
  });
}
export async function spotifyApi(config:Config,id:string,path:string,init:RequestInit={}):Promise<Response> {
  const request=(token:string)=>fetch('https://api.spotify.com/v1/'+path,{...init,headers:{'Authorization':'Bearer '+token,'Content-Type':'application/json'},cache:'no-store',signal:AbortSignal.timeout(15000)});
  const token=await accessToken(config,id);
  let response=await request(token);
  if(response.status===401)response=await request(await accessToken(config,id,token));
  return response;
}
