import { describe, expect, test } from 'vitest';
import { DIFFICULTY_PARAMS } from '../src/sim/config';

const deg = (d: number) => (d * Math.PI) / 180;

describe('DIFFICULTY_PARAMS', () => {
  test('easy: ±15° aim error, 0.5s reaction, 30% dodge', () => {
    expect(DIFFICULTY_PARAMS.easy.aimErrorRad).toBeCloseTo(deg(15));
    expect(DIFFICULTY_PARAMS.easy.reaction).toBe(0.5);
    expect(DIFFICULTY_PARAMS.easy.dodgeChance).toBe(0.3);
  });

  test('normal: ±8° aim error, 0.3s reaction, 60% dodge', () => {
    expect(DIFFICULTY_PARAMS.normal.aimErrorRad).toBeCloseTo(deg(8));
    expect(DIFFICULTY_PARAMS.normal.reaction).toBe(0.3);
    expect(DIFFICULTY_PARAMS.normal.dodgeChance).toBe(0.6);
  });

  test('hard: ±3° aim error, 0.15s reaction, 90% dodge', () => {
    expect(DIFFICULTY_PARAMS.hard.aimErrorRad).toBeCloseTo(deg(3));
    expect(DIFFICULTY_PARAMS.hard.reaction).toBe(0.15);
    expect(DIFFICULTY_PARAMS.hard.dodgeChance).toBe(0.9);
  });
});
