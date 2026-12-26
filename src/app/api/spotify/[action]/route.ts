import { connection, NextRequest, NextResponse } from 'next/server';
import { classifyCallbackFailure, type CallbackReason } from '@/data/spotifyDiagnostics';
import { accessToken, deleteTokens, exchangeCode, randomId, readTokens, sameState, SCOPES, SESSION_COOKIE, SESSION_SECONDS, sessionMarker, SpotifyError, spotifyApi, spotifyConfig, STATE_COOKIE, validId, writeTokens } from '@/data/spotifySession';

type Config=NonNullable<ReturnType<typeof spotifyConfig>>;
type Context={params:Promise<{action:string}>};
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers});
const cookieOptions=(config:Config,maxAge:number)=>({httpOnly:true,secure:config.redirect.protocol==='https:',sameSite:'lax' as const,path:'/api/spotify',maxAge});
function redirectHome(config:Config,result:string,reason?:CallbackReason){
  const url=new URL('/',config.redirect);
  url.searchParams.set('spotify',result);
  if(reason)url.searchParams.set('reason',reason);
  const response=NextResponse.redirect(url,303);
  Object.entries(headers).forEach(([k,v])=>response.headers.set(k,v));
  return response;
}
function fail(error:unknown){
  if(error instanceof SpotifyError){
    const response=json({error:error.message,...(error.reason?{reason:error.reason}:{})},error.status);
    if(error.reason)console.error('Spotify request failed',{reason:error.reason,status:error.status});
    if(error.retryAfter)response.headers.set('Retry-After',error.retryAfter);
    return response;
  }
  return json({error:'Spotify is temporarily unavailable. Try again.'},502);
}
function session(request:NextRequest){
  const id=request.cookies.get(SESSION_COOKIE)?.value;
  if(!validId(id))throw new SpotifyError(401,'Connect your Spotify account.',undefined,undefined,'SESSION_INVALID_OR_EXPIRED');
  if(request.headers.get('x-lm-spotify-session')!==sessionMarker(id))throw new SpotifyError(409,'The Spotify connection changed in another tab. Refresh the connection.');
  return id;
}
function checkOrigin(request:NextRequest,config:Config){
  if(request.headers.get('origin')!==config.redirect.origin)throw new SpotifyError(403,'Open Tigerfy at the configured website address.');
}
async function upstream(response:Response){
  if(response.status===204)return json(null);
  if(!response.ok){
    const messages:Record<number,string>={401:'Spotify authorisation has expired. Reconnect your account.',403:'Spotify denied this operation. Check Premium, permissions and the app allowlist.',404:'The selected Spotify device or item is unavailable.',429:'Spotify rate limit reached. Wait before trying again.'};
    throw new SpotifyError(response.status in messages?response.status:502,messages[response.status]||'Spotify could not complete the request.',response.headers.get('retry-after')||undefined);
  }
  return json(await response.json());
}
const spotifyId=(value:unknown)=>typeof value==='string'&&/^[a-zA-Z0-9]{1,128}$/.test(value);
const deviceId=(value:unknown)=>typeof value==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(value);
const trackUri=(value:unknown)=>typeof value==='string'&&/^spotify:track:[a-zA-Z0-9]{1,128}$/.test(value);
const playlistUri=(value:unknown)=>typeof value==='string'&&/^spotify:playlist:[a-zA-Z0-9]{1,128}$/.test(value);

export async function GET(request:NextRequest,{params}:Context){
  await connection();
  const {action}=await params,config=spotifyConfig();
  if(action==='status'){
    if(!config)return json({configured:false,connected:false,reason:'SPOTIFY_CONFIGURATION_INVALID'});
    const id=request.cookies.get(SESSION_COOKIE)?.value;
    try{
      const connected=validId(id)&&!!await readTokens(config,id);
      return json({configured:true,connected,origin:config.redirect.origin,...(connected?{session:sessionMarker(id!)}:id?{reason:'SESSION_INVALID_OR_EXPIRED'}:{})});
    }catch(error){return fail(error);}
  }
  if(!config)return json({error:'Spotify is not configured.',reason:'SPOTIFY_CONFIGURATION_INVALID'},503);
  if(action==='callback'){
    const state=request.cookies.get(STATE_COOKIE)?.value,provided=request.nextUrl.searchParams.get('state');
    const code=request.nextUrl.searchParams.get('code');
    const stateMatches=sameState(state,provided),denied=request.nextUrl.searchParams.has('error');
    let response=redirectHome(config,'denied',denied?'OAUTH_CONSENT_DENIED':!stateMatches?'OAUTH_STATE_INVALID':'OAUTH_CODE_MISSING');
    if(stateMatches&&code&&!denied){
      let stage='token exchange';
      const setStage=(operation:string)=>{stage=operation;};
      try {
        const tokens=await exchangeCode(config,code,setStage);
        stage='session ID generation';
        const id=randomId();
        await writeTokens(config,id,tokens,setStage);
        stage='previous session cleanup';
        const previous=request.cookies.get(SESSION_COOKIE)?.value;
        if(validId(previous))await deleteTokens(config,previous);
        stage='success redirect creation';
        response=redirectHome(config,'connected');
        stage='session cookie creation';
        response.cookies.set(SESSION_COOKIE,id,cookieOptions(config,SESSION_SECONDS));
      }catch(error){
        // Keep OAuth codes, tokens, cookies and filesystem paths out of logs.
        const knownCodes=['EACCES','EPERM','EROFS','ENOENT','ENOTDIR','EISDIR','EEXIST','ENOSPC','EDQUOT','EIO','EMFILE','ENFILE','EXDEV','EINVAL','ERR_CRYPTO_INVALID_KEYLEN','ERR_CRYPTO_INVALID_IV','ERR_OSSL_EVP_UNSUPPORTED','ECONNRESET','ECONNREFUSED','ETIMEDOUT','ENOTFOUND','EAI_AGAIN','UND_ERR_CONNECT_TIMEOUT','UND_ERR_HEADERS_TIMEOUT','UND_ERR_SOCKET','CERT_HAS_EXPIRED','UNABLE_TO_VERIFY_LEAF_SIGNATURE'];
        const safeCode=(value:unknown)=>value instanceof Error && 'code' in value && typeof value.code==='string' && knownCodes.includes(value.code)?value.code:undefined;
        const errorCode=safeCode(error)||safeCode(error instanceof Error?error.cause:undefined);
        const reason=error instanceof SpotifyError&&error.reason?error.reason:classifyCallbackFailure(stage,error instanceof SpotifyError?error.upstream?.error:undefined,errorCode);
        console.error('Spotify callback failed',{
          stage,
          reason,
          status:error instanceof SpotifyError?error.status:undefined,
          upstream:error instanceof SpotifyError?error.upstream:undefined,
          code:errorCode,
          timeout:error instanceof Error && (error.name==='TimeoutError'||error.name==='AbortError'),
        });
        response=redirectHome(config,'failed',reason);
      }
    }
    response.cookies.set(STATE_COOKIE,'',cookieOptions(config,0));
    return response;
  }
  try {
    const id=session(request),query=request.nextUrl.searchParams;
    const offset=Math.min(10000,Math.max(0,Number.parseInt(query.get('offset')||'0',10)||0));
    let path:string;
    switch(action){
      case 'profile':path='me';break;
      case 'playlists':path='me/playlists?limit=20&offset='+offset;break;
      case 'saved':path='me/tracks?limit=20&offset='+offset;break;
      case 'recent':path='me/player/recently-played?limit=20';break;
      case 'devices':path='me/player/devices';break;
      case 'playback':path='me/player';break;
      case 'search':{
        const q=query.get('q')?.trim().slice(0,200);
        if(!q)return json({tracks:{items:[]}});
        path='search?'+new URLSearchParams({q,type:'track',limit:'10',offset:String(offset)});break;
      }
      case 'playlist':{
        const playlist=query.get('id');
        if(!spotifyId(playlist))return json({error:'Invalid playlist.'},400);
        path='playlists/'+playlist+'/items?limit=20&offset='+offset;break;
      }
      default:return json({error:'Unknown Spotify operation.'},404);
    }
    const response=await spotifyApi(config,id,path);
    if(action==='profile'&&response.ok){
      const profile=await response.json();
      return json({id:profile.id,display_name:profile.display_name,images:profile.images,external_urls:profile.external_urls});
    }
    return await upstream(response);
  }catch(error){return fail(error);}
}

export async function POST(request:NextRequest,{params}:Context){
  await connection();
  const {action}=await params,config=spotifyConfig();
  if(!config)return json({error:'Spotify is not configured.',reason:'SPOTIFY_CONFIGURATION_INVALID'},503);
  try{
    checkOrigin(request,config);
    if(action==='connect'){
      const state=randomId(),url=new URL('https://accounts.spotify.com/authorize');
      url.search=new URLSearchParams({response_type:'code',client_id:config.clientId,scope:SCOPES,redirect_uri:config.redirect.href,state,show_dialog:'true'}).toString();
      const response=json({url:url.href});response.cookies.set(STATE_COOKIE,state,cookieOptions(config,600));return response;
    }
    if(action==='disconnect'){
      const id=request.cookies.get(SESSION_COOKIE)?.value;
      if(validId(id)){session(request);await deleteTokens(config,id);}
      const response=json({connected:false});response.cookies.set(SESSION_COOKIE,'',cookieOptions(config,0));response.cookies.set(STATE_COOKIE,'',cookieOptions(config,0));return response;
    }
    const id=session(request);
    if(action==='token')return json({accessToken:await accessToken(config,id)});
    const body=await request.json().catch(()=>({})) as Record<string,unknown>;
    if(!body||typeof body!=='object'||Array.isArray(body))return json({error:'Invalid request.'},400);
    const device=body.deviceId;
    if(!deviceId(device))return json({error:'Choose a playback device.'},400);
    const query=new URLSearchParams({device_id:String(device)});
    let path:string,method='PUT',payload:unknown;
    switch(action){
      case 'play':
        path='me/player/play';
        if(body.uri!==undefined){
          if(trackUri(body.uri))payload={uris:[body.uri]};
          else if(playlistUri(body.uri))payload={context_uri:body.uri};
          else return json({error:'Invalid music selection.'},400);
        }
        break;
      case 'pause':path='me/player/pause';break;
      case 'next':path='me/player/next';method='POST';break;
      case 'previous':path='me/player/previous';method='POST';break;
      case 'seek':
        if(typeof body.position!=='number'||!Number.isFinite(body.position)||body.position<0||body.position>86400000)return json({error:'Invalid playback position.'},400);
        path='me/player/seek';query.set('position_ms',String(Math.round(body.position)));break;
      case 'volume':
        if(typeof body.volume!=='number'||!Number.isFinite(body.volume)||body.volume<0||body.volume>100)return json({error:'Invalid volume.'},400);
        path='me/player/volume';query.set('volume_percent',String(Math.round(body.volume)));break;
      case 'shuffle':
        if(typeof body.state!=='boolean')return json({error:'Invalid shuffle mode.'},400);
        path='me/player/shuffle';query.set('state',String(body.state));break;
      case 'repeat':
        if(!['off','track','context'].includes(String(body.state)))return json({error:'Invalid repeat mode.'},400);
        path='me/player/repeat';query.set('state',String(body.state));break;
      case 'transfer':path='me/player';payload={device_ids:[device],play:false};break;
      default:return json({error:'Unknown Spotify operation.'},404);
    }
    return await upstream(await spotifyApi(config,id,path+'?'+query,{method,body:payload?JSON.stringify(payload):undefined}));
  }catch(error){return fail(error);}
}
