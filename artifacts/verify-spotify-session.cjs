/* eslint-disable @typescript-eslint/no-require-imports -- Load the TypeScript server module with the existing compiler. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const fsp=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const crypto=require('node:crypto');
const ts=require('typescript');
require.extensions['.ts']=(module,file)=>module._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);
const spotify=require('../src/data/spotifySession.ts');
const diagnostics=require('../src/data/spotifyDiagnostics.ts');
(async()=>{
  const dir=await fsp.mkdtemp(path.join(os.tmpdir(),'little-memories-spotify-test-'));
  const originalFetch=global.fetch;
  try{
    const config={clientId:'test-client',secret:'test-secret',redirect:new URL('http://127.0.0.1:3100/api/spotify/callback'),key:crypto.randomBytes(32),directory:dir};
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
      global.fetch=async()=>Response.json({error,error_description:'fixture-secret-description'},{status:400});
      await assert.rejects(()=>spotify.exchangeCode(config,'fixture-code',recordStage),failure=>{
        assert.equal(stage,'token exchange rejected');
        assert.deepEqual(failure.upstream,{status:400,error:error.startsWith('invalid_')?error:'unknown'});
        return true;
      });
    }
    global.fetch=async()=>new Response('not JSON');
    await assert.rejects(()=>spotify.exchangeCode(config,'fixture-code',recordStage));
    assert.equal(stage,'token response parsing');
    global.fetch=async()=>Response.json({access_token:'fixture-access',expires_in:3600});
    await assert.rejects(()=>spotify.exchangeCode(config,'fixture-code',recordStage));
    assert.equal(stage,'refresh token validation');
    await assert.rejects(()=>spotify.writeTokens({...config,key:Buffer.alloc(1)},one,first,recordStage));
    assert.equal(stage,'token encryption');
    const blocked=path.join(dir,'blocked');
    await fsp.writeFile(blocked,'fixture');
    await assert.rejects(()=>spotify.writeTokens({...config,directory:blocked},one,first,recordStage));
    assert.equal(stage,'session directory creation');
    await fsp.rm(blocked);
    console.log('PASS sanitized OAuth rejection details and distinct exchange, encryption and storage stages');
    assert(spotify.sameState(one,one));assert(!spotify.sameState(one,two));assert(!spotify.sameState(one,'invalid'));
    console.log('PASS random OAuth state validation');
    await spotify.writeTokens(config,one,first);await spotify.writeTokens(config,two,second);
    const records=await fsp.readdir(dir);
    for(const record of records){const bytes=await fsp.readFile(path.join(dir,record));assert(!bytes.includes(Buffer.from('fixture-refresh')));assert(!bytes.includes(Buffer.from('fixture-access')));}
    assert.deepEqual(await spotify.readTokens(config,one),first);
    assert.deepEqual(await spotify.readTokens(config,two),second);
    assert.equal(await spotify.readTokens(config,spotify.randomId()),null);
    assert.throws(()=>spotify.decryptTokens(spotify.encryptTokens(first,config.key,one),config.key,two));
    console.log('PASS encrypted persistence, authenticated record binding and isolated sessions');
    let exchanges=0;
    global.fetch=async(url,options)=>{
      assert.equal(url,'https://accounts.spotify.com/api/token');
      assert.equal(options.body.get('refresh_token'),'fixture-refresh-one');
      exchanges++;
      return Response.json({access_token:'refreshed-access-one',refresh_token:'rotated-refresh-one',expires_in:3600,scope:'streaming'});
    };
    const tokens=await Promise.all([spotify.accessToken(config,one),spotify.accessToken(config,one),spotify.accessToken(config,two)]);
    assert.deepEqual(tokens,['refreshed-access-one','refreshed-access-one','fixture-access-two']);
    assert.equal(exchanges,1);
    assert.equal((await spotify.readTokens(config,one)).refreshToken,'rotated-refresh-one');
    console.log('PASS serialized access-token renewal and refresh-token rotation');
    let apiAttempts=0;
    global.fetch=async(url,options)=>{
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
    global.fetch=async()=>Response.json({error:'invalid_grant'},{status:400});
    await assert.rejects(()=>spotify.accessToken(config,one,'recovered-token'),error=>error.status===401);
    assert.equal(await spotify.readTokens(config,one),null);
    assert.deepEqual(await spotify.readTokens(config,two),second);
    console.log('PASS revoked credentials removed without affecting another session');
    await spotify.withSession(two,()=>spotify.deleteTokens(config,two));
    assert.equal(await spotify.readTokens(config,two),null);
    console.log('PASS disconnect deletes only the selected session');
  }finally{
    global.fetch=originalFetch;
    // Only the exact fresh fixture directory is removed.
    if(path.dirname(dir)===os.tmpdir()&&path.basename(dir).startsWith('little-memories-spotify-test-'))await fsp.rm(dir,{recursive:true,force:true});
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
