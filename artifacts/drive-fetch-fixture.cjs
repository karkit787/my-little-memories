const original = global.fetch;
/* eslint-disable @typescript-eslint/no-require-imports -- Standalone Node test fixture. */
const redisFixture = require('./redis-fixture.cjs').createRedisFixture();
if(process.env.FIXTURE_READ_ONLY==='1') {
  const fs=require('node:fs/promises');
  const path=require('node:path');
  const blocked=path.resolve('.spotify-sessions');
  for(const operation of ['mkdir','writeFile','rename','utimes']) {
    const originalOperation=fs[operation];
    fs[operation]=async(...args)=>{
      if(args.slice(0,operation==='rename'?2:1).some(value=>typeof value==='string'&&(path.resolve(value)===blocked||path.resolve(value).startsWith(blocked+path.sep))))throw Object.assign(new Error('Fixture read-only filesystem'),{code:'EROFS'});
      return originalOperation(...args);
    };
  }
}
const folder = (id, name) => ({id,name,mimeType:'application/vnd.google-apps.folder'});
const photo = (id) => ({id,name:id+'.png',mimeType:'image/png',thumbnailLink:'https://lh3.googleusercontent.com/'+id,imageMediaMetadata:{time:'2024:05:01 12:00:00'},capabilities:{canDownload:true}});
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jZ1sAAAAASUVORK5CYII=','base64');
const video = {id:'video1',name:'Memory.mp4',mimeType:'video/mp4',videoMediaMetadata:{durationMillis:'5000'},capabilities:{canDownload:true}};
const bytes = require('fs').readFileSync('public/tigertube-sample.mp4');
global.fetch = async (input, options) => {
  const u = new URL(typeof input === 'string' ? input : input.url || input.href);
  if(u.hostname==='fixture-redis.example') {
    if(process.env.FIXTURE_SHARED_REDIS==='1')return original('http://127.0.0.1:3199',options);
    return Response.json({result:redisFixture.execute(JSON.parse(options.body))});
  }
  if(u.hostname === 'accounts.spotify.com' && process.env.SPOTIFY_CLIENT_ID === 'fixture') {
    const code=options.body.get('code');
    if(options.body.get('grant_type')==='refresh_token'){
      await new Promise(resolve=>setTimeout(resolve,200));
      return Response.json({access_token:'fixture-renewed-'+require('node:crypto').randomUUID(),refresh_token:'fixture-rotated',expires_in:3600});
    }
    if(code==='fixture-expired')return Response.json({access_token:'fixture-expired',refresh_token:'fixture-refresh',expires_in:0,scope:'streaming'});
    if(code==='fixture-invalid-client') return Response.json({error:'invalid_client',error_description:'fixture-secret'},{status:401});
    if(code==='fixture-network-error') throw new Error('fixture-secret');
    if(code==='fixture-invalid-response') return Response.json({access_token:'fixture-secret'});
    if(code==='fixture-unknown-error') return Response.json({error:'fixture-secret'},{status:400});
    if(code==='fixture-success-a'||code==='fixture-success-b') return Response.json({access_token:'fixture-access-'+code.at(-1),refresh_token:'fixture-refresh-'+code.at(-1),expires_in:3600,scope:'streaming'});
    if(options.body.get('code') !== 'fixture-success') return Response.json({error:'invalid_grant'},{status:400});
    return Response.json({access_token:'fixture-spotify',refresh_token:'fixture-refresh',expires_in:3600,scope:'streaming'});
  }
  if(u.hostname === 'oauth2.googleapis.com') return Response.json({access_token:'fixture-token',expires_in:3600});
  if(u.hostname.endsWith('googleusercontent.com')) return new Response(png,{headers:{'content-type':'image/png'}});
  if(u.hostname !== 'www.googleapis.com') return original(input,options);
  if(u.searchParams.has('alt')) {
    if(u.pathname.endsWith('/video1')) {
      const range = new Headers(options?.headers).get('range');
      if(range) {
        const [start,end] = range.slice(6).split('-').map(Number);
        const last = Math.min(end || bytes.length-1,bytes.length-1);
        return new Response(bytes.subarray(start,last+1),{status:206,headers:{'content-type':'video/mp4','content-range': `bytes ${start}-${last}/${bytes.length}`,'accept-ranges':'bytes','content-length':String(last-start+1)}});
      }
      return new Response(bytes,{headers:{'content-type':'video/mp4'}});
    }
    return new Response(png,{headers:{'content-type':'image/png'}});
  }
  if(u.pathname.endsWith('/changes/startPageToken')) return Response.json({startPageToken:'1'});
  if(u.pathname.endsWith('/changes/watch')) {
    const channel=JSON.parse(options.body);
    return Response.json({...channel,resourceId:'fixture-resource'});
  }
  if(u.pathname.endsWith('/changes')) return Response.json({newStartPageToken:'1',changes:[]});
  if(u.pathname.endsWith('/channels/stop')) return new Response(null,{status:204});
  if(u.searchParams.has('q')) {
    const id = u.searchParams.get('q').split("'")[1];
    const files = id==='images' ? Array.from({length:15},(_,i)=>folder('album'+String(i).padStart(2,'0'),'Album '+i)) : id==='videos' ? [video,folder('category','Trips')] : id==='category' ? [{...video,id:'video2',name:'Trip.mp4'}] : id==='album14' || id==='empty-chapter' ? [] : id==='album00' ? [
      {...photo('album00-photo'),description:'First line\n\u4f60\u597d \ud83d\udc2f <b>plain text</b>'},
      {...folder('chapter','Chapter one'),description:'Chapter introduction'},
      folder('empty-chapter','Empty chapter')
    ] : id==='chapter' ? [folder('deep','Deep chapter')] : [photo(id+'-photo')];
    return Response.json({files:files.map(file=>({...file,parents:[id]}))});
  }
  const id=u.pathname.split('/').pop();
  if(id==='video1')return Response.json({...video,parents:['videos']});
  if(id==='video2')return Response.json({...video,id,parents:['category']});
  if(id==='category')return Response.json({...folder(id,'Trips'),parents:['videos']});
  if(id==='deep-photo')return Response.json({...photo(id),parents:['deep']});
  if(id==='deep')return Response.json({...folder(id,'Deep chapter'),parents:['chapter']});
  if(id==='chapter'||id==='empty-chapter')return Response.json({...folder(id,id),parents:['album00']});
  if(/^album\d+-photo$/.test(id))return Response.json({...photo(id),parents:[id.replace('-photo','')]});
  if(/^album\d+$/.test(id))return Response.json({...folder(id,id),parents:['images']});
  if(['images','videos'].includes(id))return Response.json(folder(id,'Root'));
  return new Response(null,{status:404});
};
