import assert from 'node:assert/strict';
import { createCipheriv,createHash,randomBytes } from 'node:crypto';
import { mkdir,writeFile,rm } from 'node:fs/promises';
import { resolve } from 'node:path';
// Start the configured fixture server on 3101 with non-real credentials.
// This test never follows the Spotify authorization redirect or exchanges a code.
const base='http://127.0.0.1:3101';
const status=await (await fetch(base+'/api/spotify/status')).json();
assert.equal(status.configured,true);assert.equal(status.connected,false);
const wrong=await fetch(base+'/api/spotify/connect',{method:'POST',headers:{Origin:'https://invalid.example'}});
assert.equal(wrong.status,403);
const start=await fetch(base+'/api/spotify/connect',{method:'POST',headers:{Origin:base}});
assert.equal(start.status,200);
const cookie=start.headers.get('set-cookie');
assert(cookie?.includes('HttpOnly'));assert(cookie.includes('SameSite=lax'));assert(cookie.includes('Max-Age=600'));
const data=await start.json(),url=new URL(data.url);
assert.equal(url.origin,'https://accounts.spotify.com');
assert.equal(url.searchParams.get('redirect_uri'),base+'/api/spotify/callback');
assert(url.searchParams.get('scope').includes('streaming'));assert(!url.searchParams.has('client_secret'));
const state=url.searchParams.get('state');
assert(cookie.includes(state));
console.log('PASS configured OAuth URL, same-origin gate and HttpOnly state cookie');
const invalid=await fetch(base+'/api/spotify/callback?code=fixture&state=invalid',{headers:{Cookie:cookie.split(';')[0]},redirect:'manual'});
assert.equal(invalid.status,303);assert(invalid.headers.get('location').endsWith('?spotify=denied'));
assert(invalid.headers.get('set-cookie').includes('Max-Age=0'));
console.log('PASS invalid OAuth state refused before token exchange');
for(const endpoint of ['profile','playlists','saved','recent','playback','devices']){
  const response=await fetch(base+'/api/spotify/'+endpoint);
  assert.equal(response.status,401);assert(response.headers.get('cache-control').includes('no-store'));
}
const token=await fetch(base+'/api/spotify/token',{method:'POST',headers:{Origin:base}});
assert.equal(token.status,401);
const invalidSession=await fetch(base+'/api/spotify/status',{headers:{Cookie:'lm_spotify_session=../../secret'}});
assert.equal((await invalidSession.json()).connected,false);
console.log('PASS unauthenticated private routes and invalid session IDs rejected');
const disconnected=await fetch(base+'/api/spotify/disconnect',{method:'POST',headers:{Origin:base}});
assert.equal(disconnected.status,200);
assert(disconnected.headers.get('set-cookie').includes('Max-Age=0'));
console.log('PASS disconnect clears session cookie');
const directory=resolve('artifacts/spotify-route-fixture');
await mkdir(directory,{recursive:true});
const stored=[];
async function provision(label){
  const id=randomBytes(32).toString('base64url'),iv=randomBytes(12);
  const cipher=createCipheriv('aes-256-gcm',Buffer.from('11'.repeat(32),'hex'),iv);
  cipher.setAAD(Buffer.from(id));
  const data={accessToken:'fixture-access-'+label,refreshToken:'fixture-refresh-'+label,expiresAt:Date.now()+600000,sessionExpiresAt:Date.now()+600000,scope:'streaming'};
  const content=Buffer.concat([cipher.update(JSON.stringify(data)),cipher.final()]);
  const file=resolve(directory,createHash('sha256').update(id).digest('hex')+'.enc');
  await writeFile(file,Buffer.concat([iv,cipher.getAuthTag(),content]),{flag:'wx'});
  stored.push(file);return 'lm_spotify_session='+id;
}
try{
  const a=await provision('a'),b=await provision('b');
  const markerFor=async cookie=>(await (await fetch(base+'/api/spotify/status',{headers:{Cookie:cookie}})).json()).session;
  const markerA=await markerFor(a),markerB=await markerFor(b);
  const tokenFor=async(cookie,marker)=>(await fetch(base+'/api/spotify/token',{method:'POST',headers:{Origin:base,Cookie:cookie,'X-LM-Spotify-Session':marker}})).json();
  assert.deepEqual(await tokenFor(a,markerA),{accessToken:'fixture-access-a'});
  assert.deepEqual(await tokenFor(b,markerB),{accessToken:'fixture-access-b'});
  assert.equal((await fetch(base+'/api/spotify/token',{method:'POST',headers:{Origin:base,Cookie:b,'X-LM-Spotify-Session':markerA}})).status,409);
  await fetch(base+'/api/spotify/disconnect',{method:'POST',headers:{Origin:base,Cookie:a,'X-LM-Spotify-Session':markerA}});
  const aStatus=await (await fetch(base+'/api/spotify/status',{headers:{Cookie:a}})).json();
  const bStatus=await (await fetch(base+'/api/spotify/status',{headers:{Cookie:b}})).json();
  assert.equal(aStatus.connected,false);assert.equal(bStatus.connected,true);
  assert.deepEqual(await tokenFor(b,markerB),{accessToken:'fixture-access-b'});
  console.log('PASS separate browser cookies receive separate short-lived tokens and isolated disconnect');
}finally{for(const file of stored)await rm(file,{force:true});}
