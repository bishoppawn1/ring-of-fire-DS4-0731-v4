// Seeded RNG foundation: mulberry32 core + FNV-1a hashing + branch streams.
// Deterministic across runs for a given seed; never uses Math.random.

const MULBERRY32_TWEAK = 0x6d2b79f5;
const FALLBACK_SEED = 0x9e3779b9;
const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;
const UINT32_MAX_PLUS_1 = 4294967296;

/** FNV-1a 32-bit hash of a string, returned as an unsigned uint32. */
export function hashString(str) {
  let h = FNV_OFFSET;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, FNV_PRIME);
  }
  return h >>> 0;
}

/**
 * Create a seeded RNG (mulberry32 core).
 * @param {number|string} seed Numeric seed, or a string hashed via FNV-1a.
 * @returns {Rng}
 */
export function createRng(seed) {
  const originalSeed = seed;
  const seedInput = typeof seed === 'string' ? hashString(seed) : seed;
  // Zero-seed guard: a zero state would make mulberry32 degenerate.
  let s = (seedInput | 0) || FALLBACK_SEED;

  const next = () => {
    s = (s + MULBERRY32_TWEAK) | 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / UINT32_MAX_PLUS_1;
  };

  return {
    seed: originalSeed,
    branch(label) {
      return createRng(hashString(`${String(originalSeed)}:${label}`));
    },
    next,
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    float(min, max) {
      return min + next() * (max - min);
    },
    bool(p = 0.5) {
      return next() < p;
    },
    pick(arr) {
      return arr[Math.floor(next() * arr.length)];
    },
    weighted(entries) {
      const total = entries.reduce((sum, e) => sum + e.w, 0);
      let r = next() * total;
      for (const e of entries) {
        r -= e.w;
        if (r < 0) return e.value;
      }
      return entries[entries.length - 1].value;
    },
    get state() {
      return s >>> 0;
    },
  };
}

const STREAM_LABELS = ['spawn', 'pattern', 'wave', 'boss', 'misc'];

/**
 * Derive 5 branch streams in FIXED ORDER: spawn, pattern, wave, boss, misc.
 * Each stream is createRng(hashString(String(seed) + ':' + label)).
 * @param {number|string} seed
 */
export function deriveStreams(seed) {
  const streams = {};
  for (const label of STREAM_LABELS) {
    streams[label] = createRng(hashString(`${String(seed)}:${label}`));
  }
  return streams;
}
