import type { Rng } from './rng';
import type { ArcherLook, Species } from './types';

export const SPECIES_IDS: readonly Species[] = ['yier', 'bubu'];

/** Number of sticker variants per species (assets live in public/characters/<species>_<n>.png). */
export const VARIANT_COUNTS: Record<Species, number> = {
  yier: 8,
  bubu: 5,
};

/** Rolls a random cosmetic look (species + sticker variant) from the match rng. */
export function rollLook(rng: Rng): ArcherLook {
  const species = SPECIES_IDS[Math.floor(rng() * SPECIES_IDS.length)];
  return { species, variant: Math.floor(rng() * VARIANT_COUNTS[species]) };
}

export function defaultLook(species: Species = 'yier', variant = 0): ArcherLook {
  return { species, variant };
}
