'use client';

import { useEffect, useRef } from 'react';
import { AtmosphereController, DEFAULT_ATMOSPHERE } from '@/engine/atmosphere';
import { ARTWORK_SIZE, ArtworkAsset, renderIsometric } from '@/engine/isometric';
import { buildAlbumVisuals, DESKTOP_SIZE, renderFrontArtworkPreview } from '@/engine/roomScene';
import { createInitialTigerState } from '@/engine/tigerFsm';
import { computeRoomGeometry } from '@/engine/geometry';
import { createInitialParticles } from '@/engine/particles';
import { cropCanvas } from '@/engine/pixelArt';
import { MOCK_ALBUMS } from '@/data/mockAlbums';
import './showcase.css';

const examples:{id:ArtworkAsset;label:string}[]=[
  {id:'desk',label:'Standing desk and accessories'},
  {id:'chair',label:'Ergonomic chair'},
  {id:'shelf',label:'Bookshelf'},
  {id:'album',label:'Decorated album spine'},
  {id:'tiger',label:'Tiger'},
  {id:'floor',label:'Walnut floor'},
];

function Preview({asset,perspective}:{asset:ArtworkAsset;perspective:'front'|'isometric'}){
  const native=useRef<HTMLCanvasElement>(null);
  const enlarged=useRef<HTMLCanvasElement>(null);
  const sizeLabel=useRef<HTMLSpanElement>(null);
  useEffect(()=>{
    const size=perspective==='front'?DESKTOP_SIZE:ARTWORK_SIZE;
    const canvas=document.createElement('canvas');
    canvas.width=size.width;canvas.height=size.height;
    const ctx=canvas.getContext('2d');
    if(!ctx)return;
    ctx.imageSmoothingEnabled=false;
    const controller=new AtmosphereController();
    const environment=controller.update(12,{...DEFAULT_ATMOSPHERE,weather:'Clear',reducedMotion:true},0,0);
    const tiger=createInitialTigerState(computeRoomGeometry());tiger.pose='humanSit';
    const frame={timeOfDay:'afternoon' as const,environment,albums:buildAlbumVisuals(MOCK_ALBUMS),hoveredId:null,openingId:null,particles:createInitialParticles(),tiger,elapsedMs:0};
    if(perspective==='front')renderFrontArtworkPreview(ctx,frame,asset);
    else renderIsometric(ctx,frame,asset);
    const cropped=cropCanvas(canvas).canvas;
    for(const [ref,scale] of [[native,1],[enlarged,asset==='tiger'||asset==='album'?4:2]] as const){
      const output=ref.current;if(!output)continue;
      output.width=cropped.width;output.height=cropped.height;
      const paint=output.getContext('2d');if(!paint)continue;
      paint.imageSmoothingEnabled=false;paint.drawImage(cropped,0,0);
      output.style.width=cropped.width*scale+'px';
      output.style.height=cropped.height*scale+'px';
    }
    if(sizeLabel.current)sizeLabel.current.textContent=cropped.width+' x '+cropped.height+' px';
  },[asset,perspective]);
  return (
    <div className="artwork-preview">
      <header><strong>{perspective==='front'?'Front 2.5D':'Isometric'}</strong><span ref={sizeLabel}/></header>
      <div className="artwork-native"><canvas ref={native} aria-label={perspective+' '+asset+', native resolution'}/><span>1x</span></div>
      <div className="artwork-enlarged"><canvas ref={enlarged} aria-label={perspective+' '+asset+', enlarged'}/><span>{asset==='tiger'||asset==='album'?'4x':'2x'}</span></div>
    </div>
  );
}

export function ArtworkShowcase(){
  return <main className="artwork-showcase">
    <h1>Bedroom artwork comparison</h1>
    <p>Original sprites and isometric assets - native pixels and enlarged nearest-neighbour previews - clear midday</p>
    {examples.map(example=><section className="artwork-row" key={example.id} data-asset={example.id}><h2>{example.label}</h2><div className="artwork-pair"><Preview asset={example.id} perspective="front"/><Preview asset={example.id} perspective="isometric"/></div></section>)}
  </main>;
}

