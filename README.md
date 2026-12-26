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

Open [http://localhost:3000](http://localhost:3000) for the public landing page. Set a strong MEDIA_ACCESS_PASSWORD in .env.local to enter /room using the username memories. The room and media and Spotify APIs require this password. The privacy and terms pages are public.

Little Memories includes TigerOS, TigerTube, Tigerfy, and a dynamic pixel-art bedroom.

- Click the monitor to open TigerOS, or use the bedroom's Tigerfy, Weather and clock shortcuts.
- Tigerfy accepts audio files you own or are licensed to play. The local queue and optional track, album and playlist mood tags remain in the current page session. Playback continues when the app is closed or the bedroom is visible. Volume and atmosphere preferences are stored in the browser.
- Atmosphere Settings controls weather independently of the shared clock. Date and Time defaults to Asia/Singapore and supports real, running virtual and frozen time.
- Tigerfy includes an independently authenticated Spotify source using the official Web Playback SDK and supported Web API operations. Spotify is optional and requires developer credentials, Premium and eligible accounts. See [the Spotify Developer Policy](https://developer.spotify.com/policy) and [TigerOS setup](TIGEROS.md).
- Copy `.env.example` to `.env.local` if configuring the optional private Google Drive video provider. Do not put secrets in public environment variables.

For self-hosting, run `npm run build` then `npm run start` in a Node.js environment or existing Docker host. Use HTTPS and a private deployment. Separate authenticated website identities are still required before sharing private account data between users.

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
