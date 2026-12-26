import { connection } from 'next/server';
import { MOCK_VIDEOS } from '@/data/videoLibrary';
import { authorizeMedia, driveEnabled, driveLibrary } from '@/data/driveMedia';

export async function GET(request: Request) {
  await connection();
  if(!driveEnabled())return Response.json(MOCK_VIDEOS,{headers:{'Cache-Control':'no-store'}});
  const denied=authorizeMedia(request);if(denied)return denied;
  try {
    const entries=await driveLibrary(new URL(request.url).searchParams.has('refresh'));
    return Response.json(entries.map(entry=>entry.video),{headers:{'Cache-Control':'private, no-store'}});
  } catch { return Response.json({error:'Private library unavailable'},{status:503}); }
}
