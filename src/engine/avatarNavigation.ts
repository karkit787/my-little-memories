import { WORLD_ROOM, worldObjects, ISO_SCALE, type Perspective } from './world';
import { AVATAR_ARTWORK_GEOMETRY, type AvatarChairOffset } from './avatarArtwork';
import type { WorldPoint } from './navigation';

const clearance = AVATAR_ARTWORK_GEOMETRY.navigationClearance;
const gridStep = 5;
const catClearance = 20;
export const floorDistance = (a: WorldPoint, b: WorldPoint) => Math.hypot(a.x - b.x, a.depth - b.depth);
export const floorPoint = (x: number, depth: number): WorldPoint => ({ x, depth, elevation: 0 });

/** Inverse of the existing floor mapping, extended across the rear strip of the
 * physical room. The front camera compresses depth near the furniture wall. */
export function avatarFrontPoint(point: WorldPoint): WorldPoint {
  const x = 36 + (205 - point.depth) / .54;
  const depth = point.x < 90 ? 170 + point.x / 22.5
    : point.x <= 104.3 ? 174 + (point.x - 90) / 1.1
    : 187 + (point.x - 104.3) / 4.9;
  return { x, depth, elevation: point.elevation };
}

export function avatarFloorFromScreen(x: number, y: number, view: Perspective): WorldPoint | null {
  if (view === 'front') {
    if (y < 170 || y > 218 || x < 8 || x > 392) return null;
    const physicalX = y < 174 ? (y - 170) * 22.5 : y <= 187 ? 90 + (y - 174) * 1.1 : 104.3 + (y - 187) * 4.9;
    return floorPoint(physicalX, 205 - (x - 36) * .54);
  }
  const difference = (x - 255) / ISO_SCALE;
  const sum = (y - 141) * 2 / ISO_SCALE;
  const point = floorPoint((sum + difference) / 2, (sum - difference) / 2);
  return point.x >= 0 && point.depth >= 0 && point.x <= WORLD_ROOM.width && point.depth <= WORLD_ROOM.depth ? point : null;
}

interface Obstacle { left: number; right: number; near: number; far: number }
function obstaclesFor(chair?: AvatarChairOffset): Obstacle[] {
  return Object.entries(worldObjects).filter(([id]) => id !== 'door').map(([id, object]) => {
    const x = object.x + (id === 'chair' ? chair?.roomX ?? 0 : 0);
    const depth = object.depth + (id === 'chair' ? chair?.roomDepth ?? 0 : 0);
    return { left: x - clearance, right: x + object.width + clearance, far: depth - clearance, near: depth + object.length + clearance };
  });
}
function clearFloor(point: WorldPoint, obstacles: Obstacle[]): boolean {
  if (point.x < clearance || point.x > WORLD_ROOM.width - clearance || point.depth < 24 || point.depth > WORLD_ROOM.depth - clearance) return false;
  return !obstacles.some(box => point.x > box.left && point.x < box.right && point.depth > box.far && point.depth < box.near);
}
export function validAvatarFloor(point: WorldPoint, chair?: AvatarChairOffset, cat?: WorldPoint): boolean {
  return clearFloor(point, obstaclesFor(chair)) && (!cat || floorDistance(point, cat) >= catClearance);
}

/** Intersect a segment with the interior of an inflated furniture rectangle.
 * Touching a clearance boundary is valid, crossing it is prohibited. */
function entersObstacle(a: WorldPoint, b: WorldPoint, box: Obstacle): boolean {
  function interval(start: number, end: number, low: number, high: number): [number, number] | null {
    const delta = end - start;
    if (Math.abs(delta) < 1e-9) return start > low && start < high ? [-Infinity, Infinity] : null;
    const first = (low - start) / delta, second = (high - start) / delta;
    return [Math.min(first, second), Math.max(first, second)];
  }
  const x = interval(a.x, b.x, box.left, box.right);
  const depth = interval(a.depth, b.depth, box.far, box.near);
  return !!x && !!depth && Math.max(0, x[0], depth[0]) < Math.min(1, x[1], depth[1]);
}
function distanceToSegment(point: WorldPoint, a: WorldPoint, b: WorldPoint): number {
  const dx = b.x - a.x, dd = b.depth - a.depth;
  const squareLength = dx * dx + dd * dd;
  const t = squareLength ? Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.depth - a.depth) * dd) / squareLength)) : 0;
  return floorDistance(point, floorPoint(a.x + dx * t, a.depth + dd * t));
}

/** A visibility-smoothed eight-neighbour A* path on the same furniture volumes
 * used by the room renderer. Every diagonal is checked for corner clearance. */
export function planAvatarPath(start: WorldPoint, target: WorldPoint, chair?: AvatarChairOffset, cat?: WorldPoint): WorldPoint[] | null {
  const obstacles = obstaclesFor(chair);
  if (!clearFloor(start, obstacles) || !clearFloor(target, obstacles) || (cat && floorDistance(target, cat) < catClearance)) return null;
  // If Tiger has moved close to the avatar, permit an escape path that never
  // gets closer than their current separation.
  const minimumCatDistance = cat ? Math.min(catClearance, floorDistance(start, cat)) : 0;
  const valid = (p: WorldPoint) => clearFloor(p, obstacles) && (!cat || floorDistance(p, cat) >= minimumCatDistance);
  const lineClear = (a: WorldPoint, b: WorldPoint) => valid(b)
    && !obstacles.some(box => entersObstacle(a, b, box))
    && (!cat || distanceToSegment(cat, a, b) + 1e-6 >= minimumCatDistance);
  if (lineClear(start, target)) return [target];

  const nodes: WorldPoint[] = [];
  for (let x = clearance; x <= WORLD_ROOM.width - clearance; x += gridStep) {
    for (let depth = 24; depth <= WORLD_ROOM.depth - clearance; depth += gridStep) {
      const point = floorPoint(x, depth);
      if (valid(point)) nodes.push(point);
    }
  }
  const key = (point: WorldPoint) => `${point.x},${point.depth}`;
  const grid = new Map(nodes.map(point => [key(point), point]));
  const nearest = nodes.sort((a, b) => floorDistance(a, start) - floorDistance(b, start)).find(point => lineClear(start, point));
  if (!nearest) return null;
  const open = [nearest];
  const cost = new Map([[key(nearest), floorDistance(start, nearest)]]);
  const previous = new Map<string, WorldPoint>();
  const closed = new Set<string>();
  const estimate = (point: WorldPoint) => cost.get(key(point))! + floorDistance(point, target);
  while (open.length) {
    open.sort((a, b) => estimate(b) - estimate(a));
    const current = open.pop()!;
    const id = key(current);
    if (closed.has(id)) continue;
    closed.add(id);
    if (lineClear(current, target)) {
      const raw = [target, current];
      let point = current;
      while (previous.has(key(point))) {
        point = previous.get(key(point))!;
        raw.push(point);
      }
      raw.reverse();
      const path: WorldPoint[] = [];
      let from = start;
      for (let index = 0; index < raw.length;) {
        let last = index;
        while (last + 1 < raw.length && lineClear(from, raw[last + 1])) last++;
        path.push(raw[last]);
        from = raw[last];
        index = last + 1;
      }
      return path;
    }
    for (const dx of [-gridStep, 0, gridStep]) {
      for (const dd of [-gridStep, 0, gridStep]) {
        if (!dx && !dd) continue;
        const next = grid.get(key(floorPoint(current.x + dx, current.depth + dd)));
        if (!next || closed.has(key(next)) || !lineClear(current, next)) continue;
        const nextCost = cost.get(id)! + floorDistance(current, next);
        const nextId = key(next);
        if (nextCost < (cost.get(nextId) ?? Infinity)) {
          cost.set(nextId, nextCost);
          previous.set(nextId, current);
          open.push(next);
        }
      }
    }
  }
  return null;
}
