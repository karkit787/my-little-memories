import { connection } from 'next/server';
import { driveEnabled, serveDriveVideo } from '@/data/driveMedia';

export async function GET(request: Request, { params }: { params: Promise<{id:string}> }) {
  await connection();
  if(!driveEnabled())return new Response(null,{status:404});
  try { return await serveDriveVideo(request,(await params).id); }
  catch { return new Response('Video unavailable',{status:503}); }
}
