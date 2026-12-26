import { connection } from 'next/server';
import { authorizeMedia } from '@/data/privateAccess';

const variables = {
  Spotify: ['SPOTIFY_CLIENT_ID', 'SPOTIFY_CLIENT_SECRET', 'SPOTIFY_REDIRECT_URI', 'SPOTIFY_TOKEN_ENCRYPTION_KEY', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN'],
  'Google Drive': ['DRIVE_VIDEO_FOLDER_ID', 'DRIVE_IMAGE_FOLDER_ID', 'DRIVE_CLIENT_ID', 'DRIVE_CLIENT_SECRET', 'DRIVE_REFRESH_TOKEN'],
  'Private media': ['MEDIA_ACCESS_PASSWORD'],
};

export async function GET(request: Request) {
  await connection();
  const denied = authorizeMedia(request);
  if (denied) return denied;
  const groups = Object.entries(variables).map(([name, keys]) => ({
    name,
    variables: keys.map(key => ({ name: key, configured: Boolean(process.env[key]?.trim()) })),
  }));
  return Response.json(groups, { headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
}
