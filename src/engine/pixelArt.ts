import { PALETTE as P } from './palette';
import type { PixelSprite } from './types';
import { FLOOR_PLANK } from './geometry';

export interface PixelPoint { x:number; y:number }
export interface PixelSpan { y:number; from:number; to:number }
export interface PixelTexture { width:number; height:number; data:Uint8ClampedArray }

/** Rasterise at pixel centres. The inclusive/exclusive rule prevents half-pixel seams. */
export function polygonSpans(points:PixelPoint[]):PixelSpan[] {
  if(points.length<3)return [];
  const vertices=points.map(({x,y})=>({x:Math.round(x),y:Math.round(y)}));
  const top=Math.min(...vertices.map(q=>q.y)),bottom=Math.max(...vertices.map(q=>q.y));
  const spans:PixelSpan[]=[];
  for(let y=top;y<bottom;y++){
    const intersections:number[]=[];
    for(let i=0;i<vertices.length;i++){
      const a=vertices[i],b=vertices[(i+1)%vertices.length],cy=y+.5;
      if((a.y>cy)===(b.y>cy))continue;
      intersections.push(a.x+(cy-a.y)*(b.x-a.x)/(b.y-a.y));
    }
    intersections.sort((a,b)=>a-b);
    for(let i=0;i+1<intersections.length;i+=2){
      const from=Math.ceil(intersections[i]-.5)||0,to=Math.ceil(intersections[i+1]-.5)||0;
      if(to>from)spans.push({y,from,to});
    }
  }
  return spans;
}

export function linePixels(a:PixelPoint,b:PixelPoint):PixelPoint[] {
  let x=Math.round(a.x),y=Math.round(a.y);
  const endX=Math.round(b.x),endY=Math.round(b.y);
  const dx=Math.abs(endX-x),dy=-Math.abs(endY-y),sx=x<endX?1:-1,sy=y<endY?1:-1;
  let error=dx+dy;
  const points:PixelPoint[]=[];
  for(;;){
    points.push({x,y});
    if(x===endX&&y===endY)break;
    const twice=2*error;
    if(twice>=dy){error+=dy;x+=sx;}
    if(twice<=dx){error+=dx;y+=sy;}
  }
  return points;
}
export function pixelLine(ctx:CanvasRenderingContext2D,a:PixelPoint,b:PixelPoint,color:string,width=1,clip?:(p:PixelPoint)=>boolean) {
  const size=Math.max(1,Math.round(width)),offset=Math.floor((size-1)/2);
  ctx.fillStyle=color;
  for(const q of linePixels(a,b)){
    if(clip&&!clip(q))continue;
    ctx.fillRect(q.x-offset,q.y-offset,size,size);
  }
}
export function pixelOutline(ctx:CanvasRenderingContext2D,points:PixelPoint[],color:string,closed=true) {
  const count=closed?points.length:points.length-1;
  for(let i=0;i<count;i++)pixelLine(ctx,points[i],points[(i+1)%points.length],color);
}
export function pixelPolygon(ctx:CanvasRenderingContext2D,points:PixelPoint[],color:string,outline?:string,dither=false) {
  ctx.fillStyle=color;
  for(const span of polygonSpans(points)){
    if(dither){for(let x=span.from+((span.from+span.y)&1);x<span.to;x+=2)ctx.fillRect(x,span.y,1,1);}
    else ctx.fillRect(span.from,span.y,span.to-span.from,1);
  }
  if(outline)pixelOutline(ctx,points,outline);
}
export function pixelEllipse(ctx:CanvasRenderingContext2D,x:number,y:number,rx:number,ry:number,color:string,outline=false) {
  x=Math.round(x);y=Math.round(y);rx=Math.max(1,Math.round(rx));ry=Math.max(1,Math.round(ry));
  ctx.fillStyle=color;
  for(let j=-ry;j<=ry;j++){
    const edge=Math.floor(rx*Math.sqrt(Math.max(0,1-(j*j)/(ry*ry))));
    if(!outline){ctx.fillRect(x-edge,y+j,edge*2+1,1);continue;}
    const innerY=Math.abs(j)+1;
    const inner=innerY>=ry?0:Math.floor(rx*Math.sqrt(1-(innerY*innerY)/(ry*ry)));
    const width=Math.max(1,edge-inner);
    if(innerY>=ry)ctx.fillRect(x-edge,y+j,edge*2+1,1);
    else{ctx.fillRect(x-edge,y+j,width,1);ctx.fillRect(x+edge-width+1,y+j,width,1);}
  }
}
export function insidePolygon(point:PixelPoint,points:PixelPoint[]):boolean {
  return points.reduce((inside,a,i)=>{
    const b=points[(i+1)%points.length];
    return (a.y>point.y)!==(b.y>point.y)&&point.x<(b.x-a.x)*(point.y-a.y)/(b.y-a.y)+a.x?!inside:inside;
  },false);
}

const textureCache=new WeakMap<PixelSprite,PixelTexture>();
export function spriteTexture(sprite:PixelSprite):PixelTexture {
  const cached=textureCache.get(sprite);if(cached)return cached;
  const data=new Uint8ClampedArray(sprite.width*sprite.height*4);
  const colors=new Map<string,number[]>();
  for(let y=0;y<sprite.height;y++)for(let x=0;x<sprite.width;x++){
    const value=sprite.palette[sprite.rows[y]?.[x]];
    if(!value)continue;
    let rgb=colors.get(value);
    if(!rgb){rgb=[parseInt(value.slice(1,3),16),parseInt(value.slice(3,5),16),parseInt(value.slice(5,7),16),255];colors.set(value,rgb);}
    data.set(rgb,(y*sprite.width+x)*4);
  }
  const texture={width:sprite.width,height:sprite.height,data};textureCache.set(sprite,texture);return texture;
}

/** Sample a texture on a projected plane without Canvas affine filtering or AA coverage.
 * u and v are the complete projected width/height vectors of the source rectangle.
 */
let textureScratch:HTMLCanvasElement|undefined;
export function drawPixelPlane(ctx:CanvasRenderingContext2D,texture:PixelTexture,origin:PixelPoint,u:PixelPoint,v:PixelPoint) {
  const points=[origin,{x:origin.x+u.x,y:origin.y+u.y},{x:origin.x+v.x,y:origin.y+v.y},{x:origin.x+u.x+v.x,y:origin.y+u.y+v.y}];
  const left=Math.floor(Math.min(...points.map(p=>p.x))),top=Math.floor(Math.min(...points.map(p=>p.y)));
  const width=Math.ceil(Math.max(...points.map(p=>p.x)))-left,height=Math.ceil(Math.max(...points.map(p=>p.y)))-top;
  const det=u.x*v.y-u.y*v.x;
  if(width<=0||height<=0||Math.abs(det)<.001)return;
  textureScratch??=document.createElement('canvas');
  textureScratch.width=width;textureScratch.height=height;
  const dest=textureScratch.getContext('2d');if(!dest)return;
  const output=dest.createImageData(width,height);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const dx=left+x+.5-origin.x,dy=top+y+.5-origin.y;
    const a=(dx*v.y-dy*v.x)/det,b=(u.x*dy-u.y*dx)/det;
    if(a<0||b<0||a>=1||b>=1)continue;
    const src=(Math.floor(b*texture.height)*texture.width+Math.floor(a*texture.width))*4,dst=(y*width+x)*4;
    output.data[dst]=texture.data[src];output.data[dst+1]=texture.data[src+1];output.data[dst+2]=texture.data[src+2];output.data[dst+3]=texture.data[src+3];
  }
  dest.putImageData(output,0,0);
  ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(textureScratch,left,top);ctx.restore();
}
export function drawProjectedSprite(ctx:CanvasRenderingContext2D,sprite:PixelSprite,a:PixelPoint,b:PixelPoint,c:PixelPoint) {
  drawPixelPlane(ctx,spriteTexture(sprite),a,{x:b.x-a.x,y:b.y-a.y},{x:c.x-a.x,y:c.y-a.y});
}

/** Textures deliberately reuse the front room's seam and grain clusters. */
const plankPalette={'.':null,k:P.walnutDeep,s:P.walnutDark,m:P.walnutMid,l:P.walnutLight,h:P.walnutHighlight};
export function walnutPlank(variant:number):PixelSprite {
  const width=FLOOR_PLANK.width,height=FLOOR_PLANK.depth;
  const rows=Array.from({length:height},()=>Array<string>(width).fill('m'));
  for(let x=0;x<width;x++){
    rows[0][x]='k';
    rows[1][x]='l';
  }
  for(let y=1;y<height;y++)rows[y][0]='k';
  const offset=(variant*11)%24;
  for(let x=4+offset;x<Math.min(width-2,18+offset);x++)rows[4][x]='s';
  for(let x=23-Math.floor(offset/2);x<Math.min(width-2,31-Math.floor(offset/2));x++)rows[6][x]='l';
  return {width,height,rows:rows.map(row=>row.join('')),palette:plankPalette};
}
export const WALNUT_PLANKS=[0,1,2,3].map(n=>walnutPlank(n));

/** Crop only fully transparent margins; pixels remain at their native resolution. */
export function cropCanvas(source:HTMLCanvasElement) {
  const ctx=source.getContext('2d');if(!ctx)return {canvas:source,x:0,y:0};
  const {width,height}=source,data=ctx.getImageData(0,0,width,height).data;
  let left=width,right=-1,top=height,bottom=-1;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(data[(y*width+x)*4+3]){
    left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
  }
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,right-left+1);canvas.height=Math.max(1,bottom-top+1);
  const result=canvas.getContext('2d');
  if(right>=left&&result){result.imageSmoothingEnabled=false;result.drawImage(source,left,top,canvas.width,canvas.height,0,0,canvas.width,canvas.height);}
  return {canvas,x:right>=left?left:0,y:bottom>=top?top:0};
}
export function opaqueSpans(canvas:HTMLCanvasElement):PixelSpan[] {
  const ctx=canvas.getContext('2d');if(!ctx)return [];
  const {width,height}=canvas,data=ctx.getImageData(0,0,width,height).data;
  const spans:PixelSpan[]=[];
  for(let y=0;y<height;y++){
    let from=-1;
    for(let x=0;x<=width;x++){
      if(x<width&&data[(y*width+x)*4+3]>=248){if(from<0)from=x;}
      else if(from>=0){spans.push({y,from,to:x});from=-1;}
    }
  }
  return spans;
}
/** A single rectangular texture made from reusable grain tiles, with staggered seams. */
export function walnutTexture(width:number,height:number,tabletop=false):PixelTexture {
  width=Math.max(1,Math.round(width));height=Math.max(1,Math.round(height));
  if(tabletop){
    const texture:PixelSprite={
      width,height,palette:plankPalette,
      rows:Array.from({length:height},(_,y)=>{
        const row=Array<string>(width).fill('h');
        if(y===0||y===height-1)row.fill('l');
        else if(y%4===1){
          const start=5+(y*11)%Math.max(1,Math.floor(width/3));
          const end=Math.min(width-4,start+Math.floor(width*.48)+(y*7)%13);
          for(let x=start;x<end;x++)row[x]='l';
          for(let x=Math.max(2,start-3);x<start-1;x++)row[x]='m';
        }
        return row.join('');
      }),
    };
    return spriteTexture(texture);
  }
  const tiles=WALNUT_PLANKS.map(spriteTexture);
  const data=new Uint8ClampedArray(width*height*4);
  for(let y=0;y<height;y++){
    const row=Math.floor(y/FLOOR_PLANK.depth);
    const stagger=FLOOR_PLANK.firstSeam+(row%2)*FLOOR_PLANK.stagger;
    for(let x=0;x<width;x++){
      const tileX=Math.floor((x-stagger)/FLOOR_PLANK.width);
      const tile=tiles[((tileX+row)%tiles.length+tiles.length)%tiles.length];
      const sx=((x-stagger)%tile.width+tile.width)%tile.width,sy=y%tile.height;
      const index=(sy*tile.width+sx)*4;
      data.set(tile.data.subarray(index,index+4),(y*width+x)*4);
    }
  }
  return {width,height,data};
}

