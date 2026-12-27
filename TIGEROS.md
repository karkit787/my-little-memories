# TigerOS and TigerTube

Run `npm install` and `npm run dev` to use Little Memories locally. Click the computer monitor in the bedroom (or focus the canvas and press Enter). The production commands are `npm run build` and `npm run start`.

TigerOS keeps the bedroom mounted. Its window positions, sizes, browser tabs and open applications survive leaving and re-entering the computer during the current page session. Video favourites, playback positions, recent history and named playlists persist in the browser's local storage and are shared between TigerNet and the desktop TigerTube app.

## Tigerfy and Spotify

Tigerfy's local provider uses a single browser audio element mounted above the bedroom and desktop. Choose user-owned or licensed audio files, then start playback explicitly. Files remain in the browser session and are never uploaded. Track title, artist and album can be edited; optional local mood tags resolve from track, album, then playlist.

Tigerfy now has a separate Spotify tab with an authenticated library, the official [Web Playback SDK](https://developer.spotify.com/documentation/web-playback-sdk), Spotify Connect device selection, playback commands and the global mini-player. Spotify content is not used by the weather, clock, virtual companion or local mood-tag module. Local music and personal videos pause Spotify playback initiated in Tigerfy before switching sources. Spotify artwork is displayed directly and linked back to Spotify. An official Embed fallback is available when disconnected; it does not promise full-track playback or persistent playback outside the window.

### Spotify Developer Dashboard setup

1. Sign in at the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard) and create one personal app. Enable Web API and Web Playback SDK if the dashboard offers those choices. Accurately describe the independent, non-commercial music player and its use within a personal multimedia site.
2. In the app settings, register the exact callback URI. Use `http://127.0.0.1:3000/api/spotify/callback` locally. Spotify rejects `localhost` redirect URIs. For a hosted site use `https://your-domain.example/api/spotify/callback` and visit the exact corresponding origin. See [Redirect URIs](https://developer.spotify.com/documentation/web-api/concepts/redirect_uri).
3. Copy the client ID and client secret from the dashboard into your private `.env.local` file. Generate the encryption key with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Keep the key stable and private.
4. In User Management, add your girlfriend's Spotify account to the app allowlist. Each person signs into Spotify through its own official OAuth page. The app owner and each user who streams or controls playback need Spotify Premium. Spotify's December 2026 documentation calls the former Development Mode the Personal tier and currently lists the owner plus up to five added users; check the actual dashboard for the applicable account quota. [Access tiers](https://developer.spotify.com/personal/documentation/web-api/concepts/access-tiers) · [User Management](https://developer.spotify.com/personal/documentation/web-api/concepts/user-management).
5. Configure the server:

```dotenv
SPOTIFY_CLIENT_ID=
SPOTIFY_CLIENT_SECRET=
SPOTIFY_REDIRECT_URI=http://127.0.0.1:3000/api/spotify/callback
SPOTIFY_TOKEN_ENCRYPTION_KEY=
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
```

6. Restart Little Memories with `npm run dev`, visit `http://127.0.0.1:3000`, open Tigerfy → Spotify → Connect Spotify. After consent the callback returns to Tigerfy, automatically prepares browser playback and selects Little Memories as the listening device. Wait for the device to become ready, then choose a track or playlist. To use an existing Spotify Connect device, refresh the device list and select it. Playback requires explicit interaction; device transfers and audio start when requested by the listener.

### Authentication and deployment

The backend uses the official confidential-client Authorization Code flow. A random short-lived HttpOnly SameSite OAuth state cookie is compared with the callback state. The client secret stays on the server. Each browser receives a separate opaque random HttpOnly session cookie; its Redis token record is encrypted using AES-256-GCM and bound to that session ID as authenticated data. Each write uses a fresh nonce. The token records include expiry and are refreshed automatically on demand, including SDK token renewal. A Redis lease and atomic version checks coordinate refreshes across server instances, prevent stale writes and prevent a disconnected record from being recreated. A callback rotates the session ID and removes the preceding token record. Disconnect deletes the encrypted record and clears the browser session; users may also revoke the application at [Spotify account apps](https://www.spotify.com/account/apps/).

The browser receives only the short-lived access token needed by the official SDK. The backend proxies a narrow set of library and playback operations and never returns the client secret or refresh token. Responses are private and non-cacheable. Mutations require the configured same-origin browser Origin. Private calls also require the current session fingerprint so an older tab cannot control a newly switched account. An upstream 401 refreshes once; 403, unavailable devices and rate limits are surfaced in the UI. The SDK loads automatically when a Spotify connection is restored, remains mounted through TigerOS windows, and is destroyed on disconnect or page teardown. Full reloads restore authorisation and prepare the browser device for the next playback request. The SDK guide specifies streaming, private-profile and email scopes; the backend strips the email field from profile responses and does not store it.

### Persistent session setup (Vercel and localhost)

1. Create a dedicated single-region Redis database in the [Upstash Console](https://console.upstash.com/). Select the Free plan, choose a region near the Vercel function, and leave paid upgrades disabled. Use a single region so reads and atomic refresh writes share the same authoritative store. The [published free tier](https://upstash.com/pricing/redis) includes 500,000 commands per month at $0. Check usage in the console.
2. Copy the HTTPS REST URL and standard REST token (read/write) into `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in Vercel Project Settings → Environment Variables → Production. Keep them server-side. Set the same names in `.env.local` for local Spotify use. Local and production browser sessions have independent random keys even when sharing the database.
3. Retain the existing Spotify client ID, client secret, and 64-character hex encryption key. Production `SPOTIFY_REDIRECT_URI` must be `https://kk-little-memories.vercel.app/api/spotify/callback` and must match the Spotify dashboard. Locally use the loopback URI above. Remove the obsolete `SPOTIFY_TOKEN_DIRECTORY` variable from both environments. Existing encrypted local files are unused; reconnect each browser once after deployment.
4. Redeploy manually and open Tigerfy → Spotify. Sign in separately on each browser. Unlock private memories to view Configuration diagnostics, which reports environment-variable presence without values. The Spotify panel also displays predefined safe codes for callback failures, invalid sessions, renewal and persistence errors even without media access.

Sessions expire after 90 days with Redis TTLs; keep the database and encryption key stable across deployments. A lost Redis connection or exhausted free quota temporarily prevents session operations. Upstash [may delete free databases after about 30 days of inactivity](https://upstash.com/docs/redis/help/faq), in which case restore or recreate the database and reconnect if necessary. Avoid adding a payment method if you want to remain on the Free plan. A stolen opaque session cookie can be replayed until the record expires or is deleted; disconnect removes the record, and Spotify account revocation can invalidate the underlying credentials. Already issued short-lived SDK tokens may remain usable until Spotify expires them. Session reads use primary-routed Lua EVAL, which avoids accepting a lagging read replica after logout. Upstash replication and failover remain subject to the service's [consistency limitations](https://upstash.com/docs/redis/features/consistency). A 60-second lease outlasts the bounded token request and storage calls, and a stale worker cannot overwrite a newer record. If a worker crashes or loses its response after Spotify rotates a refresh token but before Redis commits it, the provider and database cannot be updated atomically; the affected browser may need to reconnect. Google Drive authorization remains independent. Each browser has its own session; a different browser needs its own initial authorization.

### Historical production failure and storage choice

The production diagnostic `SESSION_DIRECTORY_READ_ONLY` established that the previous token exchange completed but directory creation failed. Vercel Node functions have a read-only deployment filesystem and temporary instance-local `/tmp` storage. The previous code resolved `SPOTIFY_TOKEN_DIRECTORY` relative to the working directory (default `.spotify-sessions`), wrote encrypted files after consent and again on refresh, and restored sessions only if a file was readable. Git commits `9ade194` and `f4573bf` have identical Spotify storage and callback code; there is no Git evidence of a Drive-induced regression. The prior working deployment's actual environment values and runtime logs are unavailable. A prior temporary path or already-restored session with an unexpired access token could explain earlier playback; a running SDK can continue with its issued token. Confirm using the previous deployment's environment snapshot, resolved storage path, callback/status/refresh logs and timeline of browser connections. No historical configuration was changed during migration.

Encrypted stateless cookies would remove infrastructure but could exceed the usual 4 KB cookie limit with variable-length provider tokens, and concurrent serverless refreshes could rotate credentials independently and overwrite each other's cookies. A stolen encrypted cookie would also remain replayable after local logout without server-side revocation state. Redis retains encrypted credentials server-side and the browser carries only the existing 43-character session ID. See [Vercel runtime filesystem](https://vercel.com/docs/functions/runtimes), [HTTP cookie limits](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies) and [Spotify refresh token behaviour](https://developer.spotify.com/personal/documentation/web-api/concepts/refresh-tokens).

### Verification

Run `node artifacts/verify-spotify-session.cjs`, `npm run build`, then `node artifacts/verify-spotify-deployment.mjs`. The latter runs two production Next.js instances against a separate simulated Redis service, simulates a read-only legacy directory, restarts one instance, and checks authorization, refresh rotation, concurrent requests, disconnect, production cookie attributes and independent Drive authorization. These tests use fixture credentials and do not contact Spotify or Upstash. After Vercel deployment, connect both accounts in separate browsers, confirm playlists and playback, reload each page, and check that disconnecting one browser leaves the other connected. Actual Spotify and Upstash production requests require your configured accounts.

### Scope and limitations

The official [Spotify Developer Policy](https://developer.spotify.com/policy) permits personal authenticated playback subject to its terms, Premium and access limits. Section III restricts games, combining Spotify with other services, synchronizing recordings to visual media, and overlapping audio. Tigerfy is designed as an independent personal music player, with no game mechanics, Spotify-driven animations, audiovisual synchronization, content extraction, rebroadcast or cross-service mixes. This is not a guarantee that Spotify has approved the particular combined website; review the use case with Spotify if its terms or dashboard require approval. If Spotify rejects this use, disable the SDK configuration and use permitted Embeds. [Embed documentation](https://developer.spotify.com/documentation/embeds).

The library uses current Personal endpoints, including `/playlists/{id}/items` and ten-results-per-page track search, with pagination for playlists and saved tracks. Device capabilities, track restrictions, account tier and rate limits determine what can play. Browser DRM/SDK support and privacy extensions can prevent initialization. iOS Safari requires a user gesture for transfer/play and may ignore software volume or suspend background playback. No Spotify credentials were available during development; neither live OAuth nor real Spotify streaming has been verified.

## Environment

Date and Time controls the global clock (Asia/Singapore by default). Atmosphere Settings changes weather, intensity, mood, lighting, transition duration and motion without changing the clock. Lightning is disabled by default. The canvas clips procedural outdoor layers to the window aperture. The bedroom renderer pauses while TigerOS is visible, without pausing the global local audio element. Presets and clock preferences are stored in local storage.

## Demo media

The four example records deliberately share one five-second local CC0 clip, the [MDN flower sample](https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4). They are labelled as demos and contain fictional metadata. The sample is served locally for offline playback and seeking.

## Private Google Drive library

The default provider is mock media. To switch to a real library, configure these server-side environment variables:

```dotenv
DRIVE_IMAGE_FOLDER_ID=
DRIVE_VIDEO_FOLDER_ID=
DRIVE_CLIENT_ID=
DRIVE_CLIENT_SECRET=
DRIVE_REFRESH_TOKEN=
MEDIA_ACCESS_PASSWORD=
```

1. Enable the Google Drive API in your Google Cloud project and configure an OAuth client.
2. Obtain a refresh token through Google's OAuth consent flow with the `https://www.googleapis.com/auth/drive.readonly` scope. Use an account that has access to the intended Images and Videos folders.
3. Set DRIVE_IMAGE_FOLDER_ID to Images. Each immediate child folder becomes an album with a stable ID and book style. Nested folders become chapters accessible through the same scrapbook from TigerOS Albums and the bedroom. Edit Drive file descriptions for captions and folder descriptions for introductions. See the README for managing the library. Set the video folder ID to the Videos folder within Little Memories (or any other intended video root). The provider recursively scans its child folders and uses their names as categories.
4. Set a strong, unique media access password. Use HTTPS when exposing the application beyond localhost. The bedroom, albums and TigerTube are available to visitors. Configuration diagnostics and administrative synchronisation validate a signed HttpOnly session cookie, which lasts up to 30 days. Use Lock configuration diagnostics in the About panel to clear the session. These protected endpoints fail closed if the password is absent.
5. Restart the application and open Albums or TigerTube. Configure the same environment variables in Vercel and redeploy once to apply them. Refresh library triggers a fresh scan; ordinary requests refresh the server's metadata after five minutes.

Credentials stay on the server. File IDs are checked against the recursively discovered video library, and the server forwards a single valid HTTP Range request to Drive's blob download endpoint. The response stream is passed directly to the client. Thumbnails are streamed on demand from Google-hosted thumbnail URLs. Photo originals are streamed on demand in the lightbox. Metadata is also cached in server process memory. The metadata caches are rebuilt on demand after a restart. No entire video files are downloaded into server memory or stored locally.

The bookshelf displays six books per page with navigation for larger libraries. The bedroom and TigerOS Albums share the same metadata provider. Partial Drive configuration or API failures show an error. All Drive settings must be blank to enable labelled demo media. No redeployment is needed for subsequent Drive uploads or folder changes.

On Vercel Hobby with Fluid compute, streamed responses are exempt from the 4.5 MB buffered response limit, but a request can run for at most 300 seconds. Long or slow video transfers can time out, and repeated playback or seeking consumes transfer allowance. Large metadata listings can also exceed the buffered response limit. See https://vercel.com/docs/functions/limitations and https://vercel.com/docs/plans/hobby. Production streaming still needs a live deployment test.

Drive playback depends on the original codec and browser support. Unsupported formats display a friendly playback error. The app does not transcode video. User preferences are browser-local, with no cross-device database sync. Drive integration requires real credentials and has not been tested against a private account.

References: [Drive file discovery](https://developers.google.com/workspace/drive/api/guides/search-files), [download and streaming](https://developers.google.com/workspace/drive/api/guides/manage-downloads), [OAuth server-side authorization](https://developers.google.com/identity/protocols/oauth2/web-server).

## Verification

Browser screenshots are in `artifacts/tigeros-verification`. The browser automation script `artifacts/verify-tigeros.mjs` uses an existing Chromium DevTools endpoint on port 9333 and the app on port 3100.

The atmosphere verification screenshots are in `artifacts/atmosphere-verification`. Run `node artifacts/verify-atmosphere.mjs` with the same browser endpoint and app, or `node artifacts/verify-environment-engine.cjs` for deterministic weather transitions, local mood precedence and all four navigation jumps on desktop and mobile.

Spotify verification screenshots are in `artifacts/spotify-verification`. The connected screenshots are explicitly labelled simulated; they use a browser-only fixture SDK and API, without Spotify network playback. Run `node artifacts/verify-spotify-session.cjs` for encrypted storage, token refresh, account isolation and revoked-token tests. Run `node artifacts/verify-spotify-browser.mjs` with the browser endpoint and an unconfigured app on port 3100. The route verification script uses a separate port 3101 server with intentionally non-real credentials and a temporary fixture directory, and never follows the authorization URL to Spotify.

## Drive synchronisation diagnostics

The configuration diagnostics panel includes Google Drive synchronisation details and Sync Now. Unlock configuration diagnostics using the existing shared password. Current media visitor access and Spotify login remain independent. The shared Drive index lives in Upstash Redis and stores metadata only. The browser checks its version every 20 seconds while authenticated and visible, and refreshes changed metadata without recreating the room or player. Returning to a visible tab triggers revalidation. Visitors retain five-minute fallback refreshes.

Set DRIVE_WEBHOOK_URL to the production HTTPS /api/drive/webhook endpoint and CRON_SECRET to a random server-side secret. The daily Vercel Hobby cron is configured in vercel.json. The worker registers and renews six-day Google Drive change channels, drains paginated changes, and reconciles the full library daily. Pending signals and cursor updates persist across invocations. Sync Now requests a full reconciliation. Check the last successful sync, webhook expiration, pending state, counts and safe error message when troubleshooting. The existing Drive OAuth and Spotify Redis settings remain required. See README.md for free-tier limits and recovery details.
