import { AtmosphereFrame, colorMix } from './atmosphere';
import { fillPx } from './renderer';
const noise=(seed:number)=>{const n=Math.sin(seed*127.1+311.7)*43758.5453;return n-Math.floor(n);};

/** All scenery is clipped by the actual window aperture before grilles are painted. */
export function drawOutdoor(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,env:AtmosphereFrame,elapsed:number) {
  const {theme,hour,cloud,rain,fog,wind,stars,flash,motion}=env;
  const time=elapsed*motion;
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
  for(let row=0;row<h;row+=3)fillPx(ctx,x,y+row,w,3,colorMix(theme.skyTop,theme.skyBottom,row/h));
  for(let i=0;i<38;i++){
    const sx=(i*47+13)%w, sy=(i*23+5)%Math.floor(h*.68);
    ctx.globalAlpha=stars*(.55+.4*Math.sin(time*.0015+i*2));
    fillPx(ctx,x+sx,y+sy,i%11===0?2:1,1,'#fff1ce');
  }
  ctx.globalAlpha=1;
  const day=hour>=5.5&&hour<=19;
  const arc=day?(hour-5.5)/13.5:((hour+5)%24)/10.5;
  const cx=x+Math.round(w*.1+arc*w*.8),cy=y+Math.round(h*.76-Math.sin(Math.PI*arc)*h*.65);
  ctx.globalAlpha=Math.max(0,1-cloud*.8-fog*.6);
  const radius=day?6:5;
  for(let r=-radius;r<=radius;r++){
    const half=Math.floor(Math.sqrt(radius*radius-r*r));
    fillPx(ctx,cx-half,cy+r,half*2+1,1,day?theme.sunOrMoonColor:'#f4ecd5');
  }
  if(!day){fillPx(ctx,cx+1,cy-4,3,5,theme.skyTop);fillPx(ctx,cx-1,cy+2,2,1,'#c1c8c8');}
  ctx.globalAlpha=1;
  // Layered stepped cloud banks.
  for(let i=0;i<8;i++){
    ctx.globalAlpha=Math.min(1,Math.max(0,cloud*8-i));
    const cw=24+(i%3)*10;
    const px=x+((i*47+time*(.0015+wind*.004))%(w+cw*2))-cw;
    const py=y+5+(i*13)%Math.floor(h*.35);
    const base=colorMix(theme.skyBottom,'#455063',cloud*.65+stars*.22);
    fillPx(ctx,px,py+5,cw,5,base);fillPx(ctx,px+4,py+2,cw-8,5,base);fillPx(ctx,px+9,py,cw-19,3,colorMix(base,'#d5d9d1',.2));
  }
  ctx.globalAlpha=1;
  for(let layer=2;layer>=0;layer--){
    const base=h-8-layer*6;
    const color=colorMix(theme.treeSilhouette,theme.skyBottom,(layer===2?.55:layer===1?.3:0)+fog*.15);
    for(let px=0;px<w;px+=2){
      const height=3+Math.round(Math.sin(px*.068+layer*1.7)*3+Math.cos(px*.12+layer)*2);
      fillPx(ctx,x+px,y+base-height,2,h-base+height,color);
    }
  }
  // Foreground trees and gently swaying crowns.
  for(let i=0;i<12;i++){
    const px=x+i*w/11, top=y+h-12-(i*7)%10;
    const sway=Math.round(Math.sin(time*.002+i)*wind*1.5);
    fillPx(ctx,px,y+h-8,1,8,theme.treeSilhouette);
    for(let j=0;j<4;j++)fillPx(ctx,px+sway-j,top+j*2,j*2+1,3,theme.treeSilhouette);
  }
  for(let i=0;i<4;i++){
    ctx.globalAlpha=fog*(.12+i*.055);
    fillPx(ctx,x,y+h*.32+i*h*.16,w,h*.21,colorMix(theme.skyBottom,'#d7ddd9',.4));
  }
  const count=Math.ceil(rain*160);
  for(let i=0;i<count;i++){
    const px=(noise(i+1)*w+time*.022*wind)%w,py=(noise(i+321)*h+time*(.035+rain*.04+noise(i+599)*.02))%h;
    ctx.globalAlpha=(.38+rain*.45)*Math.min(1,rain*160-i);
    fillPx(ctx,x+px,y+py,1,3+Math.round(rain*4),'#d3e6f1');
    if(wind>.5)fillPx(ctx,x+px-1,y+py+2,1,2,'#c1d9e8');
  }
  for(let i=0;i<Math.ceil(rain*9);i++){
    ctx.globalAlpha=rain*.4;
    const py=(i*19+time*.005)%h;
    fillPx(ctx,x+(i*37+6)%w,y+py,1,3,'#e0edf1');
  }
  for(let i=0;i<18;i++){
    ctx.globalAlpha=env.dreamy*.42;
    fillPx(ctx,x+(i*43+time*.002)%w,y+(i*17+time*.001)%h,1,1,'#fff0e5');
  }
  if(flash>0){ctx.globalAlpha=flash;fillPx(ctx,x,y,w,h,'#e8eafe');}
  ctx.restore();
}
