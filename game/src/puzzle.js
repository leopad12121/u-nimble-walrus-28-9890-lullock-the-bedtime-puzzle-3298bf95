// The puzzle itself: three rings around a moon, the slow turn toward one
// unbroken constellation path, the gradual dimming and quieting, and the
// breathing cue that closes a session. No drawing and no sound live here —
// this file only holds the state and steps it forward in fixed steps.
import {
  ALIGN_TOLERANCE,
  BREATH_COUNT,
  BREATH_IN_SECONDS,
  BREATH_OUT_SECONDS,
  DRAG_CHASE_SPEED,
  GATEWAY_ANGLE,
  HUM_EASE,
  HUM_LOUDEST,
  HUM_QUIETEST,
  KEY_TURN_SPEED,
  RING_RADII,
  SETTLE_HOLD_SECONDS,
  SETTLE_SPEED,
  VEIL_EASE,
  VEIL_FULL,
} from './settings.js';
import { angleDelta, makeRng, wrapAngle } from './rng.js';

const MOTIF_KINDS = ['star', 'crescent', 'firefly', 'sparkle'];
const STEP = 1 / 60;

/** Build one ring: its keystone, its scattered motifs, and its starting turn. */
function buildRing(rng, radius, index) {
  // The keystone is the bright crescent the player lines up with the gateway.
  const keystone = rng.range(0, 2 * Math.PI);
  const motifs = [];
  const count = 5 + index;
  for (let n = 0; n < count; n += 1) {
    const angle = rng.range(0, 2 * Math.PI);
    // Keep the motifs clear of the keystone, so the path reads at a glance.
    if (Math.abs(angleDelta(angle, keystone)) < 0.55) continue;
    motifs.push({
      kind: MOTIF_KINDS[n % MOTIF_KINDS.length],
      angle,
      size: rng.range(0.7, 1.25),
      twinkle: rng.range(0, 2 * Math.PI),
    });
  }
  return {
    radius,
    keystone,
    motifs,
    // Start turned well away from the gateway, so there is a puzzle to solve.
    rotation: wrapAngle(keystone + rng.range(0.9, 2.4) * (rng.next() < 0.5 ? -1 : 1)),
    locked: false,
    // A drag sets a target turn; the ring chases it at a gentle pace.
    dragTarget: null,
  };
}

/** The angle a ring's keystone must rest at for the path to run through it. */
export function restingAngle(ring) {
  return wrapAngle(GATEWAY_ANGLE - ring.keystone);
}

/** How far, in radians, a ring's keystone sits from the gateway right now. */
export function keystoneGap(ring) {
  return Math.abs(angleDelta(ring.keystone + ring.rotation, GATEWAY_ANGLE));
}

/** A fresh puzzle from a seed: three rings, a scattered sky, nothing settled. */
export function createPuzzle(seed) {
  const rng = makeRng(seed);
  const stars = [];
  for (let n = 0; n < 130; n += 1) {
    stars.push({
      x: rng.next(),
      y: rng.next() * 0.92,
      size: rng.range(0.5, 1.7),
      twinkle: rng.range(0, 2 * Math.PI),
    });
  }
  const puzzle = {
    seed,
    rings: RING_RADII.map((radius, index) => buildRing(rng, radius, index)),
    selected: 0,
    phase: 'play',
    progress: 0,
    veil: 0,
    hum: HUM_LOUDEST,
    settleHold: 0,
    breathIndex: 0,
    breathTime: 0,
    stars,
    time: 0,
  };
  return puzzle;
}

/** Turn the selected ring by `direction` (-1 or 1) for one fixed step. */
export function turnSelected(puzzle, direction, dt = STEP) {
  if (puzzle.phase !== 'play') return;
  const ring = puzzle.rings[puzzle.selected];
  if (ring.locked) return;
  // Once the keystone is caught by the gateway, the keys let go: the ring
  // eases in on its own. A held key must never shove it straight past.
  if (keystoneGap(ring) <= ALIGN_TOLERANCE) return;
  ring.dragTarget = null;
  ring.rotation = wrapAngle(ring.rotation + direction * KEY_TURN_SPEED * dt);
}

/** Point a ring at a drag target; the ring chases it gently, never snaps. */
export function dragRingTo(puzzle, ringIndex, targetRotation) {
  if (puzzle.phase !== 'play') return;
  const ring = puzzle.rings[ringIndex];
  if (ring.locked) return;
  ring.dragTarget = wrapAngle(targetRotation);
}

/** Choose which ring the keys turn. Tab and clicks both land here. */
export function selectRing(puzzle, index) {
  puzzle.selected = ((index % puzzle.rings.length) + puzzle.rings.length) % puzzle.rings.length;
}

/** Step the whole puzzle forward by `dt` seconds of game time. */
export function stepPuzzle(puzzle, dt) {
  puzzle.time += dt;
  const targetVeil = VEIL_FULL * puzzle.progress;
  puzzle.veil += (targetVeil - puzzle.veil) * Math.min(1, VEIL_EASE * dt);
  const targetHum = HUM_LOUDEST - (HUM_LOUDEST - HUM_QUIETEST) * puzzle.progress;
  puzzle.hum += (targetHum - puzzle.hum) * Math.min(1, HUM_EASE * dt);

  if (puzzle.phase === 'play') {
    let locked = 0;
    for (const ring of puzzle.rings) {
      if (ring.locked) {
        locked += 1;
        continue;
      }
      if (ring.dragTarget !== null) {
        // A drag lets go once the gateway catches the keystone, as the keys do.
        if (keystoneGap(ring) <= ALIGN_TOLERANCE) {
          ring.dragTarget = null;
        } else {
          const gap = angleDelta(ring.rotation, ring.dragTarget);
          const step = Math.min(Math.abs(gap), DRAG_CHASE_SPEED * dt);
          ring.rotation = wrapAngle(ring.rotation + Math.sign(gap) * step);
          if (Math.abs(gap) < 0.001) ring.dragTarget = null;
        }
      }
      if (keystoneGap(ring) <= ALIGN_TOLERANCE) {
        // Ease into the exact resting angle, then settle: the ring is done.
        const rest = restingAngle(ring);
        const gap = angleDelta(ring.rotation, rest);
        const step = Math.min(Math.abs(gap), SETTLE_SPEED * dt);
        ring.rotation = wrapAngle(ring.rotation + Math.sign(gap) * step);
        if (step >= Math.abs(gap) - 1e-9) {
          ring.rotation = rest;
          ring.locked = true;
          locked += 1;
        }
      }
    }
    puzzle.progress = locked / puzzle.rings.length;
    if (locked === puzzle.rings.length) {
      puzzle.phase = 'settling';
      puzzle.settleHold = 0;
    }
    return;
  }

  if (puzzle.phase === 'settling') {
    puzzle.settleHold += dt;
    if (puzzle.settleHold >= SETTLE_HOLD_SECONDS) {
      puzzle.phase = 'breathe';
      puzzle.breathIndex = 0;
      puzzle.breathTime = 0;
    }
    return;
  }

  if (puzzle.phase === 'breathe') {
    puzzle.breathTime += dt;
    const breathLength = BREATH_IN_SECONDS + BREATH_OUT_SECONDS;
    if (puzzle.breathTime >= breathLength) {
      puzzle.breathTime -= breathLength;
      puzzle.breathIndex += 1;
      if (puzzle.breathIndex >= BREATH_COUNT) {
        puzzle.phase = 'goodnight';
      }
    }
  }
}

/** Where the breathing circle is in its slow swell, 0 (small) to 1 (wide). */
export function breathSwell(puzzle) {
  if (puzzle.phase !== 'breathe') return 0;
  const inPhase = puzzle.breathTime < BREATH_IN_SECONDS;
  const span = inPhase ? BREATH_IN_SECONDS : BREATH_OUT_SECONDS;
  const at = inPhase ? puzzle.breathTime : puzzle.breathTime - BREATH_IN_SECONDS;
  const eased = (1 - Math.cos((at / span) * Math.PI)) / 2;
  return inPhase ? eased : 1 - eased;
}

/** The cue the breathing circle shows right now. */
export function breathCue(puzzle) {
  if (puzzle.phase !== 'breathe') return '';
  return puzzle.breathTime < BREATH_IN_SECONDS ? 'breathe in…' : 'breathe out…';
}

/** Start a fresh session with the same seed: a new night, same stars. */
export function restartPuzzle(puzzle) {
  const fresh = createPuzzle(puzzle.seed);
  Object.assign(puzzle, fresh);
}
