import { describe, expect, test } from 'vitest';
import { chooseUpgrade, createMatch, stepMatch } from '../src/sim/match';
import { ZERO } from './helpers';

/**
 * Regression guard for auto-aim hit rate: a player who simply chases the nearest bot
 * should land a fair share of shots. With aim lead this is ~37%; without it ~10%.
 */
describe('auto-aim hit rate', () => {
  test('a chasing player lands a fair share of shots on moving bots (lead aim)', () => {
    const state = createMatch({ seed: 11, difficulty: 'normal' });
    const player = state.archers.find((a) => !a.isBot)!;
    let shots = 0;
    let hits = 0;
    for (let i = 0; i < 60 * 60; i++) {
      while (state.status === 'choosing') chooseUpgrade(state, 0);
      let intent = ZERO;
      if (player.alive) {
        let best: { x: number; y: number } | null = null;
        let bd = Infinity;
        for (const b of state.archers) {
          if (b === player || !b.alive) continue;
          const d = Math.hypot(b.x - player.x, b.y - player.y);
          if (d < bd) {
            bd = d;
            best = b;
          }
        }
        if (best && bd >= 150) {
          intent = { x: (best.x - player.x) / bd, y: (best.y - player.y) / bd };
        }
      }
      stepMatch(state, intent);
      for (const e of state.events) {
        if (e.type === 'shot' && e.archerId === player.id) shots++;
        if (e.type === 'hit' && e.by === player.id) hits++;
      }
      state.events.length = 0;
    }
    expect(shots).toBeGreaterThan(15);
    expect(hits / shots).toBeGreaterThan(0.2);
  });
});
