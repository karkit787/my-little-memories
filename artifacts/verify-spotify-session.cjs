/* eslint-disable @typescript-eslint/no-require-imports -- Load the TypeScript server module with the existing compiler. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const crypto=require('node:crypto');
const ts=require('typescript');
require.extensions['.ts']=(module,file)=>module._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);
const spotify=require('../src/data/spotifySession.ts');
const diagnostics=require('../src/data/spotifyDiagnostics.ts');
const {createRedisFixture}=require('./redis-fixture.cjs');
(async()=>{
  const fixture=createRedisFixture();
  const originalFetch=global.fetch;
  let spotifyFetch;
  global.fetch=async(url,options)=>url==='https://fixture-redis.example'?Response.json({result:fixture.execute(JSON.parse(options.body))}):spotifyFetch(url,options);
  try{
    const config={clientId:'test-client',secret:'test-secret',redirect:new URL('http://127.0.0.1:3100/api/spotify/callback'),key:crypto.randomBytes(32),redisUrl:'https://fixture-redis.example',redisToken:'fixture-only'};
    const one=spotify.randomId(),two=spotify.randomId(),now=Date.now();
    const first={accessToken:'fixture-access-one',refreshToken:'fixture-refresh-one',expiresAt:now-1000,sessionExpiresAt:now+600000,scope:'streaming'};
    const second={...first,accessToken:'fixture-access-two',refreshToken:'fixture-refresh-two',expiresAt:now+600000};
    let stage;
    const recordStage=operation=>{stage=operation;};
    for(const value of ['__proto__','constructor','fixture-secret',null]) assert.equal(diagnostics.callbackReason(value),'UNKNOWN_CALLBACK_ERROR');
    for(const [operation,reason] of Object.entries({
      'token encryption':'TOKEN_ENCRYPTION_FAILED',
      'session directory creation':'SESSION_DIRECTORY_CREATION_FAILED',
      'session file write':'SESSION_FILE_WRITE_FAILED',
      'session file rename':'SESSION_FILE_RENAME_FAILED',
      'session cookie creation':'SESSION_COOKIE_FAILED',
      'unexpected operation':'UNKNOWN_CALLBACK_ERROR',
    })) assert.equal(diagnostics.classifyCallbackFailure(operation),reason);
    assert.equal(diagnostics.classifyCallbackFailure('session directory creation',undefined,'EROFS'),'SESSION_DIRECTORY_READ_ONLY');
    assert.equal(diagnostics.classifyCallbackFailure('token exchange rejected','fixture-secret'),'TOKEN_EXCHANGE_REJECTED');
    for(const error of ['invalid_client','invalid_grant','unexpected-secret-value']){
      spotifyFetch=async()=>Response.json({error,error_description:'fixture-secret-description'},{status:400});
      await assert.rejects(()=>spotify.exchangeCode(config,'fixture-code',recordStage),failure=>{
        assert.equal(stage,'token exchange rejected');
        assert.deepEqual(failure.upstream,{status:400,error:error.startsWith('invalid_')?error:'unknown'});
        return true;
      });
    }
    spotifyFetch=async()=>new Response('not JSON');
    await assert.rejects(()=>spotify.exchangeCode(config,'fixture-code',recordStage));
    assert.equal(stage,'token response parsing');
    spotifyFetch=async()=>Response.json({access_token:'fixture-access',expires_in:3600});
    await assert.rejects(()=>spotify.exchangeCode(config,'fixture-code',recordStage));
    assert.equal(stage,'refresh token validation');
    await assert.rejects(()=>spotify.writeTokens({...config,key:Buffer.alloc(1)},one,first,recordStage));
    assert.equal(stage,'token encryption');
    spotifyFetch=async()=>new Response(null,{status:503});
    await assert.rejects(()=>spotify.writeTokens({...config,redisUrl:'https://fixture-unavailable.example'},one,first,recordStage),error=>error.reason==='SESSION_STORAGE_UNAVAILABLE');
    assert.equal(stage,'session persistence');
    console.log('PASS sanitized OAuth rejection details and distinct exchange, encryption and storage stages');
    assert(spotify.sameState(one,one));assert(!spotify.sameState(one,two));assert(!spotify.sameState(one,'invalid'));
    console.log('PASS random OAuth state validation');
    await spotify.writeTokens(config,one,first);await spotify.writeTokens(config,two,second);
    for(const record of fixture.records.values()){const bytes=Buffer.from(record.value,'base64');assert(!bytes.includes(Buffer.from('fixture-refresh')));assert(!bytes.includes(Buffer.from('fixture-access')));}
    assert.deepEqual(await spotify.readTokens(config,one),first);
    assert.deepEqual(await spotify.readTokens(config,two),second);
    assert.equal(await spotify.readTokens(config,spotify.randomId()),null);
    assert.throws(()=>spotify.decryptTokens(spotify.encryptTokens(first,config.key,one),config.key,two));
    console.log('PASS encrypted persistence, authenticated record binding and isolated sessions');
    let exchanges=0;
    // Reload the module to simulate an independent server instance with no process-local lock.
    delete require.cache[require.resolve('../src/data/spotifySession.ts')];
    const secondInstance=require('../src/data/spotifySession.ts');
    assert.deepEqual(await secondInstance.readTokens(config,two),second);
    spotifyFetch=async(url,options)=>{
      assert.equal(url,'https://accounts.spotify.com/api/token');
      assert.equal(options.body.get('refresh_token'),'fixture-refresh-one');
      exchanges++;
      return Response.json({access_token:'refreshed-access-one',refresh_token:'rotated-refresh-one',expires_in:3600,scope:'streaming'});
    };
    const tokens=await Promise.all([spotify.accessToken(config,one),secondInstance.accessToken(config,one),spotify.accessToken(config,two)]);
    assert.deepEqual(tokens,['refreshed-access-one','refreshed-access-one','fixture-access-two']);
    assert.equal(exchanges,1);
    assert.equal((await spotify.readTokens(config,one)).refreshToken,'rotated-refresh-one');
    console.log('PASS serialized access-token renewal and refresh-token rotation');
    let apiAttempts=0;
    spotifyFetch=async(url,options)=>{
      if(url.includes('accounts.spotify.com')){
        assert.equal(options.body.get('refresh_token'),'rotated-refresh-one');
        return Response.json({access_token:'recovered-token',expires_in:3600});
      }
      assert.equal(url,'https://api.spotify.com/v1/me');
      apiAttempts++;
      if(apiAttempts===1)return new Response(null,{status:401});
      assert.equal(options.headers.Authorization,'Bearer recovered-token');
      return Response.json({id:'fixture-user'});
    };
    const recovered=await spotify.spotifyApi(config,one,'me');
    assert.equal(recovered.status,200);assert.equal(apiAttempts,2);
    console.log('PASS one retry after an expired access token');
    spotifyFetch=async()=>Response.json({error:'invalid_grant'},{status:400});
    await assert.rejects(()=>spotify.accessToken(config,one,'recovered-token'),error=>error.status===401);
    assert.equal(await spotify.readTokens(config,one),null);
    assert.deepEqual(await spotify.readTokens(config,two),second);
    console.log('PASS revoked credentials removed without affecting another session');
    await spotify.deleteTokens(config,two);
    assert.equal(await spotify.readTokens(config,two),null);
    console.log('PASS disconnect deletes only the selected session');
    const three=spotify.randomId();
    await spotify.writeTokens(config,three,first);
    let started,finish;
    const pending=new Promise(resolve=>{started=resolve;});
    const release=new Promise(resolve=>{finish=resolve;});
    spotifyFetch=async()=>{started();await release;return Response.json({access_token:'new',refresh_token:'rotated',expires_in:3600});};
    const refresh=spotify.accessToken(config,three);
    await pending;
    await secondInstance.deleteTokens(config,three);
    finish();
    await assert.rejects(refresh,error=>error.reason==='SESSION_REFRESH_BUSY');
    assert.equal(await spotify.readTokens(config,three),null);
    const four=spotify.randomId();
    await spotify.writeTokens(config,four,second);
    const entry=[...fixture.records.values()][0];
    entry.value=Buffer.from('tampered').toString('base64');
    assert.equal(await spotify.readTokens(config,four),null);
    entry.expiry=Date.now()-1;
    assert.equal(await spotify.readTokens(config,four),null);
    console.log('PASS concurrent disconnect prevents resurrection, tampering and expiry rejected');
    const five=spotify.randomId();
    await spotify.writeTokens(config,five,first);
    spotifyFetch=async()=>Response.json({error:'invalid_client'},{status:401});
    await assert.rejects(()=>spotify.accessToken(config,five),error=>error.reason==='TOKEN_EXCHANGE_INVALID_CLIENT');
    assert.deepEqual(await spotify.readTokens(config,five),first);
    spotifyFetch=async()=>{throw Error('fixture timeout');};
    await assert.rejects(()=>spotify.accessToken(config,five),error=>error.reason==='TOKEN_EXCHANGE_NETWORK_ERROR');
    assert.deepEqual(await spotify.readTokens(config,five),first);
    spotifyFetch=async()=>Response.json({access_token:'restored',refresh_token:'new-refresh',expires_in:3600});
    assert.equal(await secondInstance.accessToken(config,five),'restored');
    assert.equal((await spotify.readTokens(config,five)).refreshToken,'new-refresh');
    console.log('PASS transient refresh failures preserve the session and later rotation succeeds');
  }finally{
    global.fetch=originalFetch;
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
