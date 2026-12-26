This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) to explore the bedroom. Set a strong MEDIA_ACCESS_PASSWORD in .env.local to unlock private albums and videos. A signed HttpOnly session cookie remembers media access for up to 30 days. Spotify uses its own authorisation. The About panel, privacy policy and terms are public.

Little Memories includes TigerOS, TigerTube, Tigerfy, and a dynamic pixel-art bedroom.

- Click the monitor to open TigerOS, or use the bedroom's Tigerfy, Weather and clock shortcuts.
- Tigerfy accepts audio files you own or are licensed to play. The local queue and optional track, album and playlist mood tags remain in the current page session. Playback continues when the app is closed or the bedroom is visible. Volume and atmosphere preferences are stored in the browser.
- Atmosphere Settings controls weather independently of the shared clock. Date and Time defaults to Asia/Singapore and supports real, running virtual and frozen time.
- Tigerfy includes an independently authenticated Spotify source using the official Web Playback SDK and supported Web API operations. Spotify is optional and requires developer credentials, Premium and eligible accounts. See [the Spotify Developer Policy](https://developer.spotify.com/policy) and [TigerOS setup](TIGEROS.md).
- Copy `.env.example` to `.env.local` if configuring the optional private Google Drive photo and video provider. Do not put secrets in public environment variables.

For self-hosting, run `npm run build` then `npm run start` in a Node.js environment or existing Docker host. Use HTTPS and set a strong shared media password. The bedroom and legal pages are public, while private media endpoints require a valid session. Spotify sessions remain independently authorised per browser.

## Spotify sessions on Vercel

Spotify now persists AES-256-GCM encrypted token records in a dedicated single-region Upstash Redis database. The browser retains an opaque HttpOnly session cookie. This addresses the confirmed `SESSION_DIRECTORY_READ_ONLY` callback failure on Vercel. The previous file storage was identical before and after the Google Drive integration; the earlier deployment's actual environment and session history are unavailable.

Create a [free Upstash Redis database](https://console.upstash.com/) and configure `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` alongside the existing Spotify environment variables in Vercel Production and `.env.local` (for local Spotify use). Remove `SPOTIFY_TOKEN_DIRECTORY`, keep the encryption key stable, use the exact registered callback URI, and reconnect each browser once after deployment. The Redis Free plan currently includes 500,000 commands/month; check usage and avoid paid upgrades. See [TigerOS setup and migration details](TIGEROS.md#persistent-session-setup-vercel-and-localhost), including concurrency and revocation limitations. Google Drive credentials are separate.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Google Drive libraries

Set DRIVE_CLIENT_ID, DRIVE_CLIENT_SECRET, DRIVE_REFRESH_TOKEN, DRIVE_IMAGE_FOLDER_ID, DRIVE_VIDEO_FOLDER_ID and MEDIA_ACCESS_PASSWORD in .env.local and the Vercel project environment. Use a refresh token granted drive.readonly access. Images contains immediate album folders; Videos contains videos and optional category folders. Open Albums or TigerTube and unlock with the shared password. Refresh library rescans Drive; metadata expires after five minutes. Albums beyond six appear on additional shelf pages. See TIGEROS.md for details.
