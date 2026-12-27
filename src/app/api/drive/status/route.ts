import { authorizeMedia } from '@/data/privateAccess';
import { diagnostics, libraryVersion, durableDrive, synchronize } from '@/data/driveSync';
import { driveEnabled, privateHeaders, driveError } from '@/data/driveMedia';
export const maxDuration = 300;

export async function GET(request: Request) {
  const denied=authorizeMedia(request);
  if(denied)return denied;
  if(!driveEnabled() || !durableDrive())return Response.json({version:'',connection:'fallback'}, {headers:privateHeaders});
  try { await synchronize(false,true); return Response.json({...await (new URL(request.url).searchParams.has("diagnostics") ? diagnostics() : libraryVersion())}, {headers:privateHeaders}); }
  catch(error){return driveError(error);}
}



