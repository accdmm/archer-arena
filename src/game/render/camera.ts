export interface CameraBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Camera-centre bounds for a zoomed player-following camera over an arena.
 * The camera may look up to `edgeMargin` world units past the arena border so
 * the player can never get closer than `edgeMargin * zoom` to the screen edge
 * (which keeps the player clear of the HUD bar and the joystick overlay).
 */
export function cameraClampBounds(
  arenaW: number,
  arenaH: number,
  viewW: number,
  viewH: number,
  zoom: number,
  edgeMargin: number,
): CameraBounds {
  const halfW = viewW / 2 / zoom;
  const halfH = viewH / 2 / zoom;
  return {
    minX: Math.min(halfW - edgeMargin, arenaW / 2),
    maxX: Math.max(arenaW - halfW + edgeMargin, arenaW / 2),
    minY: Math.min(halfH - edgeMargin, arenaH / 2),
    maxY: Math.max(arenaH - halfH + edgeMargin, arenaH / 2),
  };
}

/** Camera centre that follows the focus point, clamped to the bounds. */
export function clampCamera(focusX: number, focusY: number, b: CameraBounds): { x: number; y: number } {
  return { x: clamp(focusX, b.minX, b.maxX), y: clamp(focusY, b.minY, b.maxY) };
}

/** Screen position of a world point for a camera centre at (camX, camY). */
export function worldToScreen(
  wx: number,
  wy: number,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number,
  zoom: number,
): { x: number; y: number } {
  return {
    x: viewW / 2 + (wx - camX) * zoom,
    y: viewH / 2 + (wy - camY) * zoom,
  };
}
