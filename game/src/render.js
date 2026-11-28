// Everything the player sees: the night sky, the three rings and their
// motifs, the constellation path growing ring by ring, the deep-blue veil
// that dims the scene, and the breathing cue that closes the session. The
// canvas is always drawn in a fixed 1280 by 720 space, scaled to fit the
// window, so a screenshot is the same picture at any window size.
import {
  BREATH_COUNT,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  GATEWAY_ANGLE,
  PALETTE,
  RING_BAND,
} from './settings.js';
import { breathCue, breathSwell, keystoneGap } from './puzzle.js';

const TITLE_FONT = '300 44px Georgia, "Times New Roman", serif';
const CUE_FONT = '300 40px Georgia, "Times New Roman", serif';
const HINT_FONT = '15px Georgia, "Times New Roman", serif';
const SMALL_FONT = '13px Georgia, "Times New Roman", serif';

/** A four-point sparkle, the way a star looks when you half-close your eyes. */
function drawSparkle(ctx, x, y, radius, colour, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(0, -radius);
  ctx.quadraticCurveTo(0, 0, radius, 0);
  ctx.quadraticCurveTo(0, 0, 0, radius);
  ctx.quadraticCurveTo(0, 0, -radius, 0);
  ctx.quadraticCurveTo(0, 0, 0, -radius);
  ctx.fill();
  ctx.restore();
}

/** A small crescent moon, drawn from two arcs so it needs no background trick. */
function drawCrescent(ctx, x, y, radius, tilt, colour, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(0, 0, radius, -2.1, 2.1, false);
  ctx.arc(radius * 0.45, 0, radius * 0.85, 2.1, -2.1, true);
  ctx.fill();
  ctx.restore();
}

/** A firefly: a soft dot with a halo that breathes. */
function drawFirefly(ctx, x, y, radius, glow, colour) {
  ctx.save();
  ctx.globalAlpha = glow;
  ctx.fillStyle = colour;
  ctx.shadowColor = colour;
  ctx.shadowBlur = radius * 4;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.fill();
  ctx.restore();
}

function drawMotif(ctx, motif, x, y, alpha) {
  const size = 7 * motif.size;
  if (motif.kind === 'star') drawSparkle(ctx, x, y, size, PALETTE.motifGold, alpha);
  else if (motif.kind === 'crescent') drawCrescent(ctx, x, y, size * 0.8, 0.5, PALETTE.motifRose, alpha);
  else if (motif.kind === 'firefly') drawFirefly(ctx, x, y, size * 0.45, alpha, PALETTE.motifMint);
  else drawSparkle(ctx, x, y, size * 0.6, PALETTE.star, alpha);
}

function drawSky(ctx, puzzle, width, height) {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  for (const star of puzzle.stars) {
    const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(puzzle.time * 0.6 + star.twinkle));
    ctx.globalAlpha = twinkle * 0.85;
    ctx.fillStyle = PALETTE.star;
    ctx.beginPath();
    ctx.arc(star.x * width, star.y * height, star.size, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawMoon(ctx, puzzle, cx, cy) {
  const glow = 0.45 + 0.55 * puzzle.progress;
  const halo = ctx.createRadialGradient(cx, cy, 10, cx, cy, 120);
  halo.addColorStop(0, `rgba(244, 227, 178, ${0.5 * glow})`);
  halo.addColorStop(1, 'rgba(244, 227, 178, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, 120, 0, 2 * Math.PI);
  ctx.fill();
  ctx.fillStyle = PALETTE.moon;
  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, 2 * Math.PI);
  ctx.fill();
  // Two quiet craters, so the moon is a face and not a flat disc.
  ctx.fillStyle = 'rgba(190, 170, 120, 0.5)';
  ctx.beginPath();
  ctx.arc(cx - 12, cy - 8, 8, 0, 2 * Math.PI);
  ctx.arc(cx + 14, cy + 12, 6, 0, 2 * Math.PI);
  ctx.fill();
}

function drawRing(ctx, puzzle, ring, index, cx, cy) {
  const selected = puzzle.selected === index && puzzle.phase === 'play';
  // The band the motifs ride on.
  ctx.strokeStyle = 'rgba(170, 180, 224, 0.10)';
  ctx.lineWidth = RING_BAND;
  ctx.beginPath();
  ctx.arc(cx, cy, ring.radius, 0, 2 * Math.PI);
  ctx.stroke();
  // The track itself; the selected ring glows warm so the keys' target is clear.
  ctx.strokeStyle = selected ? PALETTE.ringSelected : PALETTE.ring;
  ctx.globalAlpha = selected ? 0.95 : 0.55;
  ctx.lineWidth = selected ? 3 : 2;
  ctx.beginPath();
  ctx.arc(cx, cy, ring.radius, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.globalAlpha = 1;
  // The socket: a faint open crescent at the gateway, waiting for the keystone.
  const socketX = cx + Math.cos(GATEWAY_ANGLE) * ring.radius;
  const socketY = cy + Math.sin(GATEWAY_ANGLE) * ring.radius;
  ctx.strokeStyle = ring.locked ? PALETTE.pathGlow : 'rgba(233, 201, 121, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(socketX, socketY, 13, 0, 2 * Math.PI);
  ctx.stroke();
  // The motifs, carried around by the ring's turn.
  for (const motif of ring.motifs) {
    const angle = motif.angle + ring.rotation;
    const x = cx + Math.cos(angle) * ring.radius;
    const y = cy + Math.sin(angle) * ring.radius;
    const twinkle = 0.55 + 0.45 * Math.sin(puzzle.time * 0.8 + motif.twinkle);
    drawMotif(ctx, motif, x, y, 0.5 + 0.5 * twinkle);
  }
  // The keystone: a bright crescent with a halo, the piece the player lines up.
  const keyAngle = ring.keystone + ring.rotation;
  const kx = cx + Math.cos(keyAngle) * ring.radius;
  const ky = cy + Math.sin(keyAngle) * ring.radius;
  const near = 1 - Math.min(1, keystoneGap(ring) / 0.6);
  drawFirefly(ctx, kx, ky, 12, 0.25 + 0.55 * near, PALETTE.motifGold);
  drawCrescent(ctx, kx, ky, 13, keyAngle + Math.PI / 2, PALETTE.motifGold, 0.95);
  // A settled ring holds a lit stretch of the path at the gateway.
  if (ring.locked) {
    ctx.save();
    ctx.strokeStyle = PALETTE.pathGlow;
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 5;
    ctx.shadowColor = PALETTE.pathGlow;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(GATEWAY_ANGLE) * (ring.radius - RING_BAND / 2 - 4), cy + Math.sin(GATEWAY_ANGLE) * (ring.radius - RING_BAND / 2 - 4));
    ctx.lineTo(cx + Math.cos(GATEWAY_ANGLE) * (ring.radius + RING_BAND / 2 + 4), cy + Math.sin(GATEWAY_ANGLE) * (ring.radius + RING_BAND / 2 + 4));
    ctx.stroke();
    ctx.restore();
  }
}

function drawPathHint(ctx, cx, cy) {
  // The faintest dotted line from the outer edge to the moon: where the path goes.
  ctx.save();
  ctx.strokeStyle = 'rgba(233, 201, 121, 0.18)';
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 9]);
  ctx.beginPath();
  ctx.moveTo(cx + Math.cos(GATEWAY_ANGLE) * 292, cy + Math.sin(GATEWAY_ANGLE) * 292);
  ctx.lineTo(cx + Math.cos(GATEWAY_ANGLE) * 46, cy + Math.sin(GATEWAY_ANGLE) * 46);
  ctx.stroke();
  ctx.restore();
}

function drawPlayText(ctx, puzzle) {
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = TITLE_FONT;
  ctx.fillText('Lullock', CANVAS_WIDTH / 2, 74);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = HINT_FONT;
  ctx.fillText('one slow turn at a time — line the crescents up with the open ring at the top', CANVAS_WIDTH / 2, 104);
  // Three small moons show which rings have settled, no score anywhere.
  const settled = puzzle.rings.filter((ring) => ring.locked).length;
  for (let n = 0; n < 3; n += 1) {
    const x = CANVAS_WIDTH / 2 - 24 + n * 24;
    const y = CANVAS_HEIGHT - 46;
    ctx.fillStyle = n < settled ? PALETTE.moon : 'rgba(230, 233, 245, 0.25)';
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = SMALL_FONT;
  const ringName = `ring ${puzzle.selected + 1} of 3 — drag it, or ← → to turn · Tab to choose a ring`;
  ctx.fillText(ringName, CANVAS_WIDTH / 2, CANVAS_HEIGHT - 20);
}

function drawBreathing(ctx, puzzle, cx, cy) {
  const swell = breathSwell(puzzle);
  const radius = 62 + swell * 92;
  const halo = ctx.createRadialGradient(cx, cy, radius * 0.4, cx, cy, radius * 1.6);
  halo.addColorStop(0, 'rgba(232, 217, 160, 0.16)');
  halo.addColorStop(1, 'rgba(232, 217, 160, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.6, 0, 2 * Math.PI);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244, 227, 178, 0.9)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = CUE_FONT;
  ctx.fillText(breathCue(puzzle), cx, cy + 14);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = HINT_FONT;
  ctx.fillText('slow breaths, in and out — the night is done turning', cx, cy + radius + 44);
  for (let n = 0; n < BREATH_COUNT; n += 1) {
    const x = cx - 36 + n * 24;
    ctx.fillStyle = n < puzzle.breathIndex ? PALETTE.moon : 'rgba(230, 233, 245, 0.25)';
    ctx.beginPath();
    ctx.arc(x, CANVAS_HEIGHT - 46, 6, 0, 2 * Math.PI);
    ctx.fill();
  }
}

function drawGoodnight(ctx, cx, cy) {
  // The moon stays above; the words sit clear below it, never on top of it.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = TITLE_FONT;
  ctx.fillText('goodnight', cx, cy + 108);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = HINT_FONT;
  ctx.fillText('the path is whole, the stars will keep watch', cx, cy + 146);
  ctx.font = SMALL_FONT;
  ctx.fillText('press R or click to play again', cx, cy + 182);
}

/** Draw the whole scene for the puzzle's current state. */
export function render(ctx, puzzle, width, height) {
  const scale = Math.min(width / CANVAS_WIDTH, height / CANVAS_HEIGHT);
  const offsetX = (width - CANVAS_WIDTH * scale) / 2;
  const offsetY = (height - CANVAS_HEIGHT * scale) / 2;
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const cx = CANVAS_WIDTH / 2;
  const cy = CANVAS_HEIGHT / 2 + 6;

  drawSky(ctx, puzzle, CANVAS_WIDTH, CANVAS_HEIGHT);
  if (puzzle.phase === 'breathe') {
    drawMoon(ctx, puzzle, cx, cy);
    ctx.fillStyle = PALETTE.veil;
    ctx.globalAlpha = puzzle.veil;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.globalAlpha = 1;
    drawBreathing(ctx, puzzle, cx, cy);
    return;
  }
  if (puzzle.phase === 'goodnight') {
    drawMoon(ctx, puzzle, cx, cy);
    ctx.fillStyle = PALETTE.veil;
    ctx.globalAlpha = puzzle.veil;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.globalAlpha = 1;
    drawGoodnight(ctx, cx, cy);
    return;
  }
  drawPathHint(ctx, cx, cy);
  drawMoon(ctx, puzzle, cx, cy);
  puzzle.rings.forEach((ring, index) => drawRing(ctx, puzzle, ring, index, cx, cy));
  // The veil deepens over the scene, never over the words.
  ctx.fillStyle = PALETTE.veil;
  ctx.globalAlpha = puzzle.veil;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.globalAlpha = 1;
  drawPlayText(ctx, puzzle);
}
