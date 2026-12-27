/** Deterministic 32-bit PRNG (mulberry32). Callable as a function returning floats in [0, 1). */
export interface Rng {
  (): number;
  /** Current internal state, for save/restore. */
  getState(): number;
  setState(state: number): void;
}

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  const next = (() => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }) as Rng;
  next.getState = () => a;
  next.setState = (state: number) => {
    a = state >>> 0;
  };
  return next;
}
