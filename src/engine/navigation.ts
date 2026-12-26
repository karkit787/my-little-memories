import { RectBounds, RoomGeometry } from './geometry';

export type SurfaceId = 'floor' | 'chairSeat' | 'desktop';
export type TraversalAction = 'walk' | 'jumpUp' | 'jumpDown';

export interface WorldPoint {
  x: number;
  depth: number;
  elevation: number;
}

export interface NavConnection {
  id: string;
  from: SurfaceId;
  to: SurfaceId;
  action: TraversalAction;
  takeoffPoint: WorldPoint;
  landingPoint: WorldPoint;
}

export interface NavSurface {
  id: SurfaceId;
  walkBounds: RectBounds;
  depthRange: { near: number; far: number };
  elevation: number;
  connections: NavConnection[];
}

export interface NavGraph {
  surfaces: Record<SurfaceId, NavSurface>;
}

function chooseDesktopLandingX(geo: RoomGeometry, fromX: number, facingRight = true): number | null {
  const candidates = geo.desk.landingRegions
    .filter((region) => region.valid && region.width >= 2)
    .map((region) => ({
      x: region.x + region.width / 2,
      preferred: facingRight ? region.x >= fromX : region.x <= fromX,
    }))
    .sort((a, b) => Number(b.preferred) - Number(a.preferred) || Math.abs(a.x - fromX) - Math.abs(b.x - fromX));
  return candidates[0]?.x ?? null;
}

/** Derive the Floor <-> Chair <-> Desktop graph from corrected furniture geometry. */
export function buildNavGraph(geo: RoomGeometry, facingRight = true): NavGraph {
  const floorTakeoff: WorldPoint = {
    x: geo.isMobile ? geo.chair.centerX + 32 : geo.chair.centerX - 34,
    depth: geo.chair.floorY + 5,
    elevation: 0,
  };
  const chairPoint: WorldPoint = {
    x: geo.chair.centerX,
    depth: geo.chair.seatDepth,
    elevation: geo.chair.seatElevation,
  };
  const deskLandingX = chooseDesktopLandingX(geo, chairPoint.x, facingRight);
  const deskPoint: WorldPoint | null = deskLandingX === null ? null : {
    x: deskLandingX,
    depth: geo.desk.surfaceDepth,
    elevation: geo.desk.surfaceElevation,
  };

  const floorBounds: RectBounds = geo.isMobile
    ? { x: 24, y: geo.floorY + 6, width: 170, height: 46 }
    : { x: 36, y: geo.floorY + 6, width: 290, height: 36 };
  const chairBounds: RectBounds = {
    x: geo.chair.seatBounds.x + 7,
    y: chairPoint.depth - chairPoint.elevation,
    width: geo.chair.seatBounds.width - 14,
    height: 2,
  };

  const floorToChair: NavConnection = {
    id: 'floor-to-chair', from: 'floor', to: 'chairSeat', action: 'jumpUp',
    takeoffPoint: floorTakeoff, landingPoint: chairPoint,
  };
  const chairToFloor: NavConnection = {
    id: 'chair-to-floor', from: 'chairSeat', to: 'floor', action: 'jumpDown',
    takeoffPoint: chairPoint, landingPoint: floorTakeoff,
  };
  const chairConnections: NavConnection[] = [chairToFloor];
  const desktopConnections: NavConnection[] = [];

  if (deskPoint) {
    chairConnections.push({
      id: 'chair-to-desktop', from: 'chairSeat', to: 'desktop', action: 'jumpUp',
      takeoffPoint: chairPoint, landingPoint: deskPoint,
    });
    desktopConnections.push({
      id: 'desktop-to-chair', from: 'desktop', to: 'chairSeat', action: 'jumpDown',
      takeoffPoint: deskPoint, landingPoint: chairPoint,
    });
  }

  return {
    surfaces: {
      floor: {
        id: 'floor', walkBounds: floorBounds,
        depthRange: { far: floorBounds.y, near: floorBounds.y + floorBounds.height },
        elevation: 0, connections: [floorToChair],
      },
      chairSeat: {
        id: 'chairSeat', walkBounds: chairBounds,
        depthRange: { far: geo.chair.seatDepth - 1, near: geo.chair.seatDepth + 2 },
        elevation: geo.chair.seatElevation, connections: chairConnections,
      },
      desktop: {
        id: 'desktop', walkBounds: geo.desk.walkBounds,
        depthRange: { far: geo.desk.surfaceDepth - 2, near: geo.desk.surfaceDepth + 2 },
        elevation: geo.desk.surfaceElevation, connections: desktopConnections,
      },
    },
  };
}

export function planSurfaceRoute(graph: NavGraph, from: SurfaceId, to: SurfaceId): NavConnection[] {
  if (from === to) return [];
  const queue: Array<{ id: SurfaceId; path: NavConnection[] }> = [{ id: from, path: [] }];
  const visited = new Set<SurfaceId>([from]);
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const connection of graph.surfaces[current.id].connections) {
      if (visited.has(connection.to)) continue;
      const path = [...current.path, connection];
      if (connection.to === to) return path;
      visited.add(connection.to);
      queue.push({ id: connection.to, path });
    }
  }
  return [];
}
