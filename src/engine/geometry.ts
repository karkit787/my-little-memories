import { MECH_KEYBOARD, WHITE_MOUSE } from './sprites/bedroom';

export const ROOM_SIZE = { width: 400, height: 225 } as const;
export const BOOKSHELF = {width:52,height:72,side:3,board:3,compartmentHeight:28,topInset:4,compartmentGap:4} as const;
export const FLOOR_PLANK = {width:52,depth:9,firstSeam:18,stagger:26} as const;
export const WINDOW_GRID = {majorPanes:3,step:10} as const;

export interface RectBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LandingRegion extends RectBounds {
  id: string;
  valid: boolean;
  reason?: string;
}

export interface RoomGeometry {
  width: number;
  height: number;
  floorY: number;
  door: RectBounds;
  desk: {
    x: number;
    y: number;
    width: number;
    surfaceY: number;
    floorAnchorY: number;
    surfaceDepth: number;
    surfaceElevation: number;
    shelfX: number;
    shelfY: number;
    shelfW: number;
    keyboard: RectBounds;
    mouse: RectBounds;
    walkBounds: RectBounds;
    landingRegions: LandingRegion[];
    obstructedRegions: LandingRegion[];
  };
  monitor: {
    x: number;
    y: number;
    width: number;
    height: number;
    midY: number;
  };
  chair: {
    centerX: number;
    floorY: number;
    depth: number;
    targetHeadrestY: number;
    targetHeight: number;
    seatY: number;
    seatDepth: number;
    seatElevation: number;
    seatBounds: RectBounds;
    bounds: RectBounds;
    occlusionBounds: RectBounds;
    columnTopY: number;
    columnBottomY: number;
  };
}

/** Project a lightweight 2.5D point into the room's canvas coordinates. */
export function projectWorldPoint(point: {
  x: number;
  depth: number;
  elevation: number;
}): { x: number; y: number } {
  return { x: point.x, y: point.depth - point.elevation };
}

/**
 * Single source of truth for furniture, occlusion, and Tiger's navigable geometry.
 * Depth grows towards the camera; elevation raises a point without changing depth.
 */
export function computeRoomGeometry(): RoomGeometry {
  const { width, height } = ROOM_SIZE;
  const floorY = 168;

  const deskX = 192;
  const deskY = 118;
  const deskW = 158;
  const deskFloorAnchorY = 168;
  const desktopSurfaceY = deskY + 2;
  const desktopDepth = 159;
  const desktopElevation = desktopDepth - desktopSurfaceY;

  const shelfX = deskX + 26;
  const shelfY = deskY - 12;
  const shelfW = deskW - 44;

  const monX = shelfX + 26;
  const monY = shelfY - 36;
  const monW = 60;
  const monH = 33;
  const monitorMidY = Math.round(monY + monH / 2);

  // Align the accessories' visible front edges on the same desktop depth.
  const accessoryFrontY = deskY + 7;
  const keyboard: RectBounds = {
    x: monX + (monW - MECH_KEYBOARD.width) / 2,
    y: accessoryFrontY - MECH_KEYBOARD.height,
    width: MECH_KEYBOARD.width,
    height: MECH_KEYBOARD.height,
  };
  const mouse: RectBounds = {
    x: keyboard.x + keyboard.width + 4,
    y: accessoryFrontY - (WHITE_MOUSE.height - 1),
    width: WHITE_MOUSE.width,
    height: WHITE_MOUSE.height,
  };

  // The chair is anchored at its casters; every other dimension is derived upward.
  const chairCenterX = 240;
  const chairFloorY = 182;
  const targetHeadrestY = monitorMidY;
  const targetHeight = chairFloorY - targetHeadrestY;
  const seatY = desktopSurfaceY + 22;
  const seatWidth = 40;
  const seatDepth = chairFloorY - 18;
  const seatElevation = seatDepth - (seatY + 3);
  const chairDepth = seatDepth - 4;
  const chairBounds: RectBounds = {
    x: chairCenterX - 27,
    y: targetHeadrestY,
    width: 54,
    height: targetHeight,
  };

  const walkBounds: RectBounds = {
    x: deskX + 18,
    y: desktopSurfaceY + 2,
    width: deskW - 36,
    height: 2,
  };

  // Landing anchors include Tiger's 24px body clearance. Chair overlap remains
  // walkable after landing but is deliberately not a valid airborne destination.
  const leftLandingX = deskX + 18;
  const rightLandingX = chairBounds.x + chairBounds.width + 14;
  const laptopClearanceX = deskX + 114 - 12;
  const landingRegions: LandingRegion[] = [
    {
      id: 'desktop-left',
      x: leftLandingX,
      y: desktopSurfaceY + 2,
      width: Math.max(0, chairBounds.x - 13 - leftLandingX),
      height: 2,
      valid: true,
    },
    {
      id: 'desktop-right',
      x: rightLandingX,
      y: desktopSurfaceY + 2,
      width: Math.max(0, laptopClearanceX - rightLandingX),
      height: 2,
      valid: true,
    },
  ].filter((region) => region.width >= 2);

  const obstructedRegions: LandingRegion[] = [
    {
      id: 'chair-silhouette',
      x: chairBounds.x - 12,
      y: desktopSurfaceY + 2,
      width: chairBounds.width + 24,
      height: 2,
      valid: false,
      reason: 'visually occluded during landing',
    },
    {
      id: 'monitor-stand',
      x: monX + 9,
      y: desktopSurfaceY + 2,
      width: 42,
      height: 2,
      valid: false,
      reason: 'monitor stand and riser',
    },
    {
      id: 'desktop-accessories',
      x: keyboard.x - 12,
      y: desktopSurfaceY + 2,
      width: mouse.x + mouse.width - keyboard.x + 24,
      height: 2,
      valid: false,
      reason: 'keyboard and mouse',
    },
    {
      id: 'laptop',
      x: deskX + 102,
      y: desktopSurfaceY + 2,
      width: 46,
      height: 2,
      valid: false,
      reason: 'laptop body clearance',
    },
  ];

  return {
    width,
    height,
    floorY,
    door: { x: 351, y: floorY - 116, width: 47, height: 116 },
    desk: {
      x: deskX,
      y: deskY,
      width: deskW,
      surfaceY: desktopSurfaceY,
      floorAnchorY: deskFloorAnchorY,
      surfaceDepth: desktopDepth,
      surfaceElevation: desktopElevation,
      shelfX,
      shelfY,
      shelfW,
      keyboard,
      mouse,
      walkBounds,
      landingRegions,
      obstructedRegions,
    },
    monitor: { x: monX, y: monY, width: monW, height: monH, midY: monitorMidY },
    chair: {
      centerX: chairCenterX,
      floorY: chairFloorY,
      depth: chairDepth,
      targetHeadrestY,
      targetHeight,
      seatY,
      seatDepth,
      seatElevation,
      seatBounds: {
        x: chairCenterX - Math.floor(seatWidth / 2),
        y: seatY,
        width: seatWidth,
        height: 8,
      },
      bounds: chairBounds,
      occlusionBounds: {
        x: chairBounds.x,
        y: targetHeadrestY,
        width: chairBounds.width,
        height: seatY + 10 - targetHeadrestY,
      },
      columnTopY: seatY + 8,
      columnBottomY: chairFloorY - 8,
    },
  };
}
