import type { Rng } from './rng';
import type { AccessoryId, ArcherLook, HatId, Species } from './types';

export const SPECIES_IDS: readonly Species[] = ['yier', 'bubu'];

export const HAT_IDS: readonly HatId[] = [
  'none',
  'topHat',
  'partyHat',
  'strawHat',
  'mushroomCap',
  'bow',
  'bunnyEars',
  'catEars',
  'beanie',
  'gradCap',
  'cowboyHat',
  'flowerCrown',
];

export const ACCESSORY_IDS: readonly AccessoryId[] = [
  'none',
  'glasses',
  'sunglasses',
  'scarf',
  'flower',
  'headphones',
  'mask',
  'bowTie',
  'eyepatch',
  'bandaid',
  'monocle',
  'starHairpin',
  'wings',
];

/** Rolls a random cosmetic look (species, hat, accessory) from the match rng. */
export function rollLook(rng: Rng): ArcherLook {
  return {
    species: SPECIES_IDS[Math.floor(rng() * SPECIES_IDS.length)],
    hat: HAT_IDS[Math.floor(rng() * HAT_IDS.length)],
    accessory: ACCESSORY_IDS[Math.floor(rng() * ACCESSORY_IDS.length)],
  };
}

export function defaultLook(species: Species = 'yier'): ArcherLook {
  return { species, hat: 'none', accessory: 'none' };
}
