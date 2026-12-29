import { AVATAR_DIRECTIONS, deskAvatarDirection, getAvatarAnimation, selectAvatarAnimationFrame, type AvatarAction, type AvatarDirection } from './avatarAnimations';
import { avatarFrontPoint, floorDistance, floorPoint, planAvatarPath, validAvatarFloor } from './avatarNavigation';
import { chairPlacement, deskChairOffset, prepareAvatarFrame } from './avatarPlacement';
import { deskInteraction } from './deskInteraction';
import { FRONT_AVATAR_REDUCTION } from './avatarScale';
import { AVATAR_ARTWORK_GEOMETRY, type AvatarArtworkPlacement, type AvatarChairOffset } from './avatarArtwork';
import { ISO_SCALE, projectIso, tigerRoomPoint, worldObjects, type Perspective } from './world';
import type { WorldPoint } from './navigation';
import { updateTigerState, type TigerState } from './tigerFsm';
import type { RoomGeometry } from './geometry';
export type AvatarMode = 'autonomous' | 'manual' | 'hybrid';
export interface AvatarPreferences {
  visible: boolean;
  mode: AvatarMode;
  resumeAfterMs: number;
}
export const DEFAULT_AVATAR_PREFERENCES: AvatarPreferences = { visible: true, mode: 'hybrid', resumeAfterMs: 30000 };
export type AvatarCommand = 'walk' | 'desk' | 'readAlbum' | 'relax' | 'listenMusic' | 'wave' | 'glasses' | 'stretch' | 'petTiger' | 'playTiger' | 'sitTiger' | 'lapTiger' | 'window';
interface Request {
  command: AvatarCommand;
  target?: WorldPoint;
  manual: boolean;
}
export interface CharacterState {
  id: string;
  appearance: string;
  outfit: string;
  position: WorldPoint;
  direction: AvatarDirection;
  heading: WorldPoint;
  support: 'floor' | 'chairSeat';
  action: AvatarAction;
  elapsedMs: number;
  remainingMs: number;
  destination: WorldPoint | null;
  path: WorldPoint[];
  request: Request | null;
  queued: Request | null;
  manualRemainingMs: number;
  tigerHold: boolean;
  chairProgress: number;
  chairShift: number;
  deskStage: 'typing' | 'toMouse' | 'mouse' | 'toKeyboard';
  blockedMs: number;
  lastCommand: AvatarCommand | null;
  interactionOffset: {
    x: number;
    depth: number;
  };
  interactionBlend: number;
  frontCorrection: {
    x: number;
    depth: number;
  };
}
const chair = worldObjects.chair;
const shelf = worldObjects.shelfRight;
const clearance = AVATAR_ARTWORK_GEOMETRY.navigationClearance;
const deskApproach = floorPoint(chair.x + chair.width + clearance + 1, chair.depth + chair.length + 4);
const albumApproach = floorPoint(shelf.x + shelf.width / 4, shelf.depth + shelf.length + clearance + 14);
const windowApproach = floorPoint(shelf.x + shelf.width / 2, shelf.depth + shelf.length + clearance + 5);
const catApproachDistance = 29;
const catCommands = new Set<AvatarCommand>(['petTiger', 'playTiger', 'sitTiger', 'lapTiger']);
const STAND_DURATION = getAvatarAnimation('sitDown', 'front').durationMs;
export function createCharacterState(): CharacterState {
  return { id: 'personal-avatar', appearance: 'concept-a-30', outfit: 'cream-charcoal', position: floorPoint(135, 160), direction: 'front', heading: floorPoint(1, 0), support: 'floor', action: 'idle', elapsedMs: 0, remainingMs: 3500, destination: null, path: [], request: null, queued: null, manualRemainingMs: 0, tigerHold: false, chairProgress: 0, chairShift: 0, deskStage: 'typing', blockedMs: 0, lastCommand: null, interactionOffset: { x: 0, depth: 0 }, interactionBlend: 0, frontCorrection: { x: 0, depth: 0 } };
}
function action(state: CharacterState, value: AvatarAction, duration: number) { state.action = value; state.elapsedMs = 0; state.remainingMs = duration; }
function stop(state: CharacterState) { state.path = []; state.destination = null; state.request = null; state.tigerHold = false; state.blockedMs = 0; action(state, 'idle', 3500); }
export function characterNavigationOrigin(state: CharacterState) { return state.support === 'chairSeat' ? deskApproach : state.position; }
export function characterChairReserved(state: CharacterState) { return state.support === 'chairSeat' || state.request?.command === 'desk'; }
export function characterChairOffset(state: CharacterState): AvatarChairOffset | undefined {
  if (state.chairProgress <= 0)
    return;
  const keyboard = deskChairOffset('typing', FRONT_AVATAR_REDUCTION), mouse = deskChairOffset('mouse', FRONT_AVATAR_REDUCTION);
  const blend = (a: number, b: number) => a + (b - a) * state.chairShift;
  const offset = { frontX: blend(keyboard.frontX, mouse.frontX), roomX: blend(keyboard.roomX, mouse.roomX), roomDepth: blend(keyboard.roomDepth, mouse.roomDepth) };
  return { frontX: Math.round(offset.frontX * state.chairProgress), roomX: Math.round(offset.roomX * state.chairProgress), roomDepth: Math.round(offset.roomDepth * state.chairProgress) };
}
function floorCat(tiger: TigerState) { return tiger.surface === 'floor' && tiger.behavior !== 'jumping' && tiger.behavior !== 'preparingJump' ? tigerRoomPoint(tiger) : undefined; }
function face(state: CharacterState, target: WorldPoint) {
  const dx = target.x - state.position.x, dd = target.depth - state.position.depth;
  if (Math.hypot(dx, dd) < .01)
    return;
  state.heading = floorPoint(dx, dd);
  const a = avatarFrontPoint(state.position), b = avatarFrontPoint(target);
  state.direction = screenDirection(b.x - a.x, b.depth - a.depth);
}
function screenDirection(x: number, y: number): AvatarDirection { return AVATAR_DIRECTIONS[(Math.round(Math.atan2(x, y) / (Math.PI / 4)) + 8) % 8]; }
function arrive(state: CharacterState, tiger: TigerState) {
  const request = state.request;
  state.path = [];
  state.destination = null;
  state.blockedMs = 0;
  if (!request || request.command === 'walk') {
    stop(state);
    return;
  }
  state.lastCommand = request.command;
  if (request.command === 'desk') {
    if (tiger.surface === 'chairSeat' || tiger.activeJump?.to === 'chairSeat' || tiger.route.some(r => r.to === 'chairSeat')) {
      stop(state);
      return;
    }
    state.support = 'chairSeat';
    state.heading = deskInteraction.heading;
    state.direction = deskAvatarDirection('front');
    state.chairShift = 0;
    state.interactionBlend = 0;
    state.deskStage = 'typing';
    action(state, 'sitDown', STAND_DURATION);
    return;
  }
  if (catCommands.has(request.command)) {
    const cat = floorCat(tiger);
    if (!cat || floorDistance(cat, state.position) > 39) {
      stop(state);
      return;
    }
    state.tigerHold = true;
    tiger.pose = 'sit';
    tiger.behavior = 'idle';
    tiger.walkTarget = null;
    tiger.route = [];
    tiger.stateTimerMs = 6500;
    tiger.elapsedInStateMs = 0;
    face(state, cat);
    if (request.command === 'petTiger' || request.command === 'playTiger') {
      action(state, 'crouchTiger', 1000);
      return;
    }
    if (request.command === 'lapTiger') {
      const near = floorPoint(state.position.x, state.position.depth + 12), target = avatarFrontPoint(near);
      tiger.walkTarget = { x: target.x, depth: target.depth, elevation: 0 };
      tiger.behavior = 'walking';
      tiger.pose = 'walk';
      state.tigerHold = false;
      action(state, 'sitTiger', 5000);
      return;
    }
    action(state, 'sitTiger', 6500);
    return;
  }
  if (request.command === 'window') {
    state.heading = floorPoint(0, -1);
    state.direction = 'rear';
    action(state, 'idle', 6500);
    return;
  }
  const cmd = request.command as AvatarAction;
  action(state, cmd, ['wave', 'glasses', 'stretch'].includes(cmd) ? getAvatarAnimation(cmd, 'front').durationMs : 9000);
}
function targetFor(state: CharacterState, request: Request, tiger: TigerState): WorldPoint | null {
  if (request.target)
    return request.target;
  if (request.command === 'desk')
    return deskApproach;
  if (request.command === 'readAlbum')
    return albumApproach;
  if (request.command === 'window')
    return windowApproach;
  if (request.command === 'relax')
    return floorPoint(160, 172);
  if (request.command === 'listenMusic')
    return floorPoint(190, 122);
  if (catCommands.has(request.command)) {
    const cat = floorCat(tiger);
    if (!cat || tiger.behavior !== 'idle')
      return null;
    // The existing reaching art faces the cat from the same side in both cameras.
    const options = [floorPoint(cat.x + 2, cat.depth - catApproachDistance), floorPoint(cat.x + 12, cat.depth - 29)];
    return options.find(p => validAvatarFloor(p, undefined, cat)) ?? null;
  }
  return state.position;
}
function begin(state: CharacterState, request: Request, tiger: TigerState): boolean {
  if (request.command === 'walk' && (!request.target || !validAvatarFloor(request.target, undefined, floorCat(tiger))))
    return false;
  if (state.support === 'chairSeat') {
    if (request.command === 'desk' && state.action !== 'standUp') {
      state.queued = null;
      return true;
    }
    state.queued = request;
    state.tigerHold = false;
    if (state.action !== 'standUp' && state.action !== 'sitDown')
      action(state, 'standUp', STAND_DURATION);
    return true;
  }
  const target = targetFor(state, request, tiger);
  if (!target)
    return false;
  const cat = floorCat(tiger);
  const path = floorDistance(state.position, target) < 1 ? [] : planAvatarPath(state.position, target, undefined, cat);
  if (!path)
    return false;
  if (cat && catCommands.has(request.command)) {
    const projected = avatarFrontPoint(target), reach = request.command === 'petTiger' || request.command === 'playTiger';
    state.interactionOffset = { x: tiger.worldX + (reach ? 20 : request.command === 'lapTiger' ? 54 : 44) - projected.x, depth: tiger.worldDepth - 3 - projected.depth };
    state.interactionBlend = 0;
  }
  state.tigerHold = catCommands.has(request.command);
  state.request = request;
  state.path = path;
  state.destination = path.length ? target : null;
  state.blockedMs = 0;
  if (path.length) {
    face(state, path[0]);
    action(state, 'walk', Infinity);
  }
  else
    arrive(state, tiger);
  return true;
}
export function commandCharacter(state: CharacterState, command: AvatarCommand, tiger: TigerState, prefs: AvatarPreferences, target?: WorldPoint): boolean {
  if (!prefs.visible)
    return false;
  const accepted = begin(state, { command, target, manual: true }, tiger);
  if (accepted)
    state.manualRemainingMs = prefs.resumeAfterMs;
  return accepted;
}
export function suspendCharacter(state: CharacterState) {
  if (state.support === 'chairSeat')
    state.position = { ...deskApproach };
  state.support = 'floor';
  state.chairProgress = 0;
  state.chairShift = 0;
  state.interactionBlend = 0;
  state.frontCorrection = { x: 0, depth: 0 };
  state.queued = null;
  stop(state);
}
export function resumeCharacter(state: CharacterState) { state.manualRemainingMs = 0; state.remainingMs = Math.min(state.remainingMs, 1000); }
function chooseRoutine(state: CharacterState, tiger: TigerState, env: {
  hour: number;
  weather: string;
}, random: () => number) {
  const evening = env.hour >= 18 || env.hour < 7, rain = /rain|thunder/i.test(env.weather);
  const choices: Request[] = [{ command: 'walk', target: floorPoint(115 + random() * 90, 70 + random() * 120), manual: false }, { command: 'readAlbum', manual: false }, { command: 'relax', manual: false }, { command: 'listenMusic', manual: false }, { command: 'stretch', manual: false }, { command: 'glasses', manual: false }];
  if (!evening)
    choices.push({ command: 'desk', manual: false }, { command: 'desk', manual: false });
  if (rain)
    choices.push({ command: 'window', manual: false }, { command: 'window', manual: false });
  if (floorCat(tiger))
    choices.push({ command: 'petTiger', manual: false }, { command: 'sitTiger', manual: false }, { command: evening ? 'lapTiger' : 'playTiger', manual: false });
  const offset = Math.floor(random() * choices.length);
  for (let i = 0; i < choices.length; i++) {
    const choice = choices[(offset + i) % choices.length];
    if (choice.command !== state.lastCommand && begin(state, choice, tiger)) {
      state.lastCommand = choice.command;
      return;
    }
  }
  stop(state);
}
export function updateCharacter(state: CharacterState, dtMs: number, tiger: TigerState, prefs: AvatarPreferences, env: {
  hour: number;
  weather: string;
}, random = Math.random) {
  if (!prefs.visible)
    return;
  const dt = Math.min(100, Math.max(0, dtMs));
  state.elapsedMs += dt;
  state.remainingMs -= dt;
  state.manualRemainingMs = Math.max(0, state.manualRemainingMs - dt);
  const correctionRate = Math.min(1, dt / 100);
  state.frontCorrection.x += (state.interactionOffset.x * state.interactionBlend - state.frontCorrection.x) * correctionRate;
  state.frontCorrection.depth += (state.interactionOffset.depth * state.interactionBlend - state.frontCorrection.depth) * correctionRate;
  if (state.action === 'walk') {
    if (state.request && catCommands.has(state.request.command) && state.destination)
      state.interactionBlend = Math.max(0, 1 - floorDistance(state.position, state.destination) / 45);
    else
      state.interactionBlend = Math.max(0, state.interactionBlend - dt / 600);
    const target = state.path[0];
    if (!target) {
      arrive(state, tiger);
      return;
    }
    const distance = floorDistance(state.position, target), step = Math.min(distance, dt * .043);
    const next = distance < .001 ? target : floorPoint(state.position.x + (target.x - state.position.x) * step / distance, state.position.depth + (target.depth - state.position.depth) * step / distance);
    const cat = floorCat(tiger);
    if (cat && floorDistance(next, cat) < 20 && floorDistance(next, cat) < floorDistance(state.position, cat)) {
      state.blockedMs += dt;
      if (state.blockedMs > 650) {
        const path = state.destination && planAvatarPath(state.position, state.destination, undefined, cat);
        if (path) {
          state.path = path;
          state.blockedMs = 0;
        }
        else if (state.blockedMs > 2200)
          stop(state);
      }
      return;
    }
    state.blockedMs = 0;
    face(state, target);
    state.position = next;
    if (distance <= step + .001) {
      state.path.shift();
      if (!state.path.length)
        arrive(state, tiger);
    }
    return;
  }
  if (state.action === 'sitDown')
    state.chairProgress = Math.min(1, state.elapsedMs / STAND_DURATION);
  if (state.action === 'standUp') {
    state.chairProgress = Math.max(0, 1 - state.elapsedMs / STAND_DURATION);
    state.chairShift = Math.max(0, state.chairShift - dt / 1000);
  }
  if (state.action === 'monitor' && state.deskStage === 'toMouse')
    state.chairShift = Math.min(1, state.elapsedMs / 1200);
  if (state.action === 'monitor' && state.deskStage === 'toKeyboard')
    state.chairShift = Math.max(0, 1 - state.elapsedMs / 1200);
  if (state.support === 'floor' && state.request && catCommands.has(state.request.command))
    state.interactionBlend = 1;
  else
    state.interactionBlend = Math.max(0, state.interactionBlend - dt / 600);
  if (state.request?.command === 'lapTiger' && state.action === 'sitTiger') {
    const cat = floorCat(tiger);
    if (cat && floorDistance(cat, state.position) < 16 && tiger.behavior === 'idle') {
      state.tigerHold = true;
      tiger.pose = 'loaf';
      action(state, 'lapTiger', 7000);
      return;
    }
  }
  if (state.support === 'chairSeat')
    state.position = characterPlacement(state, 'isometric').roomPosition;
  if (state.remainingMs > 0)
    return;
  if (state.action === 'sitDown') {
    state.chairProgress = 1;
    action(state, state.queued ? 'standUp' : 'typing', state.queued ? STAND_DURATION : 9000);
    return;
  }
  if (state.action === 'standUp') {
    state.support = 'floor';
    state.chairProgress = 0;
    state.position = { ...deskApproach };
    const queued = state.queued;
    state.queued = null;
    stop(state);
    if (queued)
      begin(state, queued, tiger);
    return;
  }
  if (state.support === 'chairSeat') {
    if (state.deskStage === 'typing') {
      state.deskStage = 'toMouse';
      action(state, 'monitor', 1200);
      return;
    }
    if (state.deskStage === 'toMouse') {
      state.deskStage = 'mouse';
      state.chairShift = 1;
      action(state, 'mouse', 5000);
      return;
    }
    if (state.deskStage === 'mouse') {
      state.deskStage = 'toKeyboard';
      action(state, 'monitor', 1200);
      return;
    }
    action(state, 'standUp', STAND_DURATION);
    return;
  }
  if (state.tigerHold && state.request) {
    if (state.action === 'crouchTiger') {
      action(state, 'reachTiger', 1200);
      return;
    }
    if (state.action === 'reachTiger') {
      action(state, state.request.command === 'playTiger' ? 'playTiger' : 'petTiger', 5000);
      return;
    }
    state.tigerHold = false;
    tiger.stateTimerMs = 5500;
    tiger.elapsedInStateMs = 0;
    stop(state);
    return;
  }
  if (state.request) {
    stop(state);
    return;
  }
  const autonomous = prefs.mode === 'autonomous' || (prefs.mode === 'hybrid' && state.manualRemainingMs === 0);
  if (autonomous)
    chooseRoutine(state, tiger, env, random);
  else
    action(state, 'idle', 1000);
}
export function characterPlacement(state: CharacterState, view: Perspective, reducedMotion = false): AvatarArtworkPlacement {
  const heading = state.heading;
  const direction = state.support === 'chairSeat' ? deskAvatarDirection(view) : view === 'front' ? state.direction : screenDirection(heading.x-heading.depth,(heading.x+heading.depth)/2);
  const clip = getAvatarAnimation(state.action, view, direction), frame = selectAvatarAnimationFrame(clip, state.elapsedMs, reducedMotion);
  if (state.support === 'chairSeat') {
    const seat = chairPlacement(frame, 'typing', view), mouse = chairPlacement(frame, 'mouse', view), progress = state.chairProgress;
    const shift = (a: WorldPoint, b: WorldPoint) => ({ x: a.x + (b.x - a.x) * state.chairShift, depth: a.depth + (b.depth - a.depth) * state.chairShift, elevation: a.elevation + (b.elevation - a.elevation) * state.chairShift });
    seat.frontPosition = shift(seat.frontPosition, mouse.frontPosition);
    seat.roomPosition = shift(seat.roomPosition, mouse.roomPosition);
    const offset = characterChairOffset(state);
    // Match the standing footprint at both ends of the authored sit transition.
    const front = avatarFrontPoint(deskApproach), stand = getAvatarAnimation('sitDown', view).frames[0];
    const first = prepareAvatarFrame(stand, 'sitDown', view, 0);
    const footDeltaY = first.sprite.height - 1 - first.anchor.y;
    const footDeltaX = Math.floor(first.sprite.width / 2) - first.anchor.x;
    const initialFront = { x: front.x - footDeltaX, depth: front.depth - footDeltaY, elevation: 0 };
    const q = projectIso(deskApproach.x, deskApproach.depth), sx = q.x - footDeltaX, sy = q.y - footDeltaY;
    const difference = (sx - 255) / ISO_SCALE, sum = (sy - 141) * 2 / ISO_SCALE;
    const initialRoom = { x: (sum + difference) / 2, depth: (sum - difference) / 2, elevation: 0 };
    const mix = (a: WorldPoint, b: WorldPoint) => ({ x: a.x + (b.x - a.x) * progress, depth: a.depth + (b.depth - a.depth) * progress, elevation: a.elevation + (b.elevation - a.elevation) * progress });
    return { ...seat, chairOffset: offset, frontPosition: mix(initialFront, seat.frontPosition), roomPosition: mix(initialRoom, seat.roomPosition) };
  }
  const prepared = prepareAvatarFrame(frame, state.action, view, state.elapsedMs);
  const frontPosition = avatarFrontPoint(state.position);
  frontPosition.x += state.frontCorrection.x;
  frontPosition.depth += state.frontCorrection.depth;
  return { ...prepared, alreadyRasterized: true, frontPosition, roomPosition: state.position };
}
/** Occasionally substitute a normal floor walk for Tiger's next idle choice.
* The cat keeps its existing FSM and can leave independently after arriving. */
export function maybeApproachCharacter(tiger: TigerState, state: CharacterState, dtMs: number, random = Math.random): void {
  if (state.tigerHold || tiger.surface !== 'floor' || tiger.behavior !== 'idle' || tiger.elapsedInStateMs + dtMs < tiger.stateTimerMs || random() > .14)
    return;
  const center = state.support === 'chairSeat' ? deskApproach : state.position;
  const cat = tigerRoomPoint(tiger);
  if (floorDistance(cat, center) < 42)
    return;
  const choices = [floorPoint(center.x + 28, center.depth), floorPoint(center.x, center.depth + 28), floorPoint(center.x - 28, center.depth)];
  const target = choices.find(p => p.x >= 90 && validAvatarFloor(p, characterChairOffset(state)) && planAvatarPath(cat, p, characterChairOffset(state), center)?.length === 1);
  if (!target)
    return;
  const front = avatarFrontPoint(target);
  tiger.walkTarget = front;
  tiger.route = [];
  tiger.behavior = 'walking';
  tiger.pose = 'walk';
  tiger.environmentalArrivalPose = 'sit';
  tiger.elapsedInStateMs = 0;
}

/** Run the existing Tiger FSM with temporary shared-room reservations. */
export function updateTigerWithCharacter(tiger: TigerState, state: CharacterState, preferences: AvatarPreferences, dt: number, geometry: RoomGeometry, environment: {hour: number; weather: string}) {
  if (!preferences.visible) {
    updateTigerState(tiger, dt, geometry, environment);
    return;
  }
  if (state.tigerHold) return;
  maybeApproachCharacter(tiger, state, dt);
  const before = { ...tiger, route: [...tiger.route] };
  updateTigerState(tiger, dt, geometry, environment);
  // A seated person reserves the chair. Existing in-flight hops can finish.
  if (characterChairReserved(state) && before.behavior === 'idle' && tiger.route.some(hop => hop.to === 'chairSeat')) {
    Object.assign(tiger, before, { stateTimerMs: before.elapsedInStateMs + 2500 });
  }
  const walking = tiger.behavior === 'walking' || tiger.behavior === 'walkingToJump';
  const lapApproach = state.request?.command === 'lapTiger' && state.action === 'sitTiger';
  if (tiger.surface === 'floor' && before.surface === 'floor' && walking && state.support === 'floor' && !lapApproach) {
    const distance = floorDistance(tigerRoomPoint(tiger), state.position);
    const oldDistance = floorDistance(tigerRoomPoint(before), state.position);
    if (distance < 16 && distance < oldDistance) {
      Object.assign(tiger, before, { behavior: 'idle', pose: 'sit', walkTarget: null, route: [], environmentalArrivalPose: undefined, stateTimerMs: 2200, elapsedInStateMs: 0 });
    }
  }
}
