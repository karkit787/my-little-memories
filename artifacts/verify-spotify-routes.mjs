import assert from 'node:assert/strict';
// Start the configured fixture server on 3101 with non-real credentials.
// The fixture simulates token exchange without contacting Spotify.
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
assert.equal(invalid.status,303);assert(invalid.headers.get('location').endsWith('?spotify=denied&reason=OAUTH_STATE_INVALID'));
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
const stored=[];
async function provision(label){
  const start=await fetch(base+'/api/spotify/connect',{method:'POST',headers:{Origin:base}});
  const state=new URL((await start.json()).url).searchParams.get('state');
  const response=await fetch(base+'/api/spotify/callback?'+new URLSearchParams({state,code:'fixture-success-'+label}),{headers:{Cookie:start.headers.get('set-cookie').split(';')[0]},redirect:'manual'});
  assert.equal(response.headers.get('location'),base+'/?spotify=connected');
  const session=response.headers.getSetCookie().find(value=>value.startsWith('lm_spotify_session='));
  assert(session.includes('HttpOnly')&&session.includes('SameSite=lax')&&session.length<512);
  const cookie=session.split(';')[0];stored.push(cookie);return cookie;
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
}finally{for(const cookie of stored){const status=await (await fetch(base+'/api/spotify/status',{headers:{Cookie:cookie}})).json();if(status.connected)await fetch(base+'/api/spotify/disconnect',{method:'POST',headers:{Origin:base,Cookie:cookie,'X-LM-Spotify-Session':status.session}});}}
