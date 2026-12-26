import { describe, expect, test } from 'vitest';
import { clientToGame, computeStageLayout, gameToClient } from '../src/game/stage';

describe('stage layout', () => {
  test('landscape viewport: scale to fit with letterboxing, no rotation', () => {
    expect(computeStageLayout(1600, 900, false)).toEqual({ rotationDeg: 0, scale: 1, tx: 0, ty: 0 });

    const s = 390 / 900; // 844x390 phone
    const phone = computeStageLayout(844, 390, false);
    expect(phone.rotationDeg).toBe(0);
    expect(phone.scale).toBeCloseTo(s);
    expect(phone.tx).toBeCloseTo((844 - 1600 * s) / 2);
    expect(phone.ty).toBeCloseTo(0);

    const tall = computeStageLayout(1200, 900, false); // width-limited
    expect(tall.scale).toBeCloseTo(1200 / 1600);
    expect(tall.tx).toBeCloseTo(0);
    expect(tall.ty).toBeCloseTo((900 - 900 * (1200 / 1600)) / 2);
  });

  test('portrait touch viewport: rotates 90° clockwise and fills the screen', () => {
    const l = computeStageLayout(390, 844, true);
    const s = 390 / 900; // width-limited after rotation
    expect(l.rotationDeg).toBe(90);
    expect(l.scale).toBeCloseTo(s);
    // After translate(tx, ty) rotate(90deg) scale(s): screen = (tx - s*gy, ty + s*gx)
    expect(l.tx).toBeCloseTo(390);
    expect(l.ty).toBeCloseTo((844 - 1600 * s) / 2);
    expect(l.tx - 900 * s).toBeCloseTo(0); // left edge of rotated game
    expect(l.ty + 1600 * s).toBeCloseTo(844 - (844 - 1600 * s) / 2); // bottom edge
  });

  test('portrait viewport without touch support stays unrotated (desktop window)', () => {
    const l = computeStageLayout(500, 900, false);
    expect(l.rotationDeg).toBe(0);
    expect(l.scale).toBeCloseTo(500 / 1600);
    expect(l.tx).toBeCloseTo(0);
    expect(l.ty).toBeCloseTo((900 - 900 * (500 / 1600)) / 2);
  });

  test('gameToClient and clientToGame map the game centre to the viewport centre', () => {
    const cases: [number, number, boolean][] = [
      [1600, 900, false],
      [844, 390, false],
      [390, 844, true],
      [768, 1024, true],
    ];
    for (const [vw, vh, rotate] of cases) {
      const l = computeStageLayout(vw, vh, rotate);
      const c = gameToClient(l, 800, 450);
      expect(c.x).toBeCloseTo(vw / 2);
      expect(c.y).toBeCloseTo(vh / 2);
    }
  });

  test('gameToClient and clientToGame are inverses at the game corners', () => {
    const cases: [number, number, boolean][] = [
      [1600, 900, false],
      [844, 390, false],
      [390, 844, true],
      [768, 1024, true],
    ];
    for (const [vw, vh, rotate] of cases) {
      const l = computeStageLayout(vw, vh, rotate);
      for (const [gx, gy] of [
        [0, 0],
        [1600, 0],
        [0, 900],
        [1600, 900],
        [123, 456],
      ]) {
        const c = gameToClient(l, gx, gy);
        // Every game corner lands inside the viewport.
        expect(c.x).toBeGreaterThanOrEqual(-1e-6);
        expect(c.x).toBeLessThanOrEqual(vw + 1e-6);
        expect(c.y).toBeGreaterThanOrEqual(-1e-6);
        expect(c.y).toBeLessThanOrEqual(vh + 1e-6);
        const g = clientToGame(l, c.x, c.y);
        expect(g.x).toBeCloseTo(gx);
        expect(g.y).toBeCloseTo(gy);
      }
    }
  });
});
