import type Phaser from 'phaser';
import type { WeaponId } from '../../sim/types';

/** External CC0 weapon sprite (public/weapons/, see LICENSE.txt there). */
export interface WeaponSpriteInfo {
  key: string;
  url: string;
  /** World length of the weapon along its aim axis. */
  length: number;
  /** Pivot (grip) position as a fraction of the texture height from the top (0..1). */
  gripY: number;
  /** Distance from the archer centre to the grip, in world units. */
  holdDistance: number;
}

/** Weapons drawn with an image texture instead of vector strokes. */
export const WEAPON_SPRITES: Partial<Record<WeaponId, WeaponSpriteInfo>> = {
  frost: { key: 'weapon_frost', url: 'weapons/frost_staff.png', length: 80, gripY: 0.8, holdDistance: 18 },
  fireball: { key: 'weapon_fire_staff', url: 'weapons/fire_staff.png', length: 86, gripY: 0.84, holdDistance: 18 },
};

export function preloadWeaponSprites(scene: Phaser.Scene): void {
  for (const info of Object.values(WEAPON_SPRITES)) {
    if (!info) continue;
    if (!scene.textures.exists(info.key)) scene.load.image(info.key, info.url);
  }
}
