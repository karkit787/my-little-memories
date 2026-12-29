import { deskAttachments, chairSurface, surfacePoint, projectIso, type SurfaceAttachment, type Perspective } from './world';
import type { WorldPoint } from './navigation';

function contact(attachment: SurfaceAttachment, u = attachment.width / 2, v = attachment.length / 2, height = attachment.height): WorldPoint {
  return surfacePoint(attachment.surface, attachment.u + u, attachment.v + v, height);
}

const keyboard = deskAttachments.keyboard;
const monitor = contact(deskAttachments.monitor, undefined, undefined, deskAttachments.monitor.height * .65);
const originalSeat = surfacePoint(chairSurface, chairSurface.width / 2, chairSurface.length / 2);
const keyboardCenter = contact(keyboard);
// The chair is tucked in beside the desk, between keyboard and mouse.
const seat = { x: keyboardCenter.x + 20, depth: keyboardCenter.depth + 1, elevation: originalSeat.elevation };
const heading = { x: monitor.x - seat.x, depth: monitor.depth - seat.depth, elevation: 0 };

export const deskInteraction = {
  seat, originalSeat, monitor, heading,
  keyboardLeft: contact(keyboard, keyboard.width * .25),
  keyboardRight: contact(keyboard, keyboard.width * .75),
  mouse: contact(deskAttachments.mouse),
  // Both knees point into the open volume beneath the desktop.
  knees: { x: seat.x - 21, depth: seat.depth, elevation: seat.elevation - 3 },
};

export function deskContactOffset(point: WorldPoint) {
  const a = projectIso(seat.x, seat.depth, seat.elevation);
  const b = projectIso(point.x, point.depth, point.elevation);
  return { x: b.x - a.x, y: b.y - a.y };
}

/** Camera-relative heading before the isometric vertical foreshortening. */
export function deskCameraHeading(view: Perspective) {
  return view === 'front' ? { x: -heading.depth, y: heading.x } : { x: heading.x-heading.depth, y: heading.x+heading.depth };
}