import type Phaser from 'phaser';
import { SPECIES_IDS, VARIANT_COUNTS } from '../../sim/cosmetics';
import type { ArcherLook } from '../../sim/types';

/**
 * Character sprites are processed 一二 / 布布 sticker PNGs (transparent 160x160
 * canvas, feet on y=152, character content ~140px tall). See
 * public/characters/<species>_<variant>.png.
 */
export const CHARACTER_TEXTURE_SIZE = 160;
export const CHARACTER_FEET_Y = 152;
/** Drawn size of one 160px sprite canvas in world units (character ~84 world units tall). */
export const CHARACTER_WORLD_SIZE = 96;
export const CHARACTER_ORIGIN_Y = CHARACTER_FEET_Y / CHARACTER_TEXTURE_SIZE;
/** Where the sprite's feet sit relative to the archer's collision centre. */
export const CHARACTER_FEET_OFFSET = 18;

export interface CharacterTexture {
  key: string;
  url: string;
}

export const CHARACTER_TEXTURES: readonly CharacterTexture[] = SPECIES_IDS.flatMap((species) =>
  Array.from({ length: VARIANT_COUNTS[species] }, (_, v) => ({
    key: `char_${species}_${v}`,
    url: `characters/${species}_${v}.png`,
  })),
);

export function characterTextureKey(look: ArcherLook): string {
  const count = VARIANT_COUNTS[look.species];
  const v = Math.max(0, Math.min(count - 1, Math.floor(look.variant)));
  return `char_${look.species}_${v}`;
}

/** Queues every character sticker PNG on the scene's loader (call from preload()). */
export function preloadCharacterSprites(scene: Phaser.Scene): void {
  for (const t of CHARACTER_TEXTURES) scene.load.image(t.key, t.url);
}
