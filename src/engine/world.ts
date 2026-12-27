import { computeRoomGeometry, BOOKSHELF } from './geometry';
import type { SurfaceId, WorldPoint } from './navigation';
import type { TigerState } from './tigerFsm';
import type { AlbumVisualItem } from './roomScene';
import { CLOSED_LAPTOP, DESK_FRAME, DESKTOP_PC, MECH_KEYBOARD, WHITE_MOUSE } from './sprites/bedroom';

export type Perspective = 'front' | 'isometric';
export const WORLD_ROOM = { width: 235, depth: 225, height: 124 };
export const worldGeometry = computeRoomGeometry();
const g = worldGeometry;

export interface WorldBounds extends WorldPoint {
  width: number;
  length: number;
  height: number;
}
export type SurfaceOrientation = 'rear-wall' | 'left-wall';

/** A furniture-local plane. u follows the wall and v points into the room. */
export interface SupportSurface {
  id: string;
  origin: WorldPoint;
  orientation: SurfaceOrientation;
  width: number;
  length: number;
  rotation?: { radians:number; pivotX:number; pivotDepth:number };
}
export interface SurfaceAttachment {
  id: string;
  surface: SupportSurface;
  u: number;
  v: number;
  width: number;
  length: number;
  height: number;
}

export const worldObjects = {
  shelfLeft: { x: 37, depth: 3, width: BOOKSHELF.width, length: 20, height: BOOKSHELF.height },
  shelfRight: { x: 93, depth: 3, width: BOOKSHELF.width, length: 20, height: BOOKSHELF.height },
  desk: { x: 3, depth: 20, width: 40, length: g.desk.width, height: g.desk.surfaceElevation },
  chair: { x: 47, depth: 48, width: 30, length: g.chair.seatBounds.width, height: g.chair.seatElevation },
  wardrobe: { x: 176, depth: 3, width: 50, length: 28, height: 108 },
  door: { x: 0, depth: 182, width: 2, length: 41, height: g.door.height },
  fan: { x: 154, depth: 18, width: 16, length: 14, height: 55 },
} as const;

export function surfacePoint(surface: SupportSurface, u: number, v: number, elevation = 0): WorldPoint {
  const {origin, orientation} = surface;
  const x=origin.x+(orientation==='rear-wall'?u:v);
  const depth=origin.depth+(orientation==='rear-wall'?v:u);
  const z=origin.elevation+elevation;
  const rotation=surface.rotation;
  if(!rotation)return {x,depth,elevation:z};
  const dx=x-rotation.pivotX,dy=depth-rotation.pivotDepth;
  const c=Math.cos(rotation.radians),s=Math.sin(rotation.radians);
  return {x:rotation.pivotX+dx*c-dy*s,depth:rotation.pivotDepth+dx*s+dy*c,elevation:z};
}
export function attachmentBounds(attachment: SurfaceAttachment): WorldBounds {
  const {surface, u, v, width, length, height} = attachment;
  const corners=[[u,v],[u+width,v],[u+width,v+length],[u,v+length]].map(([a,b])=>surfacePoint(surface,a,b));
  const x=Math.min(...corners.map(p=>p.x)),depth=Math.min(...corners.map(p=>p.depth));
  return {x,depth,elevation:surface.origin.elevation,width:Math.max(...corners.map(p=>p.x))-x,length:Math.max(...corners.map(p=>p.depth))-depth,height};
}
export function fitsSurface(attachment: SurfaceAttachment): boolean {
  const {u,v,width,length,surface} = attachment;
  return u >= 0 && v >= 0 && u + width <= surface.width && v + length <= surface.length;
}

// Front-facing shelves have two 28px compartments separated by 3px boards.
// Retain those proportions and a narrow lower plinth in the room box.
export const SHELF_BOARD_THICKNESS = BOOKSHELF.board;
export const SHELF_SIDE_THICKNESS = BOOKSHELF.side;
const upperShelf=BOOKSHELF.height-BOOKSHELF.topInset-BOOKSHELF.compartmentHeight;
export const SHELF_TOP_SURFACES = [upperShelf, upperShelf-BOOKSHELF.compartmentHeight-BOOKSHELF.compartmentGap] as const;
export const shelfSurfaces = [worldObjects.shelfLeft, worldObjects.shelfRight].map((shelf, unit) =>
  SHELF_TOP_SURFACES.map((elevation, level): SupportSurface => ({
    id: 'shelf-' + unit + '-' + level,
    origin: {x:shelf.x+SHELF_SIDE_THICKNESS, depth:shelf.depth+2, elevation},
    orientation:'rear-wall',
    width:shelf.width-2*SHELF_SIDE_THICKNESS,
    length:shelf.length-2,
  })),
);

export function albumAttachment(album: AlbumVisualItem): SurfaceAttachment {
  const surface = shelfSurfaces[album.unit][album.shelf];
  return {
    id:album.id, surface, u:album.offsetX, v:3,
    width:album.spec.width, length:7+(album.spec.height%3),
    height:Math.min(album.spec.height, BOOKSHELF.compartmentHeight),
  };
}

const desk = worldObjects.desk;
const chair = worldObjects.chair;
export const desktopSurface: SupportSurface = {
  id:'desktop', origin:{x:desk.x,depth:desk.depth,elevation:desk.height},
  orientation:'left-wall',width:desk.length,length:desk.width,
};
export const riserSurface: SupportSurface = {
  id:'monitor-shelf',origin:surfacePoint(desktopSurface,g.desk.shelfX-g.desk.x,0,12),
  orientation:'left-wall',width:g.desk.shelfW,length:13,
};
export const chairSurface: SupportSurface = {
  id:'chair-seat',origin:{x:chair.x,depth:chair.depth,elevation:chair.height},
  orientation:'left-wall',width:chair.length,length:chair.width,
  // A swivel toward the actual monitor centre preserves the desk-facing orientation.
  rotation:{radians:-Math.PI/7.5,pivotX:chair.x+chair.width/2,pivotDepth:chair.depth+chair.length/2},
};
export const floorSurface: SupportSurface = {
  id:'floor',origin:{x:0,depth:0,elevation:0},orientation:'rear-wall',width:WORLD_ROOM.width,length:WORLD_ROOM.depth,
};
const attach = (id:string,surface:SupportSurface,u:number,v:number,width:number,length:number,height:number): SurfaceAttachment =>
  ({id,surface,u,v,width,length,height});
export const deskAttachments = {
  keyboard:attach('keyboard',desktopSurface,g.desk.keyboard.x-g.desk.x,20,MECH_KEYBOARD.width,10,3),
  mouse:attach('mouse',desktopSurface,g.desk.mouse.x-g.desk.x,20,WHITE_MOUSE.width,9,3),
  laptop:attach('laptop',desktopSurface,114,15,CLOSED_LAPTOP.width,15,3),
  photo:attach('photo',desktopSurface,5,3,DESK_FRAME.width,4,11),
  monitor:attach('monitor',riserSurface,g.monitor.x-g.desk.shelfX,3,g.monitor.width,8,g.monitor.height+7),
  lamp:attach('lamp',riserSurface,g.monitor.x-g.desk.shelfX+g.monitor.width+7,3,8,7,35),
  tiger:attach('figurine',riserSurface,4,3,7,7,8),
  duck:attach('duck',riserSurface,15,3,7,7,7),
  plant:attach('plant',riserSurface,riserSurface.width-14,3,9,7,10),
  pc:attach('pc',floorSurface,desk.x+4,desk.depth+desk.length-42,23,DESKTOP_PC.width,Math.min(DESKTOP_PC.height,desk.height-6)),
};
export const shelfDecorations = [
  attach('shelf-plant',shelfSurfaces[0][1],29,6,9,7,10),
  attach('shelf-duck',shelfSurfaces[1][1],33,7,8,7,8),
  attach('shelf-frame',shelfSurfaces[1][1],20,4,12,3,5),
];

export const ISO_SIZE = { width: 780, height: 600 };
export const ISO_SCALE = 1.56;
export function projectIso(x: number, depth: number, elevation = 0) {
  return { x: Math.round(382 + (x - depth) * ISO_SCALE), y: Math.round(212 + (x + depth) * ISO_SCALE / 2 - elevation * ISO_SCALE) };
}

/** Map shared simulation anchors to their physical supports. */
export function roomPoint(surface: SurfaceId, point: WorldPoint) {
  const { x, depth, elevation } = point;
  if (surface === 'desktop') return surfacePoint(desktopSurface,x-g.desk.x,desktopSurface.length-5+depth-g.desk.surfaceDepth,elevation-g.desk.surfaceElevation);
  if (surface === 'chairSeat') return surfacePoint(chairSurface,chairSurface.width/2+x-g.chair.centerX,chairSurface.length/2+depth-g.chair.seatDepth,elevation-g.chair.seatElevation);
  return surfacePoint(floorSurface,90+(depth<=187?(depth-174)*1.1:14.3+(depth-187)*4.9),205-(x-36)*.54,elevation);
}

export function tigerRoomPoint(tiger: TigerState) {
  if (tiger.activeJump && tiger.behavior === 'jumping') {
    const { from, to, takeoffPoint, landingPoint } = tiger.activeJump;
    const a = roomPoint(from, takeoffPoint), b = roomPoint(to, landingPoint);
    const t = tiger.jumpProgress;
    return { x: a.x + (b.x-a.x)*t, depth: a.depth + (b.depth-a.depth)*t, elevation: tiger.elevation + tiger.jumpElevation };
  }
  return roomPoint(tiger.surface, { x: tiger.worldX, depth: tiger.worldDepth, elevation: tiger.elevation });
}
