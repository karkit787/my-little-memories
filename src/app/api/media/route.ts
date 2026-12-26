import { connection } from 'next/server';
import { MOCK_VIDEOS } from '@/data/videoLibrary';
import { driveEnabled, driveLibrary } from '@/data/driveMedia';
import { authorizeMedia } from '@/data/privateAccess';

export async function GET(request: Request) {
  await connection();
  const denied=authorizeMedia(request);if(denied)return denied;
  if(!driveEnabled())return Response.json(MOCK_VIDEOS,{headers:{'Cache-Control':'private, no-store'}});
  try {
    const entries=await driveLibrary(new URL(request.url).searchParams.has('refresh'));
    return Response.json(entries.map(entry=>entry.video),{headers:{'Cache-Control':'private, no-store'}});
  } catch { return Response.json({error:'Private library unavailable'},{status:503}); }
}
