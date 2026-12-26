import { connection } from 'next/server';
import { authorizeMedia } from '@/data/privateAccess';
import { driveEnabled, serveDriveVideo, driveError, privateHeaders } from '@/data/driveMedia';

export async function GET(request: Request, { params }: { params: Promise<{id:string}> }) {
  await connection();
  const denied=authorizeMedia(request);if(denied)return denied;
  if(!driveEnabled())return new Response(null,{status:404,headers:privateHeaders});
  try { return await serveDriveVideo(request,(await params).id); }
  catch (error) { return driveError(error); }
}
