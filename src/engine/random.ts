/**
 * Seeded random number generator for deterministic per-card randomness.
 * Ported from the reference engine.js hash/rnd logic.
 *
 * The `deterministicRnd` function creates a periodic, deterministic random
 * sequence that is consistent across frames and cards. The seed combines
 * the media seed with a frame salt for variety while maintaining reproducibility.
 *
 * @param seed - Base seed value for the random sequence
 * @returns A function `(i: number, k?: number) => number` that generates
 *   deterministic random values per card. The optional `k` parameter
 *   allows per-category variation (default 7).
 *
 * @example
 * ```ts
 * const rnd = deterministicRnd(1);
 * const value = rnd(0, 2); // Card 0, salt 2
 * ```
 */
export function deterministicRnd(seed: number): (i: number, k?: number) => number {
  return (i: number, k = 7): number => {
    // Use the same hash logic as the reference
    let h = 0;
    for (const s of [i + 1, k, seed]) {
      h = (h + (s | 0)) | 0;
      h = (h + ((h << 10) >>> 0)) | 0;
      h ^= (h >>> 6);
    }
    h = (h + ((h << 3) >>> 0)) | 0;
    h ^= (h >>> 11);
    h = (h + ((h << 15) >>> 0)) | 0;
    return (h >>> 0) / 4294967296;
  };
}

/**
 * Create a deterministic RNG for the current project/frame.
 * The seed combines the media seed with a frame salt for variety.
 *
 * @param seed - Base seed value
 * @param frameSalt - Optional frame-specific salt for variation across frames
 * @returns A function `(i: number, k?: number) => number` for per-card randomness
 *
 * @see deterministicRnd - The underlying hash function
 */
export function createRng(seed: number, frameSalt = 0): Rng {
  return (i: number, k = 0): number => {
    // Combine card index and salt into a single seed
    const combined = (i + 1) * 1000003 + k * 10007 + seed + frameSalt * 10007;
    return mulberry(combined)();
  };
}

/**
 * Interface for a deterministic random number generator.
 */
export interface Rng {
  (i: number, k?: number): number;
}

/**
 * Mulberry32 PRNG (Pseudo-Random Number Generator).
 * Ported from the reference math.js for use in per-card randomness.
 *
 * @param seed - Initial seed value
 * @returns A function that returns a random float in [0, 1) when called
 */
export function mulberry(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** @internal */
export interface Rng {
  (i: number, k?: number): number;
}
