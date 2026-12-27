import {
  ARMOR_MAX,
  ARMOR_PER_STACK,
  BASE_DAMAGE,
  BASE_FIRE_INTERVAL,
  BASE_HP,
  BASE_SPEED,
  BURN_DPS_PER_STACK,
  CHAIN_DAMAGE_RATIO,
  CHAIN_RANGE,
  CRIT_BASE_CHANCE,
  CRIT_MAX,
  CRIT_PER_STACK,
  EXPLOSIVE_RATIO_PER_STACK,
  HOMING_PER_STACK,
  KILL_HEAL_PER_STACK,
  KNOCKBACK_PER_STACK,
  LIFESTEAL_PER_STACK,
  MAGNET_PER_STACK,
  MIN_FIRE_INTERVAL,
  POISON_DPS_PER_STACK,
  SLOW_MAX,
  SLOW_PER_STACK,
  STUN_MAX,
  STUN_PER_STACK,
} from './config';
import type { Rng } from './rng';
import type { Archer, ArcherStats, UpgradeId, UpgradeStacks, WeaponId } from './types';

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
  // Rare: on-hit status upgrades.
  'poison',
  'burn',
  'stun',
  'knockback',
  // Rare: weapon swap cards.
  'wBow',
  'wShotgun',
  'wFireball',
  'wBoomerang',
  'wSpike',
  'wLightning',
  // Rare: extra mechanic upgrades.
  'crit',
  'magnet',
  'armor',
  'chain',
  // Rare: new weapon swap cards.
  'wFrost',
  'wLaser',
  // Rare: more weapon swap cards (dart / javelin / blowdart / missile / electro / bomb).
  'wDart',
  'wJavelin',
  'wBlowdart',
  'wMissile',
  'wElectro',
  'wBomb',
  // Rare: projectile modifier cards.
  'wallPierce',
  'backShot',
  'sideShot',
  'homing',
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
  poison: 'rare',
  burn: 'rare',
  stun: 'rare',
  knockback: 'rare',
  wBow: 'rare',
  wShotgun: 'rare',
  wFireball: 'rare',
  wBoomerang: 'rare',
  wSpike: 'rare',
  wLightning: 'rare',
  crit: 'rare',
  magnet: 'rare',
  armor: 'rare',
  chain: 'rare',
  wFrost: 'rare',
  wLaser: 'rare',
  wDart: 'rare',
  wJavelin: 'rare',
  wBlowdart: 'rare',
  wMissile: 'rare',
  wElectro: 'rare',
  wBomb: 'rare',
  wallPierce: 'rare',
  backShot: 'rare',
  sideShot: 'rare',
  homing: 'rare',
};

/** Weapon card <-> weapon it equips. */
export const WEAPON_UPGRADE: Record<WeaponId, UpgradeId> = {
  bow: 'wBow',
  shotgun: 'wShotgun',
  fireball: 'wFireball',
  boomerang: 'wBoomerang',
  spike: 'wSpike',
  lightning: 'wLightning',
  frost: 'wFrost',
  laser: 'wLaser',
  dart: 'wDart',
  javelin: 'wJavelin',
  blowdart: 'wBlowdart',
  missile: 'wMissile',
  electro: 'wElectro',
  bomb: 'wBomb',
};

const UPGRADE_WEAPON: Partial<Record<UpgradeId, WeaponId>> = {
  wBow: 'bow',
  wShotgun: 'shotgun',
  wFireball: 'fireball',
  wBoomerang: 'boomerang',
  wSpike: 'spike',
  wLightning: 'lightning',
  wFrost: 'frost',
  wLaser: 'laser',
  wDart: 'dart',
  wJavelin: 'javelin',
  wBlowdart: 'blowdart',
  wMissile: 'missile',
  wElectro: 'electro',
  wBomb: 'bomb',
};

export function isRareUpgrade(id: UpgradeId): boolean {
  return UPGRADE_RARITY[id] === 'rare';
}

/** True for weapon swap cards (they replace the weapon instead of stacking). */
export function isWeaponUpgrade(id: UpgradeId): boolean {
  return UPGRADE_WEAPON[id] !== undefined;
}

export function weaponOfUpgrade(id: UpgradeId): WeaponId | null {
  return UPGRADE_WEAPON[id] ?? null;
}

/** Per-card draw weight: rare mechanic upgrades are drawn more often than commons. */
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
  ricochet: { name: '反弹', description: '箭矢撞到障碍物或墙壁会反弹回来\n每层可多反弹 1 次' },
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
  poison: {
    name: '毒箭',
    description: '命中附加 1 层中毒，每秒 ' + POISON_DPS_PER_STACK + ' 伤害\n持续 3 秒，最多叠 8 层',
  },
  burn: {
    name: '灼烧箭',
    description: '命中附加 1 层灼烧，每秒 ' + BURN_DPS_PER_STACK + ' 伤害\n持续 2.5 秒，最多叠 8 层',
  },
  stun: {
    name: '眩晕箭',
    description: '命中眩晕 0.4 秒，无法移动射击\n每层 +0.4 秒（上限 0.9 秒）',
  },
  knockback: {
    name: '击退箭',
    description: '命中击退 ' + KNOCKBACK_PER_STACK + ' 距离\n每层 +' + KNOCKBACK_PER_STACK + ' 距离',
  },
  wBow: {
    name: '换武器：长弓',
    description: '装备长弓：一次 1 支箭\n可穿透、反弹、分裂与爆炸',
  },
  wShotgun: {
    name: '换武器：散弹',
    description: '装备散弹：扇形 3 发，每发 55% 伤害\n射程较短',
  },
  wFireball: {
    name: '换武器：火球',
    description: '装备火球：伤害 150%，命中爆炸\n并点燃目标（每秒掉血）',
  },
  wBoomerang: {
    name: '换武器：回旋镖',
    description: '装备回旋镖：飞出后折返\n来回各造成一次伤害，可穿墙',
  },
  wSpike: {
    name: '换武器：地刺',
    description: '装备地刺：一列尖刺穿墙直线前进\n伤害 115%，可穿透多个敌人',
  },
  wLightning: {
    name: '换武器：雷电',
    description: '装备雷电：射出高速闪电弹\n伤害 110%，命中短暂眩晕 0.25 秒',
  },
  crit: {
    name: '暴击',
    description: `命中 ${Math.round(CRIT_BASE_CHANCE * 100)}% 概率造成 2 倍伤害\n每层 +${Math.round(CRIT_PER_STACK * 100)}%（上限 ${Math.round(CRIT_MAX * 100)}%）`,
  },
  magnet: {
    name: '磁铁',
    description: `经验球/回血球拾取半径 +${Math.round(MAGNET_PER_STACK * 100)}%\n每层 +${Math.round(MAGNET_PER_STACK * 100)}%`,
  },
  armor: {
    name: '铁甲',
    description: `受到直接伤害 -${Math.round(ARMOR_PER_STACK * 100)}%\n每层 +${Math.round(ARMOR_PER_STACK * 100)}%（上限 ${Math.round(ARMOR_MAX * 100)}%）`,
  },
  chain: {
    name: '连锁反应',
    description: `命中敌人后连锁弹射到 ${CHAIN_RANGE} 距离内最近的另一个敌人\n造成 ${Math.round(CHAIN_DAMAGE_RATIO * 100)}% 伤害；每层 +1 个目标`,
  },
  wFrost: {
    name: '换武器：冰霜法杖',
    description: '装备冰霜法杖：慢速冰弹，伤害 110%\n命中减速 40%，持续 2 秒',
  },
  wLaser: {
    name: '换武器：激光',
    description: '装备激光：瞬发直线穿透，可穿墙\n命中直线上所有敌人，伤害 90%',
  },
  wDart: {
    name: '换武器：飞镖',
    description: '装备飞镖：高速远程，射程 130%\n自带穿透 1，伤害 90%',
  },
  wJavelin: {
    name: '换武器：标枪',
    description: '装备标枪：穿透 2 个敌人\n伤害 140%，一箭多雕',
  },
  wBlowdart: {
    name: '换武器：吹箭',
    description: '装备吹箭：射速极快、弹体很小\n伤害 60%，射程 85%',
  },
  wMissile: {
    name: '换武器：导弹箭',
    description: '装备导弹箭：弹体会轻微追踪敌人\n伤害 100%，射程 120%',
  },
  wElectro: {
    name: '换武器：电磁球',
    description: '装备电磁球：飞行缓慢但威力强\n伤害 180%，命中爆炸',
  },
  wBomb: {
    name: '换武器：炸弹',
    description: '装备炸弹：碰墙或命中即爆炸\n范围伤害 80%，伤害 120%',
  },
  wallPierce: {
    name: '穿墙箭',
    description: '箭矢无视障碍物，隔着墙也能打到敌人\n每层不额外叠加',
  },
  backShot: {
    name: '后方箭',
    description: '每次射击额外向身后射 1 支箭\n每层 +1 支',
  },
  sideShot: {
    name: '两侧箭',
    description: '每次射击额外向左右各射 1 支箭\n每层 +1 支',
  },
  homing: {
    name: '追踪箭',
    description: '箭矢自动修正方向追踪附近敌人\n每层转向更快',
  },
};

export function computeStats(stacks: UpgradeStacks, levelHpBonus: number = 0, bossBonusHp: number = 0): ArcherStats {
  const n = (id: UpgradeId): number => stacks[id] ?? 0;
  const splitStacks = n('split');
  const shieldStacks = n('shield');
  const critStacks = n('crit');
  const hpBonus = (Number.isFinite(levelHpBonus) ? levelHpBonus : 0) + (Number.isFinite(bossBonusHp) ? bossBonusHp : 0);
  return {
    damage: BASE_DAMAGE + 8 * n('damage'),
    fireInterval: Math.max(MIN_FIRE_INTERVAL, BASE_FIRE_INTERVAL * 0.9 ** n('fireRate')),
    arrowCount: 1 + n('multishot'),
    pierce: n('pierce'),
    ricochet: n('ricochet'),
    speed: BASE_SPEED * 1.08 ** n('speed'),
    maxHp: BASE_HP + 20 * n('maxHp') + hpBonus,
    regen: 0.5 * n('regen'),
    explosive: EXPLOSIVE_RATIO_PER_STACK * n('explosive'),
    split: splitStacks > 0 ? splitStacks + 1 : 0,
    slow: Math.min(SLOW_MAX, SLOW_PER_STACK * n('slow')),
    lifesteal: LIFESTEAL_PER_STACK * n('lifesteal'),
    shieldMax: shieldStacks > 0 ? shieldStacks + 1 : 0,
    killHeal: KILL_HEAL_PER_STACK * n('killHeal'),
    poison: n('poison'),
    burn: n('burn'),
    stun: Math.min(STUN_MAX, STUN_PER_STACK * n('stun')),
    knockback: KNOCKBACK_PER_STACK * n('knockback'),
    crit: critStacks > 0 ? Math.min(CRIT_MAX, CRIT_BASE_CHANCE + CRIT_PER_STACK * (critStacks - 1)) : 0,
    magnet: MAGNET_PER_STACK * n('magnet'),
    armor: Math.min(ARMOR_MAX, ARMOR_PER_STACK * n('armor')),
    chain: n('chain'),
    throughWall: n('wallPierce') > 0 ? 1 : 0,
    backShot: n('backShot'),
    sideShot: n('sideShot'),
    homing: HOMING_PER_STACK * n('homing'),
  };
}

export function applyUpgrade(archer: Archer, id: UpgradeId): void {
  const weapon = weaponOfUpgrade(id);
  if (weapon) {
    // Weapon cards swap the equipped weapon instead of stacking.
    archer.weapon = weapon;
    archer.stacks[id] = 1;
    archer.stats = computeStats(archer.stacks, archer.levelHpBonus, archer.bossBonusHp);
    return;
  }
  const prev = archer.stacks[id] ?? 0;
  archer.stacks[id] = prev + 1;
  archer.stats = computeStats(archer.stacks, archer.levelHpBonus, archer.bossBonusHp);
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
 * - slot 1 is an already-owned (non-weapon) upgrade ("强化已有") when the archer owns any,
 * - the remaining slots are drawn without replacement from the rest of the pool
 *   (never the currently equipped weapon card), weighted by rarity.
 */
export function drawUpgradeChoices(
  rng: Rng,
  stacks: UpgradeStacks = {},
  currentWeapon: WeaponId = 'bow',
): UpgradeId[] {
  const chosen: UpgradeId[] = [];
  const owned = UPGRADE_IDS.filter((id) => !isWeaponUpgrade(id) && (stacks[id] ?? 0) > 0);
  if (owned.length > 0) {
    chosen.push(owned[Math.floor(rng() * owned.length)]);
  }
  const pool = UPGRADE_IDS.filter(
    (id) => !chosen.includes(id) && id !== WEAPON_UPGRADE[currentWeapon],
  );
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
