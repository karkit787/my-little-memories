import { authorizeMedia } from '@/data/privateAccess';
import { diagnostics, durableDrive, synchronize } from '@/data/driveSync';
import { driveEnabled, privateHeaders, driveError } from '@/data/driveMedia';
export async function POST(request: Request) {
  const denied=authorizeMedia(request);
  if(denied)return denied;
  if(request.headers.get('origin')!==new URL(request.url).origin)return new Response(null,{status:403});
  return run(true);
}
export const maxDuration = 300;

export async function GET(request: Request) {
  if(!process.env.CRON_SECRET || request.headers.get('authorization')!=='Bearer '+process.env.CRON_SECRET)return new Response(null,{status:401});
  return run(false);
}
async function run(force:boolean) {
  if(!driveEnabled() || !durableDrive())return Response.json({connection:'fallback'},{headers:privateHeaders});
  try {await synchronize(force);return Response.json(await diagnostics(),{headers:privateHeaders});}
  catch(error){return driveError(error);}
}
