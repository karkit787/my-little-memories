import { CALLBACK_EXPLANATIONS, callbackReason } from '@/data/spotifyDiagnostics';

export type SpotifyImage={url:string};
export type SpotifyTrack={id?:string;uri:string;name:string;artists:{name:string}[];album:{name:string;images?:SpotifyImage[]};duration_ms?:number;explicit?:boolean;is_playable?:boolean;is_local?:boolean;external_urls?:{spotify:string}};
export type SpotifyProfile={id:string;display_name?:string;images?:SpotifyImage[];external_urls?:{spotify:string}};
export type SpotifyPlaylist={id:string;uri:string;name:string;images?:SpotifyImage[];external_urls?:{spotify:string}};
export type SpotifyDevice={id:string|null;name:string;type:string;is_active:boolean;is_restricted:boolean;supports_volume?:boolean;volume_percent?:number|null};
export type Playback={item:SpotifyTrack|null;device:SpotifyDevice;is_playing:boolean;progress_ms:number;shuffle_state:boolean;repeat_state:'off'|'track'|'context';actions?:{disallows?:Record<string,boolean>}};
export type SDKState={paused:boolean;position:number;duration:number;track_window:{current_track:SpotifyTrack};disallows?:Record<string,boolean>;shuffle:boolean;repeat_mode:number};
export type SDKPlayer={
  connect:()=>Promise<boolean>;disconnect:()=>void;activateElement:()=>Promise<void>;
  addListener:(event:string,callback:(data:never)=>void)=>boolean;
  pause:()=>Promise<void>;resume:()=>Promise<void>;setVolume:(volume:number)=>Promise<void>;
  getCurrentState:()=>Promise<SDKState|null>;
};
type SDK={Player:new(options:{name:string;getOAuthToken:(callback:(token:string)=>void)=>void;volume:number})=>SDKPlayer};
declare global {interface Window {Spotify?:SDK;onSpotifyWebPlaybackSDKReady?:()=>void}}
let loading:Promise<SDK>|undefined;
export function loadSpotifySDK():Promise<SDK>{
  if(window.Spotify)return Promise.resolve(window.Spotify);
  if(!loading)loading=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='https://sdk.scdn.co/spotify-player.js';script.async=true;
    const timer=setTimeout(()=>{script.remove();loading=undefined;reject(Error('Spotify SDK did not load. Check browser support or content blockers.'));},20000);
    window.onSpotifyWebPlaybackSDKReady=()=>{clearTimeout(timer);if(window.Spotify)resolve(window.Spotify);else{loading=undefined;reject(Error('Spotify SDK unavailable.'));}};
    script.onerror=()=>{clearTimeout(timer);script.remove();loading=undefined;reject(Error('Spotify SDK could not load.'));};
    document.head.appendChild(script);
  });
  return loading;
}
export class SpotifyClientError extends Error{
  constructor(public status:number,message:string,public retryAfter:number){super(message);}
}
let connectionMarker='';
export async function spotifyRequest<T>(action:string,body?:Record<string,unknown>,signal?:AbortSignal):Promise<T>{
  const headers:Record<string,string>={};
  if(connectionMarker)headers['X-LM-Spotify-Session']=connectionMarker;
  if(body!==undefined)headers['Content-Type']='application/json';
  const response=await fetch('/api/spotify/'+action,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body),signal,cache:'no-store'});
  const data=await response.json().catch(()=>null);
  if(!response.ok){
    const reason=data?.reason?callbackReason(data.reason):undefined;
    throw new SpotifyClientError(response.status,reason?`${CALLBACK_EXPLANATIONS[reason]} (${reason})`:data?.error||'Spotify request failed.',Number(response.headers.get('Retry-After'))||30);
  }
  if(action==='status')connectionMarker=typeof data?.session==='string'?data.session:'';
  if(action==='disconnect')connectionMarker='';
  return data as T;
}
export function spotifyLink(uri:string|undefined,fallback?:string){
  const match=uri?.match(/^spotify:(track|playlist|album|artist|user):([a-zA-Z0-9_-]+)$/);
  if(match)return 'https://open.spotify.com/'+match[1]+'/'+match[2];
  try{const url=new URL(fallback||'');if(url.protocol==='https:'&&url.hostname==='open.spotify.com')return url.href;}catch{}
  return 'https://open.spotify.com/';
}
