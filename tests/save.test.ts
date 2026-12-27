import { describe, expect, test } from 'vitest';
import { chooseUpgrade, createMatch, endMatch, gainExp, stepMatch } from '../src/sim/match';
import { isMatchSnapshot, restoreMatch, snapshotMatch } from '../src/sim/save';
import type { MatchState } from '../src/sim/types';
import { applyUpgrade, computeStats } from '../src/sim/upgrades';
import { soloState, stepN, ZERO } from './helpers';

function stepBoth(a: MatchState, b: MatchState, steps: number, intent: (i: number) => { x: number; y: number }): void {
  for (let i = 0; i < steps; i++) {
    while (a.status === 'choosing') chooseUpgrade(a, 0);
    while (b.status === 'choosing') chooseUpgrade(b, 0);
    const v = intent(i);
    stepMatch(a, v);
    stepMatch(b, v);
  }
}

describe('snapshotMatch / restoreMatch', () => {
  test('a restored match continues identically to the original (rng state included)', () => {
    const original = createMatch({ seed: 9, difficulty: 'normal' });
    const player = original.archers[0];
    applyUpgrade(player, 'damage');
    applyUpgrade(player, 'wSpike');
    player.hp = 60;
    player.kills = 2;
    for (let i = 0; i < 90; i++) {
      while (original.status === 'choosing') chooseUpgrade(original, 0);
      stepMatch(original, { x: 1, y: 0 });
    }

    const saved = JSON.parse(JSON.stringify(snapshotMatch(original))) as unknown;
    expect(isMatchSnapshot(saved)).toBe(true);
    const restored = restoreMatch(saved as ReturnType<typeof snapshotMatch>);

    const intent = (i: number) => ({ x: Math.sin(i / 40), y: Math.cos(i / 30) });
    stepBoth(original, restored, 900, intent);
    stepBoth(original, restored, 200, () => ZERO);

    expect(snapshotMatch(restored)).toEqual(snapshotMatch(original));
  });

  test('keeps level, exp, kills, stats, weapon, hp, arrow/spike lists and timers', () => {
    const state = soloState();
    const p = state.archers[0];
    p.level = 4;
    p.exp = 33;
    p.kills = 7;
    p.hp = 55;
    applyUpgrade(p, 'wShotgun');
    applyUpgrade(p, 'shield');
    state.time = 123.45;
    state.upgradeQueue.push(['damage', 'speed', 'regen']);
    state.status = 'choosing';

    const snap = snapshotMatch(state);
    const restored = restoreMatch(snap);
    const rp = restored.archers[0];
    expect(rp.level).toBe(4);
    expect(rp.exp).toBe(33);
    expect(rp.kills).toBe(7);
    expect(rp.hp).toBe(55);
    expect(rp.weapon).toBe('shotgun');
    expect(rp.stacks).toEqual(p.stacks);
    expect(rp.stats).toEqual(p.stats);
    expect(restored.time).toBe(123.45);
    expect(restored.status).toBe('choosing');
    expect(restored.upgradeQueue).toEqual([['damage', 'speed', 'regen']]);
    expect(restored.events).toEqual([]);
  });

  test('restore clones the snapshot so later mutations do not leak back', () => {
    const original = createMatch({ seed: 4, difficulty: 'easy' });
    const snap = snapshotMatch(original);
    const restored = restoreMatch(snap);
    restored.archers[0].x = 1234;
    restored.archers[0].stacks.damage = 9;
    expect(snap.archers[0].x).not.toBe(1234);
    expect(snap.archers[0].stacks.damage).toBeUndefined();
  });

  test('a snapshot taken while choosing resumes with the same pending choices', () => {
    const state = soloState();
    gainExp(state, state.archers[0], 50);
    expect(state.status).toBe('choosing');
    const restored = restoreMatch(snapshotMatch(state));
    expect(restored.status).toBe('choosing');
    expect(restored.upgradeQueue).toEqual(state.upgradeQueue);
    chooseUpgrade(restored, 0);
    expect(restored.status).toBe('playing');
    expect(Object.keys(restored.archers[0].stacks)).toHaveLength(1);
  });

  test('a snapshot from before levelHpBonus existed is migrated so max HP stays finite', () => {
    const state = soloState();
    const p = state.archers[0];
    p.level = 5;
    p.stacks = { damage: 2 };
    p.stats = computeStats(p.stacks);
    const snap = JSON.parse(JSON.stringify(snapshotMatch(state))) as Record<string, unknown>;
    for (const a of snap.archers as Record<string, unknown>[]) delete a.levelHpBonus;
    expect(isMatchSnapshot(snap)).toBe(true);
    const restored = restoreMatch(snap as unknown as ReturnType<typeof snapshotMatch>);
    const rp = restored.archers[0];
    expect(rp.levelHpBonus).toBe(80);
    expect(rp.stats.maxHp).toBe(180);
    expect(Number.isFinite(rp.stats.maxHp)).toBe(true);
    gainExp(restored, rp, 500);
    expect(rp.level).toBe(6);
    expect(rp.stats.maxHp).toBe(200);
    expect(Number.isFinite(rp.hp)).toBe(true);
  });

  test('a snapshot with no pending choices resumes as playing; ended matches do not matter', () => {
    const state = soloState();
    stepN(state, ZERO, 10);
    const restored = restoreMatch(snapshotMatch(state));
    expect(restored.status).toBe('playing');
    endMatch(state);
    expect(restoreMatch(snapshotMatch(state)).status).toBe('playing');
  });
});

describe('isMatchSnapshot validation', () => {
  test('accepts a real snapshot', () => {
    expect(isMatchSnapshot(snapshotMatch(createMatch({ seed: 1, difficulty: 'normal' })))).toBe(true);
  });

  test('rejects corrupt or outdated data', () => {
    const good = snapshotMatch(createMatch({ seed: 1, difficulty: 'normal' }));
    expect(isMatchSnapshot(null)).toBe(false);
    expect(isMatchSnapshot('x')).toBe(false);
    expect(isMatchSnapshot({})).toBe(false);
    expect(isMatchSnapshot({ ...good, version: 2 })).toBe(false);
    expect(isMatchSnapshot({ ...good, difficulty: 'nightmare' })).toBe(false);
    expect(isMatchSnapshot({ ...good, time: -1 })).toBe(false);
    expect(isMatchSnapshot({ ...good, rngState: 'x' })).toBe(false);
    expect(isMatchSnapshot({ ...good, arrows: {} })).toBe(false);
    expect(isMatchSnapshot({ ...good, archers: [] })).toBe(false);
    expect(isMatchSnapshot({ ...good, archers: [{ id: 0, isBot: true }] })).toBe(false);
    expect(isMatchSnapshot({ ...good, upgradeQueue: [['damage'], 'x'] })).toBe(false);
  });
});
