import { computeRoomGeometry } from './geometry';
export type Perspective = 'front' | 'isometric';
export interface WorldObject {
  id: string; x: number; depth: number; elevation: number;
  width: number; length: number; height: number; orientation: 'x' | 'depth';
  material: 'cream' | 'walnut' | 'metal';
}
export const WORLD_ROOM = { x: 400, near: 225, far: 136, height: 124 };
export const worldGeometry = computeRoomGeometry();
const g = worldGeometry;
export const worldObjects: WorldObject[] = [
  { id:'shelf-left', x:22,depth:137,elevation:0,width:52,length:17,height:72,orientation:'x',material:'cream' },
  { id:'shelf-right', x:78,depth:137,elevation:0,width:52,length:17,height:72,orientation:'x',material:'cream' },
  { id:'desk',x:g.desk.x,depth:137,elevation:0,width:g.desk.width,length:g.desk.surfaceDepth-137+4,height:g.desk.surfaceElevation-2,orientation:'x',material:'walnut' },
  { id:'chair',x:g.chair.seatBounds.x,depth:g.chair.seatDepth-9,elevation:0,width:g.chair.seatBounds.width,length:20,height:g.chair.seatElevation,orientation:'x',material:'metal' },
  { id:'door',x:351,depth:136,elevation:0,width:47,length:2,height:116,orientation:'x',material:'cream' },
  { id:'wardrobe',x:0,depth:165,elevation:0,width:19,length:53,height:104,orientation:'depth',material:'cream' },
];
export function projectIso(x:number, depth:number, elevation=0) {
  return {x: Math.round(75+(x-(depth-136))*.78), y:Math.round(103+(x+depth-136)*.39-elevation*.78)};
}
