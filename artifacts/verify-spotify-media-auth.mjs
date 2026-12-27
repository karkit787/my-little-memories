import assert from 'node:assert/strict';

// Run against the production build with fixture credentials and both providers enabled.
const base = 'http://127.0.0.1:3101';
const call = (path, options = {}) => fetch(base + '/api/' + path, options);
const post = (path, cookie, body, marker) => call(path, {
  method: 'POST', headers: { Origin: base, Cookie: cookie, 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/json', ...(marker ? { 'X-LM-Spotify-Session': marker } : {}) },
  body: JSON.stringify(body),
});
const status = async cookie => (await (await call('spotify/status', { headers: { Cookie: cookie } })).json()).connected;
const mediaStatus = async cookie => (await (await call('media-session', { headers: { Cookie: cookie } })).json()).authenticated;
async function callback(code, mediaCookie = '') {
  const start = await post('spotify/connect', mediaCookie, {});
  assert.equal(start.status, 200);
  const stateCookie = start.headers.get('set-cookie').split(';')[0];
  const state = new URL((await start.json()).url).searchParams.get('state');
  return call('spotify/callback?'+new URLSearchParams({code,state}), {
    headers: { Cookie: [stateCookie, mediaCookie].filter(Boolean).join('; ') }, redirect: 'manual',
  });
}
for (const [code, reason] of Object.entries({
  'fixture-rejected': 'TOKEN_EXCHANGE_INVALID_GRANT',
  'fixture-invalid-client': 'TOKEN_EXCHANGE_INVALID_CLIENT',
  'fixture-network-error': 'TOKEN_EXCHANGE_NETWORK_ERROR',
  'fixture-invalid-response': 'TOKEN_RESPONSE_INVALID',
  'fixture-unknown-error': 'TOKEN_EXCHANGE_REJECTED',
})) {
  const failed = await callback(code);
  assert.equal(failed.headers.get('location'), base+'/?spotify=failed&reason='+reason);
}
console.log('PASS allowlisted callback reason redirects without provider details');
const connected = await callback('fixture-success');
assert.equal(connected.headers.get('location'), base+'/?spotify=connected');
const spotifyCookie = connected.headers.getSetCookie().find(cookie => cookie.startsWith('lm_spotify_session=')).split(';')[0];
const marker = (await (await call('spotify/status', { headers: { Cookie: spotifyCookie } })).json()).session;

try {
  assert.equal(await status(spotifyCookie), true);
  assert.equal(await mediaStatus(spotifyCookie), false);
  assert.equal((await call('albums', { headers: { Cookie: spotifyCookie } })).status, 200);
  assert.equal((await call('drive/status', { headers: { Cookie: spotifyCookie } })).status, 401);
  assert.equal((await call('drive/webhook', { method:'POST' })).status,403);
  assert.equal((await call('configuration-diagnostics')).status, 401);
  assert.equal((await call('configuration-diagnostics', { headers: { Cookie: spotifyCookie } })).status, 401);
  assert.equal((await call('configuration-diagnostics', { headers: { Cookie: 'lm_media_session=forged' } })).status, 401);
  const login = await post('media-session', spotifyCookie, { password: 'fixture-only' });
  assert.equal(login.status, 200);
  const mediaCookie = login.headers.get('set-cookie').split(';')[0];
  assert.equal(await status(mediaCookie), false);
  assert.equal(await mediaStatus(mediaCookie), true);
  const diagnostics = await call('configuration-diagnostics', { headers: { Cookie: mediaCookie } });
  assert.equal(diagnostics.status, 200);
  assert.match(diagnostics.headers.get('cache-control'), /private, no-store/);
  const groups = await diagnostics.json();
  assert.deepEqual(groups.map(group => group.name), ['Spotify', 'Google Drive', 'Private media']);
  const variables = groups.flatMap(group => group.variables);
  assert.equal(variables.length, 12);
  for (const variable of variables) {
    assert.deepEqual(Object.keys(variable).sort(), ['configured', 'name']);
    assert.equal(variable.configured, true);
  }
  assert(!JSON.stringify(groups).includes('fixture'));
  console.log('PASS configuration diagnostics restricted to private-media users and presence indicators only');
  const deniedExchange = await callback('fixture-rejected', mediaCookie);
  assert.equal(deniedExchange.headers.get('location'), base+'/?spotify=failed&reason=TOKEN_EXCHANGE_INVALID_GRANT');
  assert.equal(await mediaStatus(mediaCookie), true);
  const both = spotifyCookie + '; ' + mediaCookie;
  assert.equal((await call('drive/status', {headers:{Cookie:both}})).status,200);
  assert.equal((await call('albums/album00/album01-photo')).status,404);
  assert.equal(await status(both), true);
  assert.equal(await mediaStatus(both), true);
  assert.equal((await (await call('albums', { headers: { Cookie: both } })).json()).length, 15);
  assert.equal((await (await call('media', { headers: { Cookie: both } })).json()).length, 2);
  assert.deepEqual(await (await post('spotify/token', both, {}, marker)).json(), { accessToken: 'fixture-spotify' });
  const logout = await post('media-session', both, { logout: true });
  assert.match(logout.headers.get('set-cookie'), /^lm_media_session=;/);
  assert.equal(await status(spotifyCookie), true);
  const disconnect = await post('spotify/disconnect', both, {}, marker);
  assert.equal(disconnect.status, 200);
  assert.equal(await mediaStatus(mediaCookie), true);
  assert.equal(await status(spotifyCookie), false);
  console.log('PASS independent Spotify and private media sessions, Drive libraries, and logout');
} finally {
  await post('spotify/disconnect', spotifyCookie, {}, marker);
}
