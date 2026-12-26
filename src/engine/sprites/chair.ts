import { RoomGeometry } from '../geometry';
import { PALETTE } from '../palette';
import { fillDitherRect, fillPx } from '../renderer';

/** Rear structure: safe to draw before Tiger when she occupies the seat. */
export function drawChairRear(
  ctx: CanvasRenderingContext2D,
  geo: RoomGeometry
): void {
  const { centerX: cx, floorY, targetHeadrestY, seatY } = geo.chair;
  const seatX = geo.chair.seatBounds.x;
  const seatW = geo.chair.seatBounds.width;

  fillDitherRect(ctx, cx - 23, floorY - 2, 46, 4, PALETTE.ink, 0.3);

  // Wide five-spoke wheelbase, fixed to the floor anchor.
  const hubY = floorY - 8;
  fillPx(ctx, cx - 4, hubY - 2, 8, 4, PALETTE.metalMid);
  fillPx(ctx, cx - 3, hubY - 1, 6, 2, PALETTE.metalLight);
  fillPx(ctx, cx - 21, floorY - 4, 18, 2, PALETTE.metalMid);
  fillPx(ctx, cx - 22, floorY - 3, 5, 3, PALETTE.ink);
  fillPx(ctx, cx + 3, floorY - 4, 18, 2, PALETTE.metalMid);
  fillPx(ctx, cx + 17, floorY - 3, 5, 3, PALETTE.ink);
  fillPx(ctx, cx - 2, floorY - 7, 4, 6, PALETTE.metalDark);
  fillPx(ctx, cx - 2, floorY - 2, 4, 2, PALETTE.ink);
  fillPx(ctx, cx - 13, floorY - 7, 11, 2, PALETTE.metalDark);
  fillPx(ctx, cx + 2, floorY - 7, 11, 2, PALETTE.metalDark);

  // Compact hydraulic column; its measured endpoints are shared with debug geometry.
  const columnH = Math.max(4, geo.chair.columnBottomY - geo.chair.columnTopY);
  fillPx(ctx, cx - 3, geo.chair.columnTopY, 6, columnH, PALETTE.ink);
  fillPx(ctx, cx - 2, geo.chair.columnTopY, 4, columnH, PALETTE.metalDark);
  fillPx(ctx, cx - 1, geo.chair.columnTopY, 2, Math.max(2, columnH - 2), PALETTE.metalMid);

  // Substantial curved mesh back with a narrow waist and broad shoulders.
  const neckY = targetHeadrestY + 12;
  const backTopY = neckY + 3;
  const backBottomY = seatY + 3;
  const backH = backBottomY - backTopY;
  for (let row = 0; row < backH; row++) {
    const progress = row / Math.max(1, backH - 1);
    const inset = Math.round(Math.sin(progress * Math.PI) * 3);
    const rowX = cx - 18 + inset;
    const rowW = 36 - inset * 2;
    fillPx(ctx, rowX, backTopY + row, rowW, 1, row === 0 || row === backH - 1 ? PALETTE.ink : PALETTE.metalDark);
    if (row > 1 && row < backH - 2) {
      fillPx(ctx, rowX + 2, backTopY + row, rowW - 4, 1, PALETTE.metalMid);
    }
  }
  for (let my = backTopY + 4; my < backBottomY - 3; my += 3) {
    for (let mx = cx - 12; mx <= cx + 12; mx += 3) {
      fillPx(ctx, mx, my, 1, 1, PALETTE.metalDark);
    }
  }
  const lumbarY = seatY - 13;
  fillPx(ctx, cx - 15, lumbarY, 30, 4, PALETTE.ink);
  fillPx(ctx, cx - 13, lumbarY + 1, 26, 2, PALETTE.metalMid);

  // Separate headrest and neck post; its top aligns with the monitor midpoint.
  fillPx(ctx, cx - 3, targetHeadrestY + 8, 6, 7, PALETTE.ink);
  fillPx(ctx, cx - 2, targetHeadrestY + 8, 4, 7, PALETTE.metalDark);
  fillPx(ctx, cx - 12, targetHeadrestY, 24, 9, PALETTE.ink);
  fillPx(ctx, cx - 11, targetHeadrestY + 1, 22, 7, PALETTE.metalDark);
  fillPx(ctx, cx - 9, targetHeadrestY + 2, 18, 5, PALETTE.metalMid);
  fillPx(ctx, cx - 8, targetHeadrestY + 2, 16, 2, PALETTE.metalLight);

  // Cushion body sits behind Tiger; the front lip is drawn in the foreground pass.
  fillPx(ctx, seatX, seatY, seatW, 8, PALETTE.ink);
  fillPx(ctx, seatX + 1, seatY + 1, seatW - 2, 5, PALETTE.metalMid);
  fillPx(ctx, seatX + 2, seatY + 1, seatW - 4, 2, PALETTE.metalLight);
}

/** Foreground chair pieces that can naturally clip paws/body on the seat. */
export function drawChairFront(
  ctx: CanvasRenderingContext2D,
  geo: RoomGeometry
): void {
  const { seatY } = geo.chair;
  const seatX = geo.chair.seatBounds.x;
  const seatW = geo.chair.seatBounds.width;
  const armY = seatY - 10;

  fillPx(ctx, seatX + 1, seatY + 5, seatW - 2, 2, PALETTE.metalDark);
  fillPx(ctx, seatX - 4, armY + 3, 4, 12, PALETTE.metalDark);
  fillPx(ctx, seatX - 7, armY, 10, 4, PALETTE.ink);
  fillPx(ctx, seatX - 6, armY + 1, 8, 2, PALETTE.metalLight);
  fillPx(ctx, seatX + seatW, armY + 3, 4, 12, PALETTE.metalDark);
  fillPx(ctx, seatX + seatW - 3, armY, 10, 4, PALETTE.ink);
  fillPx(ctx, seatX + seatW - 2, armY + 1, 8, 2, PALETTE.metalLight);
}

export function drawErgonomicChair(
  ctx: CanvasRenderingContext2D,
  geo: RoomGeometry
): void {
  drawChairRear(ctx, geo);
  drawChairFront(ctx, geo);
}
