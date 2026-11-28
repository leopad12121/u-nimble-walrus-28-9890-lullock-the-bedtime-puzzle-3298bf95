// The staged scenes behind `?shot=start|mid|dim|breathe`. Each one plays the
// real rules forward from a fresh puzzle for a fixed number of steps, steered
// by a simple autopilot that turns one ring toward its resting angle at the
// same gentle speed a player's held key would, so the frame is what a real
// session looks like at that moment and the same seed always gives the same
// frame. No scene is faked: the veil, the hum and the breathing cue are all
// where the simulation left them.
import { KEY_TURN_SPEED } from './settings.js';
import { angleDelta, wrapAngle } from './rng.js';
import { keystoneGap, restingAngle, stepPuzzle } from './puzzle.js';

const STEP = 1 / 60;

/** Turn ring `index` toward its resting angle, one gentle step at a time. */
function driveRing(puzzle, index, done) {
  let guard = 0;
  while (guard < 60 * 180) {
    guard += 1;
    const ring = puzzle.rings[index];
    if (ring.locked || done(ring)) return;
    const gap = angleDelta(ring.rotation, restingAngle(ring));
    const step = Math.min(Math.abs(gap), KEY_TURN_SPEED * STEP);
    ring.rotation = wrapAngle(ring.rotation + Math.sign(gap) * step);
    stepPuzzle(puzzle, STEP);
  }
}

/** Let the puzzle run untouched for `seconds`, so the veil and hum can ease. */
function idle(puzzle, seconds) {
  for (let t = 0; t < seconds; t += STEP) stepPuzzle(puzzle, STEP);
}

/** Run the puzzle until `done` holds, one fixed step at a time. */
function until(puzzle, done) {
  let guard = 0;
  while (guard < 60 * 300) {
    guard += 1;
    if (done(puzzle)) return;
    stepPuzzle(puzzle, STEP);
  }
}

/**
 * Set `puzzle` to the named scene (start, mid, dim or breathe; any other name
 * is start) and return the phase the frame should be read as.
 */
export function stageShot(name, puzzle) {
  if (name === 'mid') {
    // One ring settled, a second turned partway: the veil has begun to deepen.
    driveRing(puzzle, 0, (ring) => ring.locked);
    driveRing(puzzle, 1, (ring) => keystoneGap(ring) <= 0.45);
    idle(puzzle, 8);
    return puzzle.phase;
  }
  if (name === 'dim') {
    // Two rings settled, the last one nearly there: deeply dimmed, nearly done.
    driveRing(puzzle, 0, (ring) => ring.locked);
    driveRing(puzzle, 1, (ring) => ring.locked);
    driveRing(puzzle, 2, (ring) => keystoneGap(ring) <= 0.22);
    idle(puzzle, 10);
    return puzzle.phase;
  }
  if (name === 'breathe') {
    // The whole path is lit, the quiet hold has passed, and the second slow
    // breath is halfway in: the circle wide, the cue reading "breathe in…".
    driveRing(puzzle, 0, (ring) => ring.locked);
    driveRing(puzzle, 1, (ring) => ring.locked);
    driveRing(puzzle, 2, (ring) => ring.locked);
    until(puzzle, (state) => state.phase === 'breathe' && state.breathIndex === 1 && state.breathTime >= 2.8);
    return puzzle.phase;
  }
  idle(puzzle, 0.5);
  return puzzle.phase;
}
