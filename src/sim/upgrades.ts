import {
  BASE_DAMAGE,
  BASE_FIRE_INTERVAL,
  BASE_HP,
  BASE_SPEED,
  MIN_FIRE_INTERVAL,
} from './config';
import type { Rng } from './rng';
import type { Archer, ArcherStats, UpgradeId, UpgradeStacks } from './types';

export const UPGRADE_IDS: readonly UpgradeId[] = [
  'damage',
  'fireRate',
  'multishot',
  'pierce',
  'ricochet',
  'speed',
  'maxHp',
  'regen',
];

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
  regen: { name: '回血', description: '每秒回复生命 +0.5' },
};

export function computeStats(stacks: UpgradeStacks): ArcherStats {
  const n = (id: UpgradeId): number => stacks[id] ?? 0;
  return {
    damage: BASE_DAMAGE + 8 * n('damage'),
    fireInterval: Math.max(MIN_FIRE_INTERVAL, BASE_FIRE_INTERVAL * 0.9 ** n('fireRate')),
    arrowCount: 1 + n('multishot'),
    pierce: n('pierce'),
    ricochet: n('ricochet'),
    speed: BASE_SPEED * 1.08 ** n('speed'),
    maxHp: BASE_HP + 20 * n('maxHp'),
    regen: 0.5 * n('regen'),
  };
}

export function applyUpgrade(archer: Archer, id: UpgradeId): void {
  archer.stacks[id] = (archer.stacks[id] ?? 0) + 1;
  archer.stats = computeStats(archer.stacks);
  if (id === 'maxHp') {
    archer.hp = Math.min(archer.stats.maxHp, archer.hp + 20);
  }
}

/** Draws 3 distinct upgrade ids (partial Fisher-Yates over the pool). */
export function drawUpgradeChoices(rng: Rng): UpgradeId[] {
  const pool = [...UPGRADE_IDS];
  for (let i = 0; i < 3; i++) {
    const j = i + Math.floor(rng() * (pool.length - i));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool.slice(0, 3);
}
