// Lullock's fixed numbers: sizes, colours, speeds and timings. Nothing here
// reads the network or the clock; the puzzle is fully driven by these values
// plus the seed, so the same seed always builds the same night sky.
export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

// The three rings, outside in. Radius is measured from the sky's centre.
export const RING_RADII = [244, 178, 112];
export const RING_BAND = 30;
// The gateway: the direction the keystones must all point to, straight up.
export const GATEWAY_ANGLE = -Math.PI / 2;
// How close a keystone must be to the gateway before the ring settles.
export const ALIGN_TOLERANCE = (7 * Math.PI) / 180;
// How fast a ring turns while a key is held, and how fast it chases a drag.
export const KEY_TURN_SPEED = (46 * Math.PI) / 180;
export const DRAG_CHASE_SPEED = (62 * Math.PI) / 180;
// A ring eases into its exact resting angle this fast once it settles.
export const SETTLE_SPEED = (30 * Math.PI) / 180;

// The deep-blue veil: how dark the scene gets when every ring has settled,
// and how slowly it deepens toward that target.
export const VEIL_FULL = 0.74;
export const VEIL_EASE = 0.45;

// The ambient hum: its loudest and quietest gains, and how slowly it fades.
export const HUM_LOUDEST = 0.5;
export const HUM_QUIETEST = 0.09;
export const HUM_EASE = 0.5;

// After the last ring settles, this long of quiet glow before the breathing cue.
export const SETTLE_HOLD_SECONDS = 2.0;
// One slow breath: seconds in, then seconds out. Four breaths close the session.
export const BREATH_IN_SECONDS = 5;
export const BREATH_OUT_SECONDS = 5;
export const BREATH_COUNT = 4;

// The sky's own palette: a calm indigo night that stays readable as it darkens.
export const PALETTE = {
  skyTop: '#232c52',
  skyBottom: '#101736',
  star: '#dfe6ff',
  ring: '#aab4e0',
  ringSelected: '#e8d9a0',
  motifGold: '#e9c979',
  motifMint: '#a8d8b9',
  motifRose: '#d8a8b8',
  moon: '#f4e3b2',
  moonGlow: '#f7e9c4',
  pathGlow: '#ffe9a8',
  veil: '#04081a',
  text: '#e6e9f5',
  textDim: '#b9c0dd',
};
