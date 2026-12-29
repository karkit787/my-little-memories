import { mkdir, writeFile } from 'node:fs/promises';
const pages = await (await fetch('http://localhost:9333/json')).json();
const page = pages.find(p => p.type === 'page' && p.url.includes('3100'));
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(resolve => ws.addEventListener('open', resolve, { once: true }));
let id = 0;
const pending = new Map();
ws.addEventListener('message', event => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    pending.get(message.id)(message);
    pending.delete(message.id);
  }
});
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const number = ++id;
  pending.set(number, message => message.error ? reject(message.error) : resolve(message.result));
  ws.send(JSON.stringify({ id: number, method, params }));
});
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const evaluate = async expression => {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true });
  if (result.exceptionDetails) throw Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
};
const assert = (condition, label) => {
  if (!condition) throw Error(label);
  console.log('PASS', label);
};
const dir = 'artifacts/responsive-room';
await mkdir(dir, { recursive: true });
const shot = async name => {
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  await writeFile(dir + '/' + name + '.png', Buffer.from(data, 'base64'));
};
const selector = 'canvas[aria-label="Little Memories interactive pixel-art bedroom with Tiger"]';
await send('Page.enable');
for (const [width, height] of [[1920,1080],[1440,900],[1366,768],[2560,1440],[3440,1440],[768,1024],[1024,768],[375,667],[390,844],[430,932],[844,390]]) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 768 });
  await send('Page.navigate', { url: 'http://localhost:3100/?progress=0' });
  await sleep(900);
  const result = await evaluate(`(()=>{const c=document.querySelector('${selector}');if(!c)return null;const r=c.getBoundingClientRect();return {width:c.width,height:c.height,logicalWidth:Number(c.dataset.logicalWidth),logicalHeight:Number(c.dataset.logicalHeight),ratio:r.width/r.height,scroll:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight}})()`);
  assert(result && result.width === 1600 && result.height === 900 && result.logicalWidth===400 && result.logicalHeight===225 && Math.abs(result.ratio - 400/225)<.01 && result.scroll === width && result.scrollHeight === height, width+'x'+height+' canonical room, native backing raster and viewport');
  await shot(width+'x'+height);
}
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
await send('Page.navigate', { url: 'http://localhost:3100/?progress=0' });
await sleep(1000);
const getRect = () => evaluate(`(()=>{const r=document.querySelector('${selector}').getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}})()`);
const tapWorld = async (x,y) => {
  const r = await getRect();
  const point = {x:r.x+x*r.width/400,y:r.y+y*r.height/225};
  assert(point.x>=0&&point.x<=390, 'World point visible');
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
  await sleep(80);
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await sleep(500);
};
await tapWorld(92,116);
assert(await evaluate("!!document.querySelector('[role=dialog]')"), 'Album opens on touch');
await shot('mobile-album');
await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Return to Shelf').click()");
await sleep(500);
await tapWorld(158,186);
assert(await evaluate("document.body.textContent.includes('Purring happily!')"), 'Tiger pet on touch');
assert(await evaluate("document.querySelector('.room-pan-hint').textContent.includes('Stop following')"), 'Tiger follow explicitly selected');
await sleep(400);
const start = await getRect();
for(let n=0;n<1;n++){
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:350,y:400}]});
  for(let i=1;i<=8;i++) await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:350-i*38,y:400}]});
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await sleep(250);
}
const end = await getRect();
assert(end.x < start.x - 250, 'Touch panning moves camera');
assert(await evaluate("document.querySelector('.room-pan-hint').textContent.includes('Swipe')"), 'Manual panning cancels follow');
await shot('mobile-panned');
const point = {x:end.x+274*end.width/400,y:end.y+87*end.height/225};
assert(point.x>0&&point.x<390, "Monitor visible after panning");
{
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
  await sleep(80);
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await sleep(800);
  assert(await evaluate("document.querySelector('.tos')?.style.pointerEvents==='auto'"),'Monitor touch after camera movement');
  await shot('mobile-monitor');
  await evaluate("[...document.querySelectorAll('.tos-desktop-icons button')].find(b=>b.textContent.includes('Tigerfy')).click()");
  await sleep(500);
  assert(await evaluate("document.querySelector('.tos-window[aria-label=Tigerfy]').getBoundingClientRect().width<=390"), 'Mobile Tigerfy fits viewport');
  await shot('mobile-tigerfy');
  await send('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});
  await sleep(500);
  assert(await evaluate("document.querySelector('.tos')?.style.pointerEvents==='auto'"),'TigerOS stays open across orientation change');
  assert(await evaluate("document.querySelector('.tos-window[aria-label=Tigerfy]').getBoundingClientRect().height<=390"), 'Tigerfy fits landscape viewport');
  await shot('landscape-tigeros');
}
await send('Emulation.setDeviceMetricsOverride', { width:390,height:844,deviceScaleFactor:3,mobile:true });
await send('Page.navigate',{url:'http://localhost:3100/?progress=0'});
await sleep(900);
await shot('390x844-dpr3');
await send('Emulation.setDeviceMetricsOverride', { width:1440,height:900,deviceScaleFactor:1,mobile:false });
await send('Page.navigate',{url:'http://localhost:3100/?progress=0'});
await sleep(900);
const clickWorld = async (x,y) => {
  const r = await getRect();
  const point = {x:r.x+x*r.width/400,y:r.y+y*r.height/225};
  await send('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',clickCount:1});
  await sleep(500);
};
await clickWorld(92,116);
assert(await evaluate("!!document.querySelector('[role=dialog]')"), 'Desktop album click');
await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Return to Shelf').click()");
await sleep(500);
await clickWorld(158,186);
assert(await evaluate("document.body.textContent.includes('Purring happily!')"), 'Desktop Tiger pet click');
await clickWorld(274,87);
assert(await evaluate("document.querySelector('.tos')?.style.pointerEvents==='auto'"), 'Desktop monitor click');
ws.close();
