'use client';

import { useEffect, useRef } from 'react';
import { drawSprite } from '@/engine/renderer';
import { TIGER_SPRITES, TigerPose } from '@/engine/sprites/tiger';

export function TigerMascot({ pose = 'sit', size = 48 }: { pose?: TigerPose; size?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    const animation = TIGER_SPRITES[pose];
    let frame = 0;
    const paint = () => {
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      drawSprite(ctx, animation.frames[frame++ % animation.frames.length], 0, 0);
    };
    paint();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(paint, animation.frameDurationMs);
    return () => clearInterval(timer);
  }, [pose]);
  const sprite=TIGER_SPRITES[pose].frames[0];
  return <canvas ref={canvas} width={sprite.width} height={sprite.height} style={{ width: size, height: size * 20 / 24, imageRendering: 'pixelated' }} aria-label="Tiger" />;
}

export type IconName = 'browser' | 'tube' | 'albums' | 'trash' | 'exit' | 'music' | 'clock' | 'atmosphere';
export function PixelIcon({ name, size = 44 }: { name: IconName; size?: number }) {
  const shapes = {
    music: <><path fill="#503b35" d="M3 3h26v26H3z"/><path fill="#809b83" d="M5 5h22v22H5z"/><path fill="#423c35" d="M9 8h14v3h3v13h-3v2H9v-2H6V11h3z"/><path fill="#be7359" d="M13 12h7v2h2v6h-2v2h-7v-2h-2v-6h2z"/><path fill="#f4e1b5" d="M15 15h3v3h-3z"/></>,
    clock: <><path fill="#65503e" d="M6 3h20v4h4v19h-4v4H6v-4H2V7h4z"/><path fill="#e8dab6" d="M7 5h18v4h3v15h-3v4H7v-4H4V9h3z"/><path fill="#806856" d="M15 8h2v10h8v2H15z"/></>,
    atmosphere: <><path fill="#5c746b" d="M2 3h28v26H2z"/><path fill="#b4cacc" d="M4 5h24v22H4z"/><path fill="#f7d69b" d="M8 7h8v8H8z"/><path fill="#fff3dc" d="M14 13h9v3h5v6H9v-6h5z"/><path fill="#63869d" d="M11 24h2v3h-2zM17 24h2v3h-2zM23 24h2v3h-2z"/></>,
    browser: <><path fill="#567990" d="M8 2h16v3h5v22h-5v3H8v-3H3V5h5z"/><path fill="#b7d5d4" d="M9 5h14v3h5v16h-5v3H9v-3H5V8h4z"/><path fill="#567990" d="M5 14h23v3H5zM14 5h4v22h-4zM9 8h3v16H9zM21 8h3v16h-3z"/></>,
    tube: <><path fill="#593d35" d="M2 5h28v23H2z"/><path fill="#bc6c55" d="M4 7h24v19H4z"/><path fill="#fff0d5" d="M12 11h3v2h4v2h3v3h-3v2h-4v2h-3z"/><path fill="#e8a58b" d="M4 7h24v3H4z"/></>,
    albums: <><path fill="#624b39" d="M4 3h22v27H4z"/><path fill="#d6b575" d="M6 5h18v23H6z"/><path fill="#99715a" d="M6 5h4v23H6z"/><path fill="#fff2da" d="M12 9h10v12H12z"/><path fill="#739583" d="M13 16h8v4h-8z"/><path fill="#9dbfd0" d="M13 10h8v6h-8z"/></>,
    trash: <><path fill="#475e59" d="M7 8h19l-2 22H9zM4 5h25v4H4zM12 2h9v4h-9z"/><path fill="#c1cfb7" d="M9 10h15l-2 18H11z"/><path fill="#7e9585" d="M13 12h2v13h-2zM18 12h2v13h-2z"/></>,
    exit: <><path fill="#583d30" d="M5 2h20v29H5z"/><path fill="#bf9270" d="M8 5h14v23H8z"/><path fill="#e4bd90" d="M10 7h10v9H10z"/><path fill="#5e4d36" d="M18 18h3v3h-3z"/><path fill="#f2d99f" d="M23 12h4v-3l5 6-5 6v-3h-4z"/></>,
  };
  return <svg width={size} height={size} viewBox="0 0 32 32" shapeRendering="crispEdges" aria-hidden="true">{shapes[name]}</svg>;
}

export function Wallpaper() {
  return <svg className="tos-wallpaper" viewBox="0 0 400 225" preserveAspectRatio="xMidYMid slice" shapeRendering="crispEdges" aria-hidden="true">
    <rect width="400" height="225" fill="#a9c4cc"/>
    <rect y="70" width="400" height="46" fill="#b9cdd0"/>
    <path fill="#f5eac0" d="M171 28h19v4h5v19h-5v4h-19v-4h-5V32h5z"/>
    <path fill="#d2dcd1" d="M20 65h18v-3h16v6h19v5H20zM209 57h23v-4h15v7h13v4h-51z"/>
    <path fill="#e9e5c9" d="M30 39h20V29h32v7h22v12H30zM260 31h18V21h35v8h22v12h-75z"/>
    <path fill="#8cae9a" d="M0 133h24v-10h30v-12h32v-12h35v9h29v12h30v13h32v-17h35v-17h38V87h30v10h29v14h30v12h26v102H0z"/>
    <path fill="#6f977c" d="M0 161h37v-11h34v-7h41v10h37v12h38v-14h35v-12h45v-9h34v10h42v13h57v72H0z"/>
    <path fill="#a1b78a" d="M0 185h63v-7h48v-9h41v8h36v12h43v-8h42v-9h38v7h89v46H0z"/>
    <path fill="#d6bc8e" d="M285 158h13v10h-7v13h-15v14h-20v30h-34v-33h24v-16h24v-12h15z"/>
    <path fill="#72523e" d="M270 119h43v45h-43z"/><path fill="#e8d6af" d="M273 122h37v39h-37z"/><path fill="#ab6553" d="M264 122h55v-8h-8v-8h-9v-8h-20v8h-9v8h-9z"/><path fill="#785740" d="M288 140h9v21h-9z"/><path fill="#7ea6b6" d="M277 132h8v9h-8zM300 132h7v9h-7z"/>
    <path fill="#8c5043" d="M264 119h55v3h-55zM273 111h38v2h-38zM282 103h20v2h-20z"/>
    <path fill="#7c8a70" d="M275 161h36v3h-36zM279 141h7v2h-7zM299 141h9v2h-9z"/>
    <path fill="#e9c98e" d="M291 148h2v8h-2z"/>
    <path fill="#6d553e" d="M303 94h5v14h-5z"/>
    {[[50,151],[75,159],[321,152],[341,142],[354,161],[187,161]].map(([x,y],i)=><g key={i}><rect x={x+4} y={y-12} width="3" height="16" fill="#806c4f"/><path d={`M${x} ${y-7}h-3v-7h3v-7h5v-5h6v5h4v7h3v7h-5v3H${x}z`} fill="#547c62"/><rect x={x+1} y={y-16} width="5" height="4" fill="#80a77a"/></g>)}
    {Array.from({length:35},(_,i)=><rect key={i} x={(i*47+11)%400} y={153+(i*13)%28} width={3+i%5} height="1" fill="#7fa285"/>)}
    {Array.from({ length: 65 }, (_, i) => { const x = (i * 73 + 17) % 400; const y = 182 + (i * 19) % 40; return <g key={i}><rect x={x} y={y} width="1" height="4" fill="#587b62"/><rect x={x-1} y={y-1} width="3" height="2" fill={i % 3 === 0 ? '#c57c71' : '#f4db9d'}/></g>; })}
  </svg>;
}
