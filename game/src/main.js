// Lullock's front door: read the seed and the staged scene from the URL,
// build the puzzle, wire the hum and the controls, and run the loop in fixed
// steps so a session plays the same at any frame rate. A staged scene is
// settled synchronously before the first frame, then `window.__shotReady`
// tells a screenshot run the picture is ready.
import { attachControls } from './controls.js';
import { createHum } from './audio.js';
import { createPuzzle, restartPuzzle, stepPuzzle } from './puzzle.js';
import { render } from './render.js';
import { stageShot } from './staging.js';

const STEP = 1 / 60;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? '1') || 1;
const shot = params.get('shot');

const puzzle = createPuzzle(seed);
const hum = createHum();
hum.ensure();

if (shot) {
  stageShot(shot, puzzle);
  hum.setLevel(puzzle.hum);
}

const controls = attachControls(
  canvas,
  puzzle,
  () => hum.wake(),
  () => restartPuzzle(puzzle),
);

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

function announce() {
  if (puzzle.phase === 'play') {
    const settled = puzzle.rings.filter((ring) => ring.locked).length;
    status.textContent = `Lullock: ${settled} of 3 rings settled. Ring ${puzzle.selected + 1} selected.`;
  } else if (puzzle.phase === 'breathe') {
    status.textContent = `Lullock: the path is whole. Breathing cue, breath ${puzzle.breathIndex + 1} of 4.`;
  } else if (puzzle.phase === 'goodnight') {
    status.textContent = 'Lullock: goodnight. Press R or click to play again.';
  }
}

let last = performance.now();
let carry = 0;
let announced = '';

function frame(now) {
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  carry += elapsed;
  while (carry >= STEP) {
    carry -= STEP;
    if (!shot) {
      controls.poll();
      stepPuzzle(puzzle, STEP);
    }
  }
  hum.setLevel(puzzle.hum);
  render(ctx, puzzle, canvas.width, canvas.height);
  const line = `${puzzle.phase}:${puzzle.rings.filter((ring) => ring.locked).length}`;
  if (line !== announced) {
    announced = line;
    announce();
  }
  if (!window.__shotReady) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// What a play-test reads back: the puzzle's own numbers, never a guess.
window.__lullock = { puzzle, hum: hum.state };
