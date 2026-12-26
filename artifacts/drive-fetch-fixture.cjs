const original = global.fetch;
const folder = (id, name) => ({id,name,mimeType:'application/vnd.google-apps.folder'});
const photo = (id) => ({id,name:id+'.png',mimeType:'image/png',thumbnailLink:'https://lh3.googleusercontent.com/'+id,imageMediaMetadata:{time:'2024:05:01 12:00:00'},capabilities:{canDownload:true}});
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jZ1sAAAAASUVORK5CYII=','base64');
const video = {id:'video1',name:'Memory.mp4',mimeType:'video/mp4',videoMediaMetadata:{durationMillis:'5000'},capabilities:{canDownload:true}};
const bytes = require('fs').readFileSync('public/tigertube-sample.mp4');
global.fetch = async (input, options) => {
  const u = new URL(typeof input === 'string' ? input : input.url || input.href);
  if(u.hostname === 'accounts.spotify.com' && process.env.SPOTIFY_CLIENT_ID === 'fixture') {
    const code=options.body.get('code');
    if(code==='fixture-invalid-client') return Response.json({error:'invalid_client',error_description:'fixture-secret'},{status:401});
    if(code==='fixture-network-error') throw new Error('fixture-secret');
    if(code==='fixture-invalid-response') return Response.json({access_token:'fixture-secret'});
    if(code==='fixture-unknown-error') return Response.json({error:'fixture-secret'},{status:400});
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
  if(u.searchParams.has('q')) {
    const id = u.searchParams.get('q').split("'")[1];
    const files = id==='images' ? Array.from({length:15},(_,i)=>folder('album'+String(i).padStart(2,'0'),'Album '+i)) : id==='videos' ? [video,folder('category','Trips')] : id==='category' ? [{...video,id:'video2',name:'Trip.mp4'}] : id==='album14' ? [] : [photo(id+'-photo')];
    return Response.json({files});
  }
  return Response.json(folder(u.pathname.split('/').pop(),'Root'));
};
