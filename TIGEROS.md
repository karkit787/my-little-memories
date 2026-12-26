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
SPOTIFY_TOKEN_DIRECTORY=.spotify-sessions
```

6. Restart Little Memories with `npm run dev`, visit `http://127.0.0.1:3000`, open Tigerfy → Spotify → Connect Spotify. After consent the callback returns to Tigerfy. Select Enable browser playback, wait for the device to become ready, then choose a track or playlist. To use an existing Spotify Connect device, refresh the device list and select it. Playback requires explicit interaction; no device transfers or audio start automatically on page load.

### Authentication and deployment

The backend uses the official confidential-client Authorization Code flow. A random short-lived HttpOnly SameSite OAuth state cookie is compared with the callback state. The client secret stays on the server. Each browser receives a separate opaque random HttpOnly session cookie; its backend token file is encrypted using AES-256-GCM and bound to that session ID as authenticated data. The token records include expiry and are refreshed automatically on demand, including SDK token renewal. Concurrent refreshes for one session are serialized in the Node process. A callback rotates the session ID and removes the preceding token record. Disconnect deletes the encrypted record and clears the browser session; users may also revoke the application at [Spotify account apps](https://www.spotify.com/account/apps/).

The browser receives only the short-lived access token needed by the official SDK. The backend proxies a narrow set of library and playback operations and never returns the client secret or refresh token. Responses are private and non-cacheable. Mutations require the configured same-origin browser Origin. Private calls also require the current session fingerprint so an older tab cannot control a newly switched account. An upstream 401 refreshes once; 403, unavailable devices and rate limits are surfaced in the UI. The SDK loads on explicit request, remains mounted through TigerOS windows, and is destroyed on disconnect or page teardown. Full reloads restore authorisation, not uninterrupted audio. The SDK guide specifies streaming, private-profile and email scopes; the backend strips the email field from profile responses and does not store it.

For Docker or another self-host, persist `SPOTIFY_TOKEN_DIRECTORY` to a private writable volume outside the web root, restrict its access, provide the encryption key as a secret, and use HTTPS with the exact production callback URI. The default development directory is gitignored. Sessions expire after 90 days; expired encrypted records are removed on later status requests. Use one Node server instance for this file-backed session implementation. Do not publish the development site with shared authentication or expose token files. A real Little Memories login/identity system is still needed before production multi-user deployment; bind the token store to that authenticated user identity and implement per-user access control. Current sessions are isolated by browser cookie, and volume is stored per Spotify account in that browser. Use separate browser profiles/devices for the two users during development; a different browser needs its own initial authorisation.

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
3. Set DRIVE_IMAGE_FOLDER_ID to Images. Each immediate child folder becomes an album with a stable ID and book style. Set the video folder ID to the Videos folder within Little Memories (or any other intended video root). The provider recursively scans its child folders and uses their names as categories.
4. Set a strong, unique media access password. Use HTTPS when exposing the application beyond localhost. The public bedroom is available without authentication. Opening an album or unlocking TigerTube prompts for this password. The private album and video endpoints validate a signed HttpOnly session cookie, which lasts up to 30 days. Use Lock private memories in the About panel to clear the session. The server fails closed if the password is absent.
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
