import { describe, expect, test } from 'vitest';
import {
  cameraClampBounds,
  clampCamera,
  worldToScreen,
} from '../src/game/render/camera';

const ARENA_W = 2400;
const ARENA_H = 1350;
const VIEW_W = 1600;
const VIEW_H = 900;
const ZOOM = 1.75;
const MARGIN = 160;

const bounds = cameraClampBounds(ARENA_W, ARENA_H, VIEW_W, VIEW_H, ZOOM, MARGIN);

function screenAt(wx: number, wy: number) {
  const cam = clampCamera(wx, wy, bounds);
  return worldToScreen(wx, wy, cam.x, cam.y, VIEW_W, VIEW_H, ZOOM);
}

describe('camera clamp', () => {
  test('follows the focus point in the middle of the arena', () => {
    const cam = clampCamera(1200, 675, bounds);
    expect(cam).toEqual({ x: 1200, y: 675 });
  });

  test('keeps the player at least margin*zoom away from every screen edge', () => {
    const safeMin = MARGIN * ZOOM; // 280px
    const corners = [
      [0, 0],
      [ARENA_W, 0],
      [0, ARENA_H],
      [ARENA_W, ARENA_H],
      [ARENA_W - 5, 40],
      [2360, 30],
    ];
    for (const [wx, wy] of corners) {
      const s = screenAt(wx, wy);
      expect(s.x).toBeGreaterThanOrEqual(safeMin - 1e-6);
      expect(s.x).toBeLessThanOrEqual(VIEW_W - safeMin + 1e-6);
      expect(s.y).toBeGreaterThanOrEqual(safeMin - 1e-6);
      expect(s.y).toBeLessThanOrEqual(VIEW_H - safeMin + 1e-6);
    }
  });

  test('the player stays clear of the HUD bar and the joystick zone at the worst corners', () => {
    // Top corners: below the 124px HUD bar.
    expect(screenAt(0, 0).y).toBeGreaterThan(124);
    expect(screenAt(ARENA_W, 0).y).toBeGreaterThan(124);
    // Bottom-left corner (joystick zone: x <= 268, y >= 330): player is right of the joystick.
    const bl = screenAt(0, ARENA_H);
    expect(bl.x).toBeGreaterThan(268);
    expect(bl.y).toBeLessThan(VIEW_H - 124);
  });

  test('the view never shows more than edge margin past the arena border', () => {
    const halfW = VIEW_W / 2 / ZOOM;
    const halfH = VIEW_H / 2 / ZOOM;
    expect(bounds.minX - halfW).toBeCloseTo(-MARGIN, 6);
    expect(bounds.minY - halfH).toBeCloseTo(-MARGIN, 6);
    expect(bounds.maxX + halfW - ARENA_W).toBeCloseTo(MARGIN, 6);
    expect(bounds.maxY + halfH - ARENA_H).toBeCloseTo(MARGIN, 6);
  });
});
