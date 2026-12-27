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

Open [http://localhost:3000](http://localhost:3000) to explore the bedroom. Set a strong MEDIA_ACCESS_PASSWORD in .env.local to unlock configuration diagnostics. A signed HttpOnly session cookie remembers media access for up to 30 days. Spotify uses its own authorisation. The About panel, privacy policy and terms are public.

Little Memories includes TigerOS, TigerTube, Tigerfy, and a dynamic pixel-art bedroom.

- Click the monitor to open TigerOS, or use the bedroom's Tigerfy, Weather and clock shortcuts.
- Tigerfy accepts audio files you own or are licensed to play. The local queue and optional track, album and playlist mood tags remain in the current page session. Playback continues when the app is closed or the bedroom is visible. Volume and atmosphere preferences are stored in the browser.
- Atmosphere Settings controls weather independently of the shared clock. Date and Time defaults to Asia/Singapore and supports real, running virtual and frozen time.
- Tigerfy includes an independently authenticated Spotify source using the official Web Playback SDK and supported Web API operations. Spotify is optional and requires developer credentials, Premium and eligible accounts. See [the Spotify Developer Policy](https://developer.spotify.com/policy) and [TigerOS setup](TIGEROS.md).
- Copy `.env.example` to `.env.local` if configuring the optional private Google Drive photo and video provider. Do not put secrets in public environment variables.

For self-hosting, run `npm run build` then `npm run start` in a Node.js environment or existing Docker host. Use HTTPS and set a strong shared media password. The bedroom, albums, videos and legal pages are public. Configuration diagnostics and administrative synchronisation require a valid session. Spotify sessions remain independently authorised per browser.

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

Set DRIVE_CLIENT_ID, DRIVE_CLIENT_SECRET, DRIVE_REFRESH_TOKEN, DRIVE_IMAGE_FOLDER_ID, DRIVE_VIDEO_FOLDER_ID and MEDIA_ACCESS_PASSWORD in .env.local and the Vercel project environment. Use a refresh token granted drive.readonly access. Images contains top-level album folders, each of which can contain photos and nested chapter folders at any depth. Videos contains videos and optional category folders. Open Albums or TigerTube to browse the configured library. The shared password unlocks configuration diagnostics. Refresh library reconciles Drive; the shared index updates through change notifications and periodic reconciliation. Albums beyond six appear on additional shelf pages. See TIGEROS.md for details.

### Manage your scrapbook in Google Drive

- Create a folder directly inside Images to add a physical book. Create folders inside that book to add chapters, including further nested chapters.
- Select a photo or folder in Drive, open File information > Details, and edit its Description. Photo descriptions become captions and folder descriptions become album introductions. Blank photo descriptions hide the caption. Line breaks, Chinese text and emojis are supported.
- Upload, rename, move or delete folders and photographs in Drive. Books and chapters retain their folder IDs when renamed or moved. Direct photographs appear on the current album's pages, and chapter cards show recursive photo counts.
- Covers use the first available thumbnail in capture-date and file-ID order, preferring direct photographs and then child albums in folder-ID order. A decorative cover appears when thumbnails are unavailable.
- Photo dates use capture metadata when present, then the Drive creation date. Refresh library requests an immediate reconciliation. Automatic updates use the existing change feed and periodic refresh.

## Google Drive synchronisation

The Images and Videos providers share a durable metadata snapshot in the existing Upstash Redis database, under a Drive-specific namespace derived from the configured root IDs. Spotify sessions retain their separate encrypted namespace. The snapshot contains file metadata, parent IDs, the change cursor and a content version. Media bytes remain in Drive. A Redis lease and atomic Lua commit prevent concurrent workers from publishing an older cursor. Incremental changes are paginated, and new or moved-in folders are traversed once. A full reconciliation runs daily or on explicit refresh; invalid cursors also trigger a fresh snapshot.

Configure the existing Upstash REST URL and token alongside the existing Drive OAuth variables. Set DRIVE_WEBHOOK_URL to the canonical production HTTPS URL ending in /api/drive/webhook and CRON_SECRET to a strong random value. Keep both server-side. The initial library request or Sync Now registers a six-day changes.watch channel, and the worker renews it two days before expiration. The webhook validates channel identifiers and verification tokens, durably marks pending work and uses Next.js after() to attempt processing. The pending signal survives an interrupted invocation. A daily Vercel Cron invokes /api/drive/sync; authenticated visible browsers check the version every 20 seconds and also help drain pending changes. Visitors retain the existing five-minute refresh behaviour. The worker checks the changes feed at least every five minutes while requests continue.

Vercel Hobby Cron supports daily execution, with timing within the scheduled hour. See https://vercel.com/docs/schedules/cron-jobs and https://developers.google.com/workspace/drive/api/guides/push. Typical changes arrive within a few seconds to 20â€“30 seconds for an authenticated visible browser, with longer delays possible during rate limits, cold starts or missed notifications. With no active browser, a failed webhook attempt can wait until the next daily job. No additional paid service is required. Upstash free-tier request, storage and command payload limits apply; the current metadata snapshot is intended for a personal-sized library. If the snapshot outgrows the Redis value or request limit, partition the index before increasing library size.

Open TigerOS configuration diagnostics and select Sync Now to recover from a missed notification or stale snapshot. Check the webhook expiration, pending status and last successful sync. If registration fails, verify the exact public HTTPS endpoint, deployment protection settings and the read-only Drive OAuth grant. If Redis is unavailable, retry after storage recovers; Drive failures retain the last committed metadata. With no Redis configuration, the previous five-minute in-memory discovery remains available. Every media stream checks current Drive ancestry, including the requested album, so removed or moved-out files fail closed. Current visitor access to library content is preserved; the sync status and administrative controls require the existing diagnostic session.

Run node artifacts/verify-drive-sync.cjs for isolated sync fixtures, and npm run build for the production build.

## Isometric room layout

The isometric renderer uses a 235 × 225 room-local floor plan in `src/engine/world.ts`, with two open foreground edges and perpendicular walls at room X = 0 and depth = 0. The window and two bookshelves occupy the depth-zero wall, with the wardrobe beside them. The standing desk and door occupy the X-zero wall. The chair faces the desk and the fan stands between the shelves and wardrobe.

The front renderer retains its established geometry. The shared Tiger navigation graph, current surface and jump state are mapped to physical isometric anchors by `roomPoint` and `tigerRoomPoint`. The isometric floor walking rectangle occupies the open aisle, and jumps interpolate the mapped endpoints. Both renderers share the same frame loop, atmosphere controller, album data and application providers.

To verify the diorama on a local Chromium debugging session, run `node artifacts/verify-isometric-diorama.mjs` with the app on port 3100 and DevTools on port 9333.

The isometric artwork is rendered at 520 x 400 logical pixels with nearest-neighbour CSS scaling. Static architectural surfaces and emissive light textures are cached in detached canvases. `src/engine/sprites/isometric.ts` defines the perspective-specific Tiger poses, directional frames and plant pixels. Album spine artwork is regenerated from the shared album metadata and painted onto the projected book faces. On narrow portrait screens, Zoom room enlarges the diorama and enables horizontal panning; Fit room restores the full composition.

Artwork verification: `node artifacts/verify-isometric-assets.cjs` checks sprite grids and traversal anchors. The browser verification script `node artifacts/verify-isometric-artwork.mjs` captures daytime, night, rain, mobile and front-view screenshots and checks the interaction paths.

The isometric room surfaces in `src/engine/world.ts` use furniture-local coordinates and world-space elevations. Two shelf compartments share the original front-view proportions; books retain their album IDs and are anchored inside their supporting planes. The desk, riser, accessories and swivelled chair use the same surface transform. `src/engine/isometricDepth.ts` orders projected spatial components using disjoint world bounds and explicit assembly dependencies; foreground opaque faces contribute interaction occlusion masks.

For development diagnostics, open the isometric perspective with `?debug=1` or press D. Add `&spatial=surfaces`, `&spatial=depth`, `&spatial=navigation` or `&spatial=interactions` to isolate a diagnostic layer. Attachment bases, shelf elevations, component bounds, navigation surfaces, Tiger's paw anchor and hit polygons can be inspected independently. Debug overlays and diagnostic datasets are disabled in production.

Run `node artifacts/verify-isometric-assets.cjs` for support-plane and depth-order checks, and `node artifacts/verify-isometric-parity.mjs` against the development server on port 3100 and Chromium DevTools on port 9333 for matched-view and traversal screenshots.


### Pixel-art pipeline

The front view retains its 400 x 225 canvas, original palette-indexed sprites, integer rectangles and wood-grain patterns. The earlier 780 x 600 isometric artwork relied on Canvas path coverage and transformed textures, so disabling image smoothing did not remove the soft vector edges.

The isometric scene now uses a 520 x 400 native grid, approximately one logical pixel per room unit. `src/engine/pixelArt.ts` implements pixel-centre scanline fills, Bresenham lines, integer ellipses, and inverse-sampled projected textures. Walls and walnut tiles use the original shared palette. Furniture components are baked into tightly cropped, reusable transparent sprite textures, including separate chair layers and animated monitor and fan frames. Opaque pixel spans from those textures participate in interaction occlusion. Dynamic books retain their generated spine art, and the keyboard, mouse, laptop, PC and Tiger have dedicated palette-indexed grids.

Open `/dev/artwork` on a development server for native and enlarged side-by-side previews of the original and isometric desk, chair, bookshelf, album, Tiger and floor. The route returns 404 in production. `node artifacts/verify-pixel-raster.cjs` checks the native raster, palette and sprite transparency. With Chromium DevTools on port 9333, `node artifacts/verify-pixel-art-showcase.mjs` captures the six comparisons and checks their alpha levels, while `node artifacts/verify-pixel-art-room.mjs` checks matched clear-day, rainy and night room captures and the existing traversal and interaction paths.
