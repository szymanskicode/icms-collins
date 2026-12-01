/** Mulberry32 draw. Every 32-bit seed, including zero, is valid. */
export function drawSeeded(seed: number): readonly [nextSeed: number, signedValue: number] {
  const nextSeed = (seed + 0x6d2b79f5) >>> 0
  let mixed = Math.imul(nextSeed ^ (nextSeed >>> 15), nextSeed | 1)
  mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
  return [nextSeed, ((mixed ^ (mixed >>> 14)) >>> 0) / 0x80000000 - 1]
}
