/** Logical game size; the canvas is always rendered at this resolution. */
export const GAME_W = 1600;
export const GAME_H = 900;

/**
 * How the 1600x900 canvas is placed on screen.
 * CSS transform on the stage element is `translate(tx, ty) rotate(rotationDeg) scale(scale)`
 * with transform-origin 0 0.
 */
export interface StageLayout {
  rotationDeg: 0 | 90;
  scale: number;
  tx: number;
  ty: number;
}

/**
 * Fits the game canvas into a viewport. Portrait viewports on touch devices are
 * rotated 90° clockwise so the game is landscape even when the browser/webview
 * (e.g. WeChat's in-app browser with rotation locked) never rotates the page.
 */
export function computeStageLayout(
  vw: number,
  vh: number,
  allowRotation: boolean,
  gameW: number = GAME_W,
  gameH: number = GAME_H,
): StageLayout {
  if (allowRotation && vh > vw) {
    const scale = Math.min(vh / gameW, vw / gameH);
    return {
      rotationDeg: 90,
      scale,
      tx: (vw + gameH * scale) / 2,
      ty: (vh - gameW * scale) / 2,
    };
  }
  const scale = Math.min(vw / gameW, vh / gameH);
  return {
    rotationDeg: 0,
    scale,
    tx: (vw - gameW * scale) / 2,
    ty: (vh - gameH * scale) / 2,
  };
}

/** Maps viewport (client) coordinates to logical game coordinates. */
export function clientToGame(
  layout: StageLayout,
  clientX: number,
  clientY: number,
): { x: number; y: number } {
  if (layout.rotationDeg === 90) {
    // screen = (tx - s*gy, ty + s*gx)
    return { x: (clientY - layout.ty) / layout.scale, y: (layout.tx - clientX) / layout.scale };
  }
  return { x: (clientX - layout.tx) / layout.scale, y: (clientY - layout.ty) / layout.scale };
}

/** Maps logical game coordinates to viewport (client) coordinates. */
export function gameToClient(
  layout: StageLayout,
  gameX: number,
  gameY: number,
): { x: number; y: number } {
  if (layout.rotationDeg === 90) {
    return { x: layout.tx - layout.scale * gameY, y: layout.ty + layout.scale * gameX };
  }
  return { x: layout.tx + layout.scale * gameX, y: layout.ty + layout.scale * gameY };
}
