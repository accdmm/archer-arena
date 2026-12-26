import { describe, expect, test } from 'vitest';
import { circleRectOverlap, segmentCircleHitT, segmentRectHitT } from '../src/sim/geometry';

const rect = { x: 100, y: 100, w: 100, h: 100 };

describe('circleRectOverlap', () => {
  test('circle fully outside does not overlap', () => {
    expect(circleRectOverlap(50, 50, 10, rect)).toBe(false);
  });

  test('circle inside overlaps', () => {
    expect(circleRectOverlap(150, 150, 10, rect)).toBe(true);
  });

  test('circle touching an edge overlaps, just short does not', () => {
    expect(circleRectOverlap(95, 150, 5, rect)).toBe(true);
    expect(circleRectOverlap(94, 150, 5, rect)).toBe(false);
  });

  test('circle near a corner uses corner distance', () => {
    expect(circleRectOverlap(94, 94, 8.4, rect)).toBe(false);
    expect(circleRectOverlap(94, 94, 8.6, rect)).toBe(true);
  });
});

describe('segmentRectHitT', () => {
  test('segment crossing the rect returns entry t', () => {
    expect(segmentRectHitT(0, 150, 200, 150, rect)).toBeCloseTo(0.5);
  });

  test('segment missing the rect returns null', () => {
    expect(segmentRectHitT(0, 50, 200, 50, rect)).toBeNull();
  });

  test('segment stopping before the rect returns null', () => {
    expect(segmentRectHitT(0, 150, 90, 150, rect)).toBeNull();
  });

  test('segment starting inside returns 0', () => {
    expect(segmentRectHitT(150, 150, 250, 150, rect)).toBe(0);
  });

  test('segment ending inside returns entry t', () => {
    expect(segmentRectHitT(0, 150, 150, 150, rect)).toBeCloseTo(100 / 150);
  });
});

describe('segmentCircleHitT', () => {
  test('segment crossing the circle returns entry t', () => {
    expect(segmentCircleHitT(0, 0, 100, 0, 50, 0, 10)).toBeCloseTo(0.4);
  });

  test('segment missing the circle returns null', () => {
    expect(segmentCircleHitT(0, 20, 100, 20, 50, 0, 10)).toBeNull();
  });

  test('segment starting inside returns 0', () => {
    expect(segmentCircleHitT(50, 0, 100, 0, 50, 0, 10)).toBe(0);
  });

  test('segment ending before the circle returns null', () => {
    expect(segmentCircleHitT(0, 0, 30, 0, 50, 0, 10)).toBeNull();
  });

  test('grazing tangent counts as a hit', () => {
    expect(segmentCircleHitT(0, 10, 100, 10, 50, 0, 10)).toBeCloseTo(0.5);
  });
});
