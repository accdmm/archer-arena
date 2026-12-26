import {
  BASE_DAMAGE,
  BASE_FIRE_INTERVAL,
  BASE_HP,
  BASE_SPEED,
  EXPLOSIVE_RATIO_PER_STACK,
  KILL_HEAL_PER_STACK,
  LIFESTEAL_PER_STACK,
  MIN_FIRE_INTERVAL,
  SLOW_MAX,
  SLOW_PER_STACK,
} from './config';
import type { Rng } from './rng';
import type { Archer, ArcherStats, UpgradeId, UpgradeStacks } from './types';

export const UPGRADE_IDS: readonly UpgradeId[] = [
  // Common: stat upgrades.
  'damage',
  'fireRate',
  'multishot',
  'pierce',
  'ricochet',
  'speed',
  'maxHp',
  'regen',
  // Rare: mechanic upgrades.
  'explosive',
  'split',
  'slow',
  'lifesteal',
  'shield',
  'killHeal',
];

export type UpgradeRarity = 'common' | 'rare';

export const UPGRADE_RARITY: Record<UpgradeId, UpgradeRarity> = {
  damage: 'common',
  fireRate: 'common',
  multishot: 'common',
  pierce: 'common',
  ricochet: 'common',
  speed: 'common',
  maxHp: 'common',
  regen: 'common',
  explosive: 'rare',
  split: 'rare',
  slow: 'rare',
  lifesteal: 'rare',
  shield: 'rare',
  killHeal: 'rare',
};

export function isRareUpgrade(id: UpgradeId): boolean {
  return UPGRADE_RARITY[id] === 'rare';
}

/** Per-card draw weight: rare mechanic upgrades show up in ~1/3 of the cards drawn from the pool. */
const RARITY_WEIGHT: Record<UpgradeRarity, number> = { common: 1, rare: 2 / 3 };

export interface UpgradeInfo {
  name: string;
  description: string;
}

export const UPGRADE_INFO: Record<UpgradeId, UpgradeInfo> = {
  damage: { name: '伤害提升', description: '箭矢伤害 +8' },
  fireRate: { name: '射击加速', description: '射击间隔 -10%' },
  multishot: { name: '多重射击', description: '每次多射 1 支箭' },
  pierce: { name: '穿透', description: '箭矢可多穿透 1 个目标' },
  ricochet: { name: '反弹', description: '箭矢可多反弹 1 次' },
  speed: { name: '疾跑', description: '移动速度 +8%' },
  maxHp: { name: '体质', description: '最大生命 +20，并回复 20' },
  regen: { name: '生命回复', description: '每秒回复生命 +0.5' },
  explosive: {
    name: '爆炸箭',
    description: '命中爆炸，范围伤害 50%\n每层 +50% 爆炸伤害',
  },
  split: {
    name: '分裂箭',
    description: '命中分裂 2 支 50% 副箭\n每层多 1 支副箭',
  },
  slow: {
    name: '寒冰箭',
    description: '命中减速 30%，持续 1.5 秒\n每层 +30%（上限 60%）',
  },
  lifesteal: {
    name: '吸血箭',
    description: '造成伤害的 15% 回复生命\n每层 +15%',
  },
  shield: {
    name: '护盾',
    description: '获得 1 层护盾，每层挡 1 次\n10 秒充 1 层；每层 +1 上限',
  },
  killHeal: {
    name: '击杀回血',
    description: '击杀回复 25 生命\n每层 +25',
  },
};

export function computeStats(stacks: UpgradeStacks): ArcherStats {
  const n = (id: UpgradeId): number => stacks[id] ?? 0;
  const splitStacks = n('split');
  const shieldStacks = n('shield');
  return {
    damage: BASE_DAMAGE + 8 * n('damage'),
    fireInterval: Math.max(MIN_FIRE_INTERVAL, BASE_FIRE_INTERVAL * 0.9 ** n('fireRate')),
    arrowCount: 1 + n('multishot'),
    pierce: n('pierce'),
    ricochet: n('ricochet'),
    speed: BASE_SPEED * 1.08 ** n('speed'),
    maxHp: BASE_HP + 20 * n('maxHp'),
    regen: 0.5 * n('regen'),
    explosive: EXPLOSIVE_RATIO_PER_STACK * n('explosive'),
    split: splitStacks > 0 ? splitStacks + 1 : 0,
    slow: Math.min(SLOW_MAX, SLOW_PER_STACK * n('slow')),
    lifesteal: LIFESTEAL_PER_STACK * n('lifesteal'),
    shieldMax: shieldStacks > 0 ? shieldStacks + 1 : 0,
    killHeal: KILL_HEAL_PER_STACK * n('killHeal'),
  };
}

export function applyUpgrade(archer: Archer, id: UpgradeId): void {
  const prev = archer.stacks[id] ?? 0;
  archer.stacks[id] = prev + 1;
  archer.stats = computeStats(archer.stacks);
  if (id === 'maxHp') {
    archer.hp = Math.min(archer.stats.maxHp, archer.hp + 20);
  }
  if (id === 'shield' && prev === 0) {
    archer.shield = Math.max(archer.shield, 1);
    archer.shieldTimer = 0;
  }
}

/**
 * Draws 3 distinct upgrade ids:
 * - slot 1 is an already-owned upgrade ("强化已有") when the archer owns any,
 * - the remaining slots are drawn without replacement from the rest of the pool,
 *   weighted by rarity (common stat vs rare mechanic upgrades).
 */
export function drawUpgradeChoices(rng: Rng, stacks: UpgradeStacks = {}): UpgradeId[] {
  const chosen: UpgradeId[] = [];
  const owned = UPGRADE_IDS.filter((id) => (stacks[id] ?? 0) > 0);
  if (owned.length > 0) {
    chosen.push(owned[Math.floor(rng() * owned.length)]);
  }
  const pool = UPGRADE_IDS.filter((id) => !chosen.includes(id));
  while (chosen.length < 3 && pool.length > 0) {
    let total = 0;
    for (const id of pool) total += RARITY_WEIGHT[UPGRADE_RARITY[id]];
    let roll = rng() * total;
    let pick = pool.length - 1;
    for (let i = 0; i < pool.length; i++) {
      roll -= RARITY_WEIGHT[UPGRADE_RARITY[pool[i]]];
      if (roll < 0) {
        pick = i;
        break;
      }
    }
    chosen.push(pool[pick]);
    pool.splice(pick, 1);
  }
  return chosen;
}
