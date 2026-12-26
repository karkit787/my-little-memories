import { connection } from 'next/server';
import { driveEnabled, serveDriveVideo, driveError, privateHeaders } from '@/data/driveMedia';

export async function GET(request: Request, { params }: { params: Promise<{id:string}> }) {
  await connection();
  if(!driveEnabled())return new Response(null,{status:404,headers:privateHeaders});
  try { return await serveDriveVideo(request,(await params).id); }
  catch (error) { return driveError(error); }
}
