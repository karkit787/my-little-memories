import { chairSurface, desktopSurface, deskAttachments, surfacePoint, worldObjects, projectIso, type SurfaceAttachment } from '../../src/engine/world';
import type { WorldPoint } from '../../src/engine/navigation';

function contact(attachment: SurfaceAttachment, u = attachment.width / 2, v = attachment.length / 2, height = attachment.height): WorldPoint {
  return surfacePoint(attachment.surface, attachment.u + u, attachment.v + v, height);
}
const monitor = contact(deskAttachments.monitor, undefined, undefined, deskAttachments.monitor.height * .65);
const keyboard = contact(deskAttachments.keyboard);
const originalSeat = surfacePoint(chairSurface, chairSurface.width / 2, chairSurface.length / 2);
// The front lip of the cushion meets the front edge of the desk. Centre the chair on the monitor.
const seat = { x: desktopSurface.origin.x + desktopSurface.length + worldObjects.chair.width / 2, depth: monitor.depth, elevation: originalSeat.elevation };
const distance = Math.hypot(monitor.x - seat.x, monitor.depth - seat.depth);
const forward = { x: (monitor.x - seat.x) / distance, depth: (monitor.depth - seat.depth) / distance };
const right = { x: forward.depth, depth: -forward.x };

/** Chair-local construction coordinates. Forward is toward the screen; positive lateral is the person's right. */
export function seatedPoint(f: number, lateral: number, z: number): WorldPoint {
  return { x: seat.x + f * forward.x + lateral * right.x, depth: seat.depth + f * forward.depth + lateral * right.depth, elevation: z };
}
export const seatedRig = {
  seat, originalSeat, forward, right, monitor, keyboard,
  chairFront: seatedPoint(worldObjects.chair.width / 2, 0, seat.elevation),
  chairBack: seatedPoint(-worldObjects.chair.width / 2, 0, seat.elevation + 30),
  pelvis: seatedPoint(-6, 0, seat.elevation + 6),
  lumbar: seatedPoint(-7, 0, seat.elevation + 16),
  chest: seatedPoint(-6, 0, seat.elevation + 28),
  neck: seatedPoint(-5, 0, seat.elevation + 35),
  head: seatedPoint(-3, 0, seat.elevation + 51),
  leftShoulder: seatedPoint(-5, -11, seat.elevation + 30),
  rightShoulder: seatedPoint(-5, 11, seat.elevation + 30),
  leftElbow: seatedPoint(9, -11, 39),
  rightElbow: seatedPoint(9, 11, 39),
  leftWrist: contact(deskAttachments.keyboard, deskAttachments.keyboard.width * .25, deskAttachments.keyboard.length - .5, 4),
  rightWrist: contact(deskAttachments.keyboard, deskAttachments.keyboard.width * .75, deskAttachments.keyboard.length - .5, 4),
  leftHand: contact(deskAttachments.keyboard, deskAttachments.keyboard.width * .25, deskAttachments.keyboard.length * .55, 3),
  rightHand: contact(deskAttachments.keyboard, deskAttachments.keyboard.width * .75, deskAttachments.keyboard.length * .55, 3),
  mouse: contact(deskAttachments.mouse),
  leftHip: seatedPoint(-6, -6.5, seat.elevation + 5),
  rightHip: seatedPoint(-6, 6.5, seat.elevation + 5),
  leftKnee: seatedPoint(23, -7, seat.elevation + 1),
  rightKnee: seatedPoint(23, 7, seat.elevation + 1),
  leftAnkle: seatedPoint(17, -7, 4),
  rightAnkle: seatedPoint(21, 7, 4),
  leftFoot: seatedPoint(24, -7, 0),
  rightFoot: seatedPoint(28, 7, 0),
};
export const skeletonLinks = [
  ['pelvis','lumbar'], ['lumbar','chest'], ['chest','neck'], ['neck','head'],
  ['leftShoulder','rightShoulder'], ['chest','leftShoulder'], ['chest','rightShoulder'],
  ['leftShoulder','leftElbow'], ['leftElbow','leftWrist'], ['leftWrist','leftHand'],
  ['rightShoulder','rightElbow'], ['rightElbow','rightWrist'], ['rightWrist','rightHand'],
  ['leftHip','rightHip'], ['pelvis','leftHip'], ['pelvis','rightHip'],
  ['leftHip','leftKnee'], ['leftKnee','leftAnkle'], ['leftAnkle','leftFoot'],
  ['rightHip','rightKnee'], ['rightKnee','rightAnkle'], ['rightAnkle','rightFoot'],
] as const;
export function projectAnchor(p:WorldPoint) { return projectIso(p.x,p.depth,p.elevation); }
