import { connection } from 'next/server';
import { MOCK_VIDEOS } from '@/data/videoLibrary';
import { driveEnabled, driveLibrary, driveError } from '@/data/driveMedia';

export const maxDuration = 300;

export async function GET(request: Request) {
  await connection();
  if(!driveEnabled())return Response.json(MOCK_VIDEOS,{headers:{'Cache-Control':'private, no-store'}});
  try {
    const entries=await driveLibrary(new URL(request.url).searchParams.has('refresh'));
    return Response.json(entries.map(entry=>entry.video),{headers:{'Cache-Control':'private, no-store'}});
  } catch (error) { return driveError(error); }
}
