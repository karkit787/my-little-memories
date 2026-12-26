import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { classifyCallbackFailure, type CallbackReason } from './spotifyDiagnostics';

export const SESSION_COOKIE = 'lm_spotify_session';
export const STATE_COOKIE = 'lm_spotify_state';
export const SESSION_SECONDS = 90 * 24 * 60 * 60;
export const SCOPES = [
  'streaming', 'user-read-email', 'user-read-private', 'user-read-playback-state', 'user-modify-playback-state',
  'playlist-read-private', 'playlist-read-collaborative', 'user-library-read', 'user-read-recently-played',
].join(' ');
export type Tokens = { accessToken: string; refreshToken: string; expiresAt: number; sessionExpiresAt: number; scope: string };
type Config = { clientId: string; secret: string; redirect: URL; key: Buffer; redisUrl: string; redisToken: string };

export function spotifyConfig(): Config | null {
  const clientId=process.env.SPOTIFY_CLIENT_ID,secret=process.env.SPOTIFY_CLIENT_SECRET;
  const redirect=process.env.SPOTIFY_REDIRECT_URI,key=process.env.SPOTIFY_TOKEN_ENCRYPTION_KEY;
  const redisUrl=process.env.UPSTASH_REDIS_REST_URL,redisToken=process.env.UPSTASH_REDIS_REST_TOKEN;
  if(!clientId||!secret||!redirect||!key||!redisUrl||!redisToken||!/^[a-f0-9]{64}$/i.test(key))return null;
  try {
    const url=new URL(redirect);
    const loopback=['127.0.0.1','[::1]'].includes(url.hostname);
    if((url.protocol!=='https:'&&!(url.protocol==='http:'&&loopback))||url.pathname!=='/api/spotify/callback'||url.search||url.hash||url.username||url.password)return null;
    const redis=new URL(redisUrl);
    if(redis.protocol!=='https:'||redis.username||redis.password||redis.pathname!=='/'||redis.search||redis.hash)return null;
    return {clientId,secret,redirect:url,key:Buffer.from(key,'hex'),redisUrl:redis.origin,redisToken};
  }catch{return null;}
}
export const randomId=()=>randomBytes(32).toString('base64url');
export const sessionMarker=(id:string)=>createHash('sha256').update('spotify-session:'+id).digest('base64url');
export function validId(id: string|undefined): id is string {return !!id&&/^[A-Za-z0-9_-]{43}$/.test(id);}
export function sameState(a: string|undefined,b:string|null) {
  return validId(a)&&validId(b||undefined)&&timingSafeEqual(Buffer.from(a),Buffer.from(b!));
}
function recordKey(id:string) {
  if(!validId(id))throw new Error('Invalid session');
  return 'little-memories:spotify:v1:{'+createHash('sha256').update(id).digest('hex')+'}';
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
export class SpotifyError extends Error {
  constructor(public status:number,message:string,public retryAfter?:string,public upstream?:{status:number;error:string},public reason?:CallbackReason){super(message);}
}

async function redis<T>(config:Config,command:(string|number)[]):Promise<T> {
  try {
    const response=await fetch(config.redisUrl,{method:'POST',headers:{Authorization:'Bearer '+config.redisToken,'Content-Type':'application/json'},body:JSON.stringify(command),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(5000)});
    const data=await response.json() as {result:T;error?:string};
    if(!response.ok||!data||data.error||!Object.hasOwn(data,'result'))throw Error();
    return data.result;
  }catch{throw new SpotifyError(503,'Spotify session storage is unavailable. Try again.',undefined,undefined,'SESSION_STORAGE_UNAVAILABLE');}
}

const expiredSession=()=>new SpotifyError(401,'Connect your Spotify account again.',undefined,undefined,'SESSION_INVALID_OR_EXPIRED');
const refreshBusy=()=>new SpotifyError(503,'Spotify session renewal is busy. Try again.',undefined,undefined,'SESSION_REFRESH_BUSY');
// EVAL runs on the primary, unlike replica-routed GET/EVAL_RO. A deleted session
// must not be accepted from a lagging replica after logout or account switching.
const READ="return redis.call('GET',KEYS[1])";

function decodeRecord(config:Config,id:string,record:string|null):Tokens|null {
  if(!record)return null;
  try {
    const tokens=decryptTokens(Buffer.from(record,'base64'),config.key,id);
    if(typeof tokens.accessToken!=='string'||!tokens.accessToken||typeof tokens.refreshToken!=='string'||!tokens.refreshToken||!Number.isFinite(tokens.expiresAt)||!Number.isFinite(tokens.sessionExpiresAt)||tokens.sessionExpiresAt<=Date.now())return null;
    return tokens;
  }catch{return null;}
}

export async function readTokens(config:Config,id:string):Promise<Tokens|null> {
  if(!validId(id))return null;
  return decodeRecord(config,id,await redis<string|null>(config,['EVAL',READ,1,recordKey(id)]));
}

export async function writeTokens(config:Config,id:string,tokens:Tokens,stage?:(operation:string)=>void) {
  stage?.('token encryption');
  const encrypted=encryptTokens(tokens,config.key,id).toString('base64');
  stage?.('session persistence');
  const ttl=tokens.sessionExpiresAt-Date.now();
  if(ttl<=0)throw expiredSession();
  if(await redis<string|null>(config,['SET',recordKey(id),encrypted,'PX',ttl,'NX'])!=='OK')throw new SpotifyError(503,'Spotify session could not be created.',undefined,undefined,'SESSION_PERSISTENCE_FAILED');
}

export async function deleteTokens(config:Config,id:string) {
  if(validId(id)){const key=recordKey(id);await redis(config,['DEL',key,key+':lock']);}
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
  if(!data||typeof data.access_token!=='string'||!data.access_token||!Number.isFinite(data.expires_in)||data.expires_in<0||
    (data.refresh_token!==undefined&&(typeof data.refresh_token!=='string'||!data.refresh_token))||
    (data.scope!==undefined&&typeof data.scope!=='string'))throw new SpotifyError(502,'Spotify returned an invalid token response.');
  return data;
}
export async function exchangeCode(config:Config,code:string,stage?:(operation:string)=>void):Promise<Tokens> {
  const data=await exchange(config,new URLSearchParams({grant_type:'authorization_code',code,redirect_uri:config.redirect.href}),stage);
  stage?.('refresh token validation');
  if(!data.refresh_token)throw new SpotifyError(502,'Spotify did not return a refresh token.');
  return {accessToken:data.access_token,refreshToken:data.refresh_token,expiresAt:Date.now()+data.expires_in*1000,sessionExpiresAt:Date.now()+SESSION_SECONDS*1000,scope:data.scope||''};
}
// Claim only the version read by this invocation. A lease bounds recovery after a crashed worker.
const CLAIM=`if redis.call('GET',KEYS[1])~=ARGV[1] then return 0 end
if redis.call('SET',KEYS[2],ARGV[2],'NX','PX',60000) then return 1 end
return 0`;
// The owner and original record must still match. Disconnect or a newer refresh wins.
const COMMIT=`if redis.call('GET',KEYS[2])~=ARGV[1] or redis.call('GET',KEYS[1])~=ARGV[2] then return 0 end
redis.call('SET',KEYS[1],ARGV[3],'PX',ARGV[4]); redis.call('DEL',KEYS[2]); return 1`;
const REVOKE=`if redis.call('GET',KEYS[2])~=ARGV[1] or redis.call('GET',KEYS[1])~=ARGV[2] then return 0 end
redis.call('DEL',KEYS[1],KEYS[2]); return 1`;
const RELEASE=`if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('DEL',KEYS[1]) end return 0`;

export async function accessToken(config:Config,id:string,rejectedToken?:string):Promise<string>{
  if(!validId(id))throw expiredSession();
  const key=recordKey(id),lock=key+':lock',deadline=Date.now()+20000;
  while(Date.now()<deadline){
    const encrypted=await redis<string|null>(config,['EVAL',READ,1,key]);
    const record=decodeRecord(config,id,encrypted);
    if(!record||!encrypted)throw expiredSession();
    if(record.expiresAt>Date.now()+60000&&record.accessToken!==rejectedToken)return record.accessToken;
    const owner=randomId();
    if(await redis<number>(config,['EVAL',CLAIM,2,key,lock,encrypted,owner])!==1){
      await new Promise(resolve=>setTimeout(resolve,250));
      continue;
    }
    try {
      let stage='token exchange request';
      let data:TokenResponse;
      try {
        data=await exchange(config,new URLSearchParams({grant_type:'refresh_token',refresh_token:record.refreshToken}),operation=>{stage=operation;});
      }catch(error){
        if(error instanceof SpotifyError&&error.upstream?.error==='invalid_grant'){
          await redis(config,['EVAL',REVOKE,2,key,lock,owner,encrypted]);
          throw expiredSession();
        }
        const reason=classifyCallbackFailure(stage,error instanceof SpotifyError?error.upstream?.error:undefined);
        throw new SpotifyError(error instanceof SpotifyError?error.status:502,'Spotify token renewal failed. Try again.',error instanceof SpotifyError?error.retryAfter:undefined,undefined,reason);
      }
      const updated={...record,accessToken:data.access_token,refreshToken:data.refresh_token||record.refreshToken,expiresAt:Date.now()+data.expires_in*1000,scope:data.scope||record.scope};
      const ttl=updated.sessionExpiresAt-Date.now();
      if(ttl<=0)throw expiredSession();
      let ciphertext:string;
      try{ciphertext=encryptTokens(updated,config.key,id).toString('base64');}
      catch{throw new SpotifyError(502,'Spotify token renewal could not be encrypted.',undefined,undefined,'TOKEN_ENCRYPTION_FAILED');}
      if(await redis<number>(config,['EVAL',COMMIT,2,key,lock,owner,encrypted,ciphertext,ttl])!==1)throw refreshBusy();
      return updated.accessToken;
    }finally{await redis(config,['EVAL',RELEASE,1,lock,owner]).catch(()=>{});}
  }
  throw refreshBusy();
}
export async function spotifyApi(config:Config,id:string,path:string,init:RequestInit={}):Promise<Response> {
  const request=(token:string)=>fetch('https://api.spotify.com/v1/'+path,{...init,headers:{'Authorization':'Bearer '+token,'Content-Type':'application/json'},cache:'no-store',signal:AbortSignal.timeout(15000)});
  const token=await accessToken(config,id);
  let response=await request(token);
  if(response.status===401)response=await request(await accessToken(config,id,token));
  return response;
}
