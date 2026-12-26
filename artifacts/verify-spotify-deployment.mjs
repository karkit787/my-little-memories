import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

// Run after npm run build. All provider calls use fixtures; the separate Redis
// fixture survives both production Next.js processes and their restarts.
const base = 'http://127.0.0.1:3101';
const alternate = 'http://127.0.0.1:3103';
const env = { ...process.env, SPOTIFY_CLIENT_ID: 'fixture', SPOTIFY_CLIENT_SECRET: 'fixture',
  SPOTIFY_REDIRECT_URI: base+'/api/spotify/callback', SPOTIFY_TOKEN_ENCRYPTION_KEY: '11'.repeat(32),
  UPSTASH_REDIS_REST_URL: 'https://fixture-redis.example', UPSTASH_REDIS_REST_TOKEN: 'fixture-only',
  FIXTURE_SHARED_REDIS: '1', FIXTURE_READ_ONLY: '1', SPOTIFY_TOKEN_DIRECTORY: '.spotify-sessions',
  MEDIA_ACCESS_PASSWORD: 'fixture-only', DRIVE_IMAGE_FOLDER_ID: 'images', DRIVE_VIDEO_FOLDER_ID: 'videos',
  DRIVE_CLIENT_ID: 'fixture', DRIVE_CLIENT_SECRET: 'fixture', DRIVE_REFRESH_TOKEN: 'fixture' };
const children = [];
function start(args, overrides = {}) {
  const child = spawn(process.execPath, args, { env: { ...env, ...overrides }, stdio: 'inherit', windowsHide: true });
  children.push(child);
  return child;
}
async function stop(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const exited = once(child, 'exit');
  child.kill();
  await exited;
}
async function ready(url, child) {
  for (let attempt=0; attempt<80; attempt++) {
    if (child.exitCode !== null) throw Error('Fixture process exited');
    try { await fetch(url, { signal: AbortSignal.timeout(500) }); return; } catch {}
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  throw Error('Fixture did not start');
}
async function app(port, overrides) {
  const child = start(['--require','./artifacts/drive-fetch-fixture.cjs','node_modules/next/dist/bin/next','start','-p',String(port)],overrides);
  await ready(`http://127.0.0.1:${port}/api/spotify/status`,child);
  return child;
}
async function run(file) {
  const [code] = await once(start([file]),'exit');
  assert.equal(code,0);
}
async function status(host,cookie) {
  return (await fetch(host+'/api/spotify/status',{headers:{Cookie:cookie}})).json();
}
async function connect() {
  const startResponse=await fetch(base+'/api/spotify/connect',{method:'POST',headers:{Origin:base}});
  const state=new URL((await startResponse.json()).url).searchParams.get('state');
  const response=await fetch(base+'/api/spotify/callback?'+new URLSearchParams({state,code:'fixture-expired'}),{headers:{Cookie:startResponse.headers.get('set-cookie').split(';')[0]},redirect:'manual'});
  assert.equal(response.headers.get('location'),base+'/?spotify=connected');
  const cookie=response.headers.getSetCookie().find(value=>value.startsWith('lm_spotify_session='));
  assert(cookie.length<512);
  return cookie.split(';')[0];
}

try {
  const store=start(['artifacts/redis-fixture.cjs']);
  await ready('http://127.0.0.1:3199',store);
  let first=await app(3101);
  await app(3103);
  await run('artifacts/verify-spotify-routes.mjs');
  await run('artifacts/verify-spotify-media-auth.mjs');
  const cookie=await connect();
  const session=await status(base,cookie);
  const headers={Origin:base,Cookie:cookie,'X-LM-Spotify-Session':session.session};
  assert.equal((await status(alternate,cookie)).session,session.session);
  const renew=host=>fetch(host+'/api/spotify/token',{method:'POST',headers}).then(response=>response.json());
  const [one,two]=await Promise.all([renew(base),renew(alternate)]);
  assert.match(one.accessToken,/^fixture-renewed-/);
  assert.deepEqual(one,two);
  await stop(first);
  first=await app(3101);
  assert.equal((await status(base,cookie)).connected,true);
  assert.deepEqual(await renew(base),one);
  assert.equal((await fetch(alternate+'/api/spotify/disconnect',{method:'POST',headers})).status,200);
  assert.equal((await status(base,cookie)).connected,false);
  assert.equal((await status(base,cookie)).reason,'SESSION_INVALID_OR_EXPIRED');
  console.log('PASS read-only legacy directory, separate Next.js processes, concurrent renewal, restart restoration and cross-instance disconnect');

  const productionOrigin='https://example.test';
  await stop(first);
  await app(3101,{SPOTIFY_REDIRECT_URI:productionOrigin+'/api/spotify/callback'});
  const startResponse=await fetch(base+'/api/spotify/connect',{method:'POST',headers:{Origin:productionOrigin}});
  const stateCookie=startResponse.headers.get('set-cookie');
  assert.match(stateCookie,/; Secure/i);
  const state=new URL((await startResponse.json()).url).searchParams.get('state');
  const callback=await fetch(base+'/api/spotify/callback?'+new URLSearchParams({state,code:'fixture-success'}),{headers:{Cookie:stateCookie.split(';')[0]},redirect:'manual'});
  assert.equal(callback.headers.get('location'),productionOrigin+'/?spotify=connected');
  const secureCookie=callback.headers.getSetCookie().find(value=>value.startsWith('lm_spotify_session='));
  assert.match(secureCookie,/; Secure/i);
  assert.match(secureCookie,/; HttpOnly/i);
  assert.match(secureCookie,/; SameSite=lax/i);
  assert.match(secureCookie,/; Path=\/api\/spotify/i);
  assert(secureCookie.length<512);
  console.log('PASS HTTPS configuration produces Secure, HttpOnly, scoped and compact cookies');
} finally {
  for(const child of children.reverse())await stop(child);
}
