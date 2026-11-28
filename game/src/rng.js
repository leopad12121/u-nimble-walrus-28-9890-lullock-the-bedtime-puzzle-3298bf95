// A small seeded random source, so `?seed=N` always builds the same night:
// the same rings, the same motifs in the same places, the same starting turns.
// Written here from the mulberry32 recurrence; no library is involved.
export function makeRng(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  return {
    /** A draw in [0, 1). */
    next,
    /** A draw in [min, max). */
    range: (min, max) => min + next() * (max - min),
    /** A whole draw in [min, max]. */
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    /** One element of `items`, in seed order. */
    pick: (items) => items[Math.floor(next() * items.length)],
  };
}

/** The shortest signed turn from `from` to `to`, in radians, in (-PI, PI]. */
export function angleDelta(from, to) {
  let delta = (to - from) % (2 * Math.PI);
  if (delta > Math.PI) delta -= 2 * Math.PI;
  if (delta <= -Math.PI) delta += 2 * Math.PI;
  return delta;
}

/** Wrap any angle into [0, 2*PI). */
export function wrapAngle(angle) {
  const wrapped = angle % (2 * Math.PI);
  return wrapped < 0 ? wrapped + 2 * Math.PI : wrapped;
}
