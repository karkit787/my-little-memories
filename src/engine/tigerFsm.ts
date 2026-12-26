import { projectWorldPoint, RoomGeometry } from './geometry';
import {
  buildNavGraph,
  NavConnection,
  planSurfaceRoute,
  SurfaceId,
  WorldPoint,
} from './navigation';
import { TigerPose } from './sprites/tiger';

export type TigerBehaviorState =
  | 'idle'
  | 'walking'
  | 'walkingToJump'
  | 'preparingJump'
  | 'jumping'
  | 'landing'
  | 'recovering';

export type DebugTraversal =
  | 'floor-to-chair'
  | 'chair-to-desktop'
  | 'desktop-to-chair'
  | 'chair-to-floor'
  | 'walk-behind-chair';

export interface TigerState {
  pose: TigerPose;
  behavior: TigerBehaviorState;
  surface: SurfaceId;
  /** Logical horizontal position, camera depth, and physical elevation. */
  worldX: number;
  worldDepth: number;
  elevation: number;
  /** Additional elevation supplied by the parabolic jump arc. */
  jumpElevation: number;
  facingRight: boolean;
  walkTarget: WorldPoint | null;
  route: NavConnection[];
  activeJump: NavConnection | null;
  jumpProgress: number;
  jumpDurationMs: number;
  stateTimerMs: number;
  elapsedInStateMs: number;
  pendingPet: boolean;
  environmentalArrivalPose?: TigerPose;
}

const FLOOR_IDLE_POSES: TigerPose[] = ['humanSit', 'loaf', 'sleep', 'sit', 'bellyUp', 'groom', 'tailFlick'];
const CHAIR_IDLE_POSES: TigerPose[] = ['loaf', 'sit', 'groom', 'tailFlick'];
const DESK_IDLE_POSES: TigerPose[] = ['loaf', 'sit', 'sleep', 'groom'];

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export function getTigerProjectedPaw(state: TigerState): { x: number; y: number } {
  return projectWorldPoint({
    x: state.worldX,
    depth: state.worldDepth,
    elevation: state.elevation + state.jumpElevation,
  });
}

export function getTigerRenderDepth(state: TigerState): number {
  return state.worldDepth;
}

export function createInitialTigerState(geo: RoomGeometry): TigerState {
  const floor = buildNavGraph(geo).surfaces.floor;
  return {
    pose: 'humanSit',
    behavior: 'idle',
    surface: 'floor',
    worldX: floor.walkBounds.x + floor.walkBounds.width * 0.42,
    worldDepth: floor.depthRange.far + (floor.depthRange.near - floor.depthRange.far) * 0.55,
    elevation: 0,
    jumpElevation: 0,
    facingRight: false,
    walkTarget: null,
    route: [],
    activeJump: null,
    jumpProgress: 0,
    jumpDurationMs: 520,
    stateTimerMs: 6500,
    elapsedInStateMs: 0,
    pendingPet: false,
  };
}

function applyPetReaction(state: TigerState): void {
  state.pendingPet = false;
  state.pose = state.pose === 'bellyUp' ? 'humanSit' : 'bellyUp';
  state.behavior = 'idle';
  state.walkTarget = null;
  state.environmentalArrivalPose = undefined;
  state.route = [];
  state.stateTimerMs = 5000;
  state.elapsedInStateMs = 0;
}

export function triggerTigerPet(state: TigerState): void {
  if (state.behavior === 'jumping' || state.behavior === 'preparingJump' || state.behavior === 'landing') {
    state.pendingPet = true;
    return;
  }
  applyPetReaction(state);
}

function pickIdlePoseForSurface(surface: SurfaceId): TigerPose {
  if (surface === 'chairSeat') return pickRandom(CHAIR_IDLE_POSES);
  if (surface === 'desktop') return pickRandom(DESK_IDLE_POSES);
  return pickRandom(FLOOR_IDLE_POSES);
}

function beginRoute(state: TigerState, route: NavConnection[]): void {
  if (route.length === 0) return;
  state.route = route;
  state.walkTarget = { ...route[0].takeoffPoint };
  state.behavior = 'walkingToJump';
  state.pose = 'walk';
  state.elapsedInStateMs = 0;
}

function placeAt(state: TigerState, surface: SurfaceId, point: WorldPoint): void {
  state.surface = surface;
  state.worldX = point.x;
  state.worldDepth = point.depth;
  state.elevation = point.elevation;
  state.jumpElevation = 0;
  state.activeJump = null;
  state.route = [];
  state.walkTarget = null;
  state.environmentalArrivalPose = undefined;
}

/** Deterministic development-only entry point used by keyboard/query controls. */
export function triggerDebugTraversal(
  state: TigerState,
  action: DebugTraversal,
  geo: RoomGeometry
): void {
  const graph = buildNavGraph(geo, action !== 'desktop-to-chair');
  if (action === 'walk-behind-chair') {
    const deskToChair = graph.surfaces.desktop.connections[0];
    if (!deskToChair) return;
    placeAt(state, 'desktop', deskToChair.takeoffPoint);
    state.walkTarget = {
      x: geo.chair.centerX,
      depth: geo.desk.surfaceDepth,
      elevation: geo.desk.surfaceElevation,
    };
    state.behavior = 'walking';
    state.pose = 'walk';
    state.facingRight = state.walkTarget.x >= state.worldX;
    return;
  }

  const [from, to] = action.split('-to-') as [string, string];
  const surfaceMap: Record<string, SurfaceId> = {
    floor: 'floor', chair: 'chairSeat', desktop: 'desktop',
  };
  const source = surfaceMap[from];
  const destination = surfaceMap[to];
  if (!source || !destination) return;
  const route = planSurfaceRoute(graph, source, destination);
  if (route.length === 0) return;
  placeAt(state, source, route[0].takeoffPoint);
  beginRoute(state, route);
}

/** Freeze a deterministic traversal frame for screenshot-based visual inspection. */
export function setDebugTraversalSnapshot(
  state: TigerState,
  action: DebugTraversal,
  progress: number,
  geo: RoomGeometry
): void {
  const t = Math.max(0, Math.min(1, progress));
  triggerDebugTraversal(state, action, geo);
  if (action === 'walk-behind-chair') {
    const target = state.walkTarget;
    if (!target) return;
    state.worldX += (target.x - state.worldX) * t;
    state.worldDepth += (target.depth - state.worldDepth) * t;
    state.elevation += (target.elevation - state.elevation) * t;
    state.walkTarget = null;
    state.behavior = 'idle';
    state.pose = 'sit';
    return;
  }
  const hop = state.route[0];
  if (!hop) return;
  state.route = [];
  state.walkTarget = null;
  state.facingRight = hop.landingPoint.x >= hop.takeoffPoint.x;
  if (t <= 0) {
    state.behavior = 'preparingJump';
    state.pose = 'crouch';
    return;
  }
  if (t >= 1) {
    placeAt(state, hop.to, hop.landingPoint);
    state.behavior = 'landing';
    state.pose = 'land';
    return;
  }
  state.activeJump = hop;
  state.behavior = 'jumping';
  state.pose = hop.action === 'jumpUp' ? 'jumpUp' : 'jumpDown';
  state.jumpProgress = t;
  state.worldX = hop.takeoffPoint.x + (hop.landingPoint.x - hop.takeoffPoint.x) * t;
  state.worldDepth = hop.takeoffPoint.depth + (hop.landingPoint.depth - hop.takeoffPoint.depth) * t;
  state.elevation = hop.takeoffPoint.elevation + (hop.landingPoint.elevation - hop.takeoffPoint.elevation) * t;
  state.jumpElevation = Math.sin(t * Math.PI) * (hop.action === 'jumpUp' ? 18 : 13);
}

export function updateTigerState(state: TigerState, dtMs: number, geo: RoomGeometry, environment?:{hour:number;weather:string}): void {
  const dt = Math.min(dtMs, 100);
  const graph = buildNavGraph(geo, state.facingRight);

  if (state.behavior === 'walking' || state.behavior === 'walkingToJump') {
    const target = state.walkTarget;
    if (!target) {
      state.behavior = 'idle';
      state.pose = pickIdlePoseForSurface(state.surface);
      return;
    }
    const dx = target.x - state.worldX;
    const dd = target.depth - state.worldDepth;
    const de = target.elevation - state.elevation;
    const distance = Math.hypot(dx, dd, de);
    const speed = 0.026;
    if (distance <= 1.2) {
      state.worldX = target.x;
      state.worldDepth = target.depth;
      state.elevation = target.elevation;
      state.walkTarget = null;
      if (state.behavior === 'walkingToJump' && state.route.length > 0) {
        const nextHop = state.route[0];
        state.facingRight = nextHop.landingPoint.x >= nextHop.takeoffPoint.x;
        state.behavior = 'preparingJump';
        state.pose = 'crouch';
        state.stateTimerMs = 420;
        state.elapsedInStateMs = 0;
      } else {
        state.behavior = 'idle';
        state.pose = state.environmentalArrivalPose ?? pickIdlePoseForSurface(state.surface);
        state.environmentalArrivalPose = undefined;
        state.stateTimerMs = 5500 + Math.random() * 5000;
        state.elapsedInStateMs = 0;
      }
    } else {
      state.facingRight = dx > 0.15;
      state.pose = 'walk';
      state.worldX += (dx / distance) * speed * dt;
      state.worldDepth += (dd / distance) * speed * dt;
      state.elevation += (de / distance) * speed * dt;
    }
    return;
  }

  if (state.behavior === 'preparingJump') {
    state.elapsedInStateMs += dt;
    if (state.elapsedInStateMs >= state.stateTimerMs) {
      const hop = state.route.shift() ?? null;
      if (!hop) {
        state.behavior = 'idle';
        state.pose = pickIdlePoseForSurface(state.surface);
        return;
      }
      state.activeJump = hop;
      state.behavior = 'jumping';
      state.pose = hop.action === 'jumpUp' ? 'jumpUp' : 'jumpDown';
      state.jumpProgress = 0;
      const distance = Math.hypot(
        hop.landingPoint.x - hop.takeoffPoint.x,
        hop.landingPoint.depth - hop.takeoffPoint.depth,
        hop.landingPoint.elevation - hop.takeoffPoint.elevation
      );
      state.jumpDurationMs = Math.max(520, Math.min(760, 390 + distance * 4));
      state.elapsedInStateMs = 0;
    }
    return;
  }

  if (state.behavior === 'jumping' && state.activeJump) {
    const hop = state.activeJump;
    state.jumpProgress = Math.min(1, state.jumpProgress + dt / state.jumpDurationMs);
    const t = state.jumpProgress;
    state.worldX = hop.takeoffPoint.x + (hop.landingPoint.x - hop.takeoffPoint.x) * t;
    state.worldDepth = hop.takeoffPoint.depth + (hop.landingPoint.depth - hop.takeoffPoint.depth) * t;
    state.elevation = hop.takeoffPoint.elevation + (hop.landingPoint.elevation - hop.takeoffPoint.elevation) * t;
    state.jumpElevation = Math.sin(t * Math.PI) * (hop.action === 'jumpUp' ? 18 : 13);
    if (t >= 1) {
      placeAt(state, hop.to, hop.landingPoint);
      state.behavior = 'landing';
      state.pose = 'land';
      state.stateTimerMs = 240;
      state.elapsedInStateMs = 0;
    }
    return;
  }

  if (state.behavior === 'landing') {
    state.elapsedInStateMs += dt;
    if (state.elapsedInStateMs >= state.stateTimerMs) {
      state.behavior = 'recovering';
      state.pose = 'sit';
      state.stateTimerMs = 520;
      state.elapsedInStateMs = 0;
    }
    return;
  }

  if (state.behavior === 'recovering') {
    state.elapsedInStateMs += dt;
    if (state.elapsedInStateMs >= state.stateTimerMs) {
      if (state.pendingPet) {
        applyPetReaction(state);
      } else if (state.route.length > 0) {
        beginRoute(state, state.route);
      } else {
        state.behavior = 'idle';
        state.pose = pickIdlePoseForSurface(state.surface);
        state.stateTimerMs = 5500 + Math.random() * 5000;
        state.elapsedInStateMs = 0;
      }
    }
    return;
  }

  state.elapsedInStateMs += dt;
  if (state.elapsedInStateMs < state.stateTimerMs) return;
  if (state.pose === 'sleep') {
    state.pose = 'stretch';
    state.stateTimerMs = 2000;
    state.elapsedInStateMs = 0;
    return;
  }

  const roll = Math.random();
  // Environmental reactions are selected only after the existing idle timer.
  if(environment && roll>=.78 && Math.random()<.65){
    const {hour,weather}=environment;
    if(state.surface==='floor' && (weather.includes('rain')||weather==='Thunderstorm') && Math.random()<.45){
      const floor=graph.surfaces.floor;
      state.walkTarget={x:floor.walkBounds.x+floor.walkBounds.width*.22,depth:floor.depthRange.near-5,elevation:floor.elevation};
      state.environmentalArrivalPose='sit';
      state.behavior='walking';
      state.pose='walk';
      return;
    }
    state.pose=hour<6||hour>=21?'sleep':weather==='Thunderstorm'?'sit':weather.includes('rain')?'loaf':hour>=17&&hour<20?'sit':state.surface==='floor'?'stretch':'loaf';
    state.stateTimerMs=7000+Math.random()*4000;
    state.elapsedInStateMs=0;
    return;
  }
  if (roll < 0.45) {
    const surface = graph.surfaces[state.surface];
    state.walkTarget = {
      x: surface.walkBounds.x + Math.random() * surface.walkBounds.width,
      depth: surface.depthRange.far + Math.random() * (surface.depthRange.near - surface.depthRange.far),
      elevation: surface.elevation,
    };
    state.behavior = 'walking';
    state.pose = 'walk';
  } else if (roll < 0.78) {
    const surfaces: SurfaceId[] = ['floor', 'chairSeat', 'desktop'];
    const destination = pickRandom(surfaces.filter((surface) => surface !== state.surface));
    beginRoute(state, planSurfaceRoute(graph, state.surface, destination));
  } else {
    state.pose = pickIdlePoseForSurface(state.surface);
    state.stateTimerMs = 5500 + Math.random() * 5500;
    state.elapsedInStateMs = 0;
  }
}

export function getTigerSubtitle(state: TigerState): string {
  if (state.behavior === 'jumping') return 'Making a big leap!';
  if (state.behavior === 'preparingJump') return 'Wiggling before takeoff...';
  if (state.pose === 'humanSit') return 'Sitting like a tiny person';
  if (state.pose === 'bellyUp') return 'Showing off her fluffy cream belly';
  if (state.pose === 'loaf') return `Loafing on the ${state.surface === 'chairSeat' ? 'chair' : state.surface}`;
  if (state.pose === 'sleep') return 'Fast asleep';
  if (state.pose === 'stretch') return 'Doing a big stretch';
  if (state.pose === 'groom') return 'Grooming her paws';
  if (state.pose === 'tailFlick') return 'Flicking her fluffy tail';
  if (state.pose === 'walk') return 'Trotting around';
  return `Chilling on the ${state.surface === 'chairSeat' ? 'chair' : state.surface}`;
}
