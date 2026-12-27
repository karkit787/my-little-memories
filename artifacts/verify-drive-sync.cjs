/* eslint-disable @typescript-eslint/no-require-imports -- standalone isolated fixture */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,filename);
Object.assign(process.env,{DRIVE_IMAGE_FOLDER_ID:'images',DRIVE_VIDEO_FOLDER_ID:'videos',DRIVE_CLIENT_ID:'fixture',DRIVE_CLIENT_SECRET:'fixture',DRIVE_REFRESH_TOKEN:'fixture',UPSTASH_REDIS_REST_URL:'https://fixture.example',UPSTASH_REDIS_REST_TOKEN:'fixture',DRIVE_WEBHOOK_URL:'https://fixture-site.example/api/drive/webhook'});
const records = new Map(), messages = new Map();
let now=Date.now(), cursor=0, listings=0, channel, fail=false, invalid=false, watchCount=0, rateLimited=false;
Date.now=()=>now;
const folder=(id, parent)=>({id,name:id,mimeType:'application/vnd.google-apps.folder',parents:parent?[parent]:[]});
const file=(id,parent,mimeType='image/jpeg')=>({id,name:id,mimeType,parents:[parent]});
const files=new Map([['images',folder('images')],['videos',folder('videos')],['album',folder('album','images')],['photo',file('photo','album')]]);
const changes=[];
function change(value){files.set(value.id,value);changes.push({fileId:value.id,file:value});}
function remove(id){files.delete(id);changes.push({fileId:id,removed:true});}
function redis([command,...args]){
  if(command==='SET'){if(args.includes('NX')&&records.has(args[0]))return null;records.set(args[0],args[1]);return 'OK';}
  if(command==='DEL')return Number(records.delete(args[0]));
  const [script,count,...rest]=args, keys=rest.slice(0,count), values=rest.slice(count);
  if(script.startsWith("return redis.call('GET'"))return records.get(keys[0])??null;
  if(script.includes("'NX','EX',86400")){if(messages.has(keys[0]))return 0;messages.set(keys[0],1);records.set(keys[1],values[0]);return 1;}
  if(records.get(keys[0])!==values[0])return 0;
  if(script.includes("redis.call('DEL',KEYS[1])"))return Number(records.delete(keys[0]));
  records.set(keys[1],values[1]);
  if(count===3)records.set(keys[2],values[2]);
  return 1;
}
global.fetch=async(input,options)=>{
  const url=new URL(input);
  if(url.hostname==='fixture.example')return Response.json({result:redis(JSON.parse(options.body))});
  if(url.hostname==='oauth2.googleapis.com')return Response.json({access_token:'fixture',expires_in:3600});
  if(url.pathname.endsWith('/changes/startPageToken'))return Response.json({startPageToken:String(changes.length)});
  if(url.pathname.endsWith('/changes/watch')){watchCount++;channel={...JSON.parse(options.body),resourceId:'resource-'+watchCount};return Response.json(channel);}
  if(url.pathname.endsWith('/channels/stop'))return new Response(null,{status:204});
  if(url.pathname.endsWith('/changes')){
    if(fail)return new Response(null,{status:503});
    if(rateLimited){rateLimited=false;return new Response(null,{status:429});}
    if(invalid){invalid=false;return new Response(null,{status:410});}
    cursor=Number(url.searchParams.get('pageToken'));
    const next=Math.min(cursor+2,changes.length);
    return Response.json({changes:changes.slice(cursor,next),...(next<changes.length?{nextPageToken:String(next)}:{newStartPageToken:String(next)})});
  }
  if(url.searchParams.has('q')){listings++;const parent=url.searchParams.get('q').split("'")[1];return Response.json({files:[...files.values()].filter(f=>f.parents.includes(parent))});}
  const value=files.get(url.pathname.split('/').pop());return value?Response.json(value):new Response(null,{status:404});
};
const sync=require('../src/data/driveSync.ts');
const Module=require('node:module');
const resolveFilename=Module._resolveFilename;
Module._resolveFilename=function(id,...args){
  return resolveFilename.call(this,id.startsWith('@/')?require('node:path').resolve(__dirname,'../src',id.slice(2)):id,...args);
};
const {discoverAlbums}=require('../src/data/driveAlbums.ts');
const headers=(number,token=channel.token)=>new Headers({'x-goog-channel-id':channel.id,'x-goog-resource-id':channel.resourceId,'x-goog-channel-token':token,'x-goog-resource-state':'change','x-goog-message-number':String(number)});
async function tick(number){assert(await sync.notify(headers(number)));now+=20000;return sync.synchronize();}
(async()=>{
  let snapshot=await sync.synchronize();assert.equal(Object.keys(snapshot.files).length,2);assert.equal(watchCount,1);
  // Simulate a pre-description snapshot from the previous deployment.
  for(const [key,value] of records) {
    if(key.endsWith(':snapshot') || key.endsWith(':status')) {
      const old=JSON.parse(value);delete old.schema;records.set(key,JSON.stringify(old));
    }
  }
  files.set('photo',{...files.get('photo'),description:'Existing Drive description'});
  snapshot=await sync.synchronize();
  assert.equal(snapshot.files.photo.description,'Existing Drive description');
  const initialListings=listings;
  change(file('photo2','album'));change(file('photo3','album'));change(file('video','videos','video/mp4'));change(file('unrelated','outside'));
  snapshot=await tick(3);assert.equal(Object.keys(snapshot.files).length,5);assert.equal(listings,initialListings);
  const version=snapshot.version;assert(await sync.notify(headers(3)));now+=20000;assert.equal((await sync.synchronize()).version,version);
  assert.equal(await sync.notify(headers(4,'bad')),false);
  change(folder('new','images'));change(file('photo2','new'));change({...folder('album','images'),name:'renamed'});
  snapshot=await tick(2);assert.equal(snapshot.files.photo2.parents[0],'new');assert.equal(snapshot.files.album.name,'renamed');
  assert.equal(await sync.liveFile('photo2','images','album'),null);assert(await sync.liveFile('photo2','images','new'));
  remove('album');snapshot=await tick(5);assert(!snapshot.files.photo);assert(!snapshot.files.album);
  change(folder('new','outside'));snapshot=await tick(6);assert(!snapshot.files.photo2);assert.equal(await sync.liveFile('photo2','images','new'),null);
  change(folder('new','images'));snapshot=await tick(7);assert(snapshot.files.photo2);
  change(file('photo4','new'));await sync.notify(headers(8));now+=20000;
  const concurrent=await Promise.all([sync.synchronize(),sync.synchronize()]);assert(concurrent.some(s=>s.files.photo4));
  invalid=true;change(file('photo5','new'));snapshot=await tick(9);assert(snapshot.files.photo5);
  const before=snapshot.version;fail=true;await sync.notify(headers(10));now+=20000;snapshot=await sync.synchronize();assert.equal(snapshot.version,before);assert((await sync.diagnostics()).pending);
  fail=false;now+=300000;snapshot=await sync.synchronize();assert.equal((await sync.diagnostics()).pending,false);
  rateLimited=true;change(file('photo6','new'));now+=300000;snapshot=await sync.synchronize();assert(snapshot.files.photo6);
  const caption='First line\n\u4f60\u597d \ud83d\udc2f <b>plain text</b>';
  change({...folder('new','images'),description:'Album introduction'});
  change({...file('nested-photo','deep'),description:caption,imageMediaMetadata:{time:'2023:05:12 10:00:00'},thumbnailLink:'https://lh3.googleusercontent.com/fixture'});
  change(folder('deep','chapter'));
  change({...folder('chapter','new'),description:'Chapter introduction'});
  change(folder('empty','new'));
  change(file('shortcut','new','application/vnd.google-apps.shortcut'));
  change(file('shortcut-target','shortcut'));
  change({...file('restricted','chapter'),capabilities:{canDownload:false}});
  change({...file('no-caption','chapter'),createdTime:'2024-01-02T00:00:00Z',modifiedTime:'2025-01-02T00:00:00Z'});
  change({...file('no-date','chapter'),modifiedTime:'2025-01-02T00:00:00Z'});
  snapshot=await tick(11);
  let albums=(await discoverAlbums()).map(entry=>entry.album);
  assert.equal(albums.length,1);
  let root=albums[0], chapter=root.children.find(child=>child.id==='chapter'), deep=chapter.children[0];
  assert.equal(root.description,'Album introduction');
  assert.equal(chapter.description,'Chapter introduction');
  assert.equal(deep.parentId,'chapter');
  assert.equal(deep.photos[0].caption,caption);
  assert.equal(deep.photos[0].date,'2023-05-12');
  assert.equal(chapter.photos.find(photo=>photo.id==='no-caption').caption,'');
  assert.equal(chapter.photos.find(photo=>photo.id==='no-caption').date,'2024-01-02');
  assert.equal(chapter.photos.find(photo=>photo.id==='no-date').date,'');
  assert.equal(root.coverPhoto.id,'nested-photo');
  assert.equal(root.children.find(child=>child.id==='empty').recursivePhotoCount,0);
  assert.equal(root.recursivePhotoCount,root.photos.length+3);
  assert(!snapshot.files['shortcut-target']);
  assert.equal(await sync.liveFile('restricted','images','chapter'),null);
  assert.equal(await sync.liveFile('shortcut-target','images','shortcut'),null);
  assert(await sync.liveFile('nested-photo','images','deep'));
  assert.equal(await sync.liveFile('nested-photo','images','new'),null);
  const metadataVersion=snapshot.version, beforeEditListings=listings;
  change({...files.get('nested-photo'),description:'Edited caption'});
  change({...files.get('chapter'),description:'Edited introduction'});
  snapshot=await tick(12);
  assert.notEqual(snapshot.version,metadataVersion);
  assert.equal(listings,beforeEditListings);
  root=(await discoverAlbums())[0].album;
  assert.equal(root.children.find(child=>child.id==='chapter').description,'Edited introduction');
  assert.equal(root.children.find(child=>child.id==='chapter').children[0].photos[0].caption,'Edited caption');
  change({...files.get('deep'),parents:['images'],name:'Promoted'});
  snapshot=await tick(13);
  albums=(await discoverAlbums()).map(entry=>entry.album);
  assert.equal(albums.find(album=>album.id==='deep').parentId,null);
  assert.equal(albums.find(album=>album.id==='deep').title,'Promoted');
  remove('deep');snapshot=await tick(14);
  assert(!snapshot.files['nested-photo']);
  assert.equal(await sync.liveFile('nested-photo','images','deep'),null);
  console.log('PASS nested album tree, captions, dates, counts, covers, metadata-only edits, moves and deletion');
  now+=7*86400000;await sync.synchronize();assert(watchCount>=2);
  delete require.cache[require.resolve('../src/data/driveSync.ts')];const restarted=require('../src/data/driveSync.ts');assert.equal((await restarted.libraryVersion()).version,(await sync.libraryVersion()).version);
  console.log('PASS initial sync, incremental paginated batch, duplicate and out-of-order notifications, auth rejection, folder move/rename/delete, live membership, concurrency, cursor recovery, transient failure, rate limit retry, missed notification fallback, renewal and cold start');
})().catch(error=>{console.error(error);process.exitCode=1;});
