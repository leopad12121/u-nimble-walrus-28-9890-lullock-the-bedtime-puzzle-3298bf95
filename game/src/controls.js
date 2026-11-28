// Keyboard and mouse for the rings. Keys turn the selected ring at a gentle
// pace; Tab moves the selection; a click picks a ring and a drag turns it,
// chased slowly so even a fast flick never spins a ring fast.
import { dragRingTo, selectRing, turnSelected } from './puzzle.js';
import { angleDelta } from './rng.js';

const KEY_STEP = 1 / 60;

/**
 * Wire the canvas up. `onFirstGesture` wakes the hum (browsers only allow
 * sound after a gesture); `onRestart` starts a fresh session from the
 * goodnight screen. Returns a small handle the main loop polls each frame.
 */
export function attachControls(canvas, puzzle, onFirstGesture, onRestart) {
  const held = { left: false, right: false };
  const drag = { ring: -1, startPointer: 0, startRotation: 0, active: false };
  const centre = () => ({ x: canvas.width / 2, y: canvas.height / 2 + 6 });

  function pointerAngle(event) {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left - centre().x;
    const y = event.clientY - rect.top - centre().y;
    return Math.atan2(y, x);
  }

  function ringAt(event) {
    const rect = canvas.getBoundingClientRect();
    const dx = event.clientX - rect.left - centre().x;
    const dy = event.clientY - rect.top - centre().y;
    const distance = Math.hypot(dx, dy);
    let best = -1;
    let bestGap = Infinity;
    puzzle.rings.forEach((ring, index) => {
      const gap = Math.abs(distance - ring.radius);
      if (gap < bestGap) {
        bestGap = gap;
        best = index;
      }
    });
    return bestGap <= 26 ? best : -1;
  }

  function onKeyDown(event) {
    if (event.key === 'Tab') {
      event.preventDefault();
      selectRing(puzzle, puzzle.selected + 1);
      onFirstGesture();
      return;
    }
    if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') {
      held.left = true;
      event.preventDefault();
      onFirstGesture();
    } else if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') {
      held.right = true;
      event.preventDefault();
      onFirstGesture();
    } else if (event.key === 'r' || event.key === 'R') {
      if (puzzle.phase === 'goodnight') onRestart();
    }
  }

  function onKeyUp(event) {
    if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') held.left = false;
    if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') held.right = false;
  }

  function onPointerDown(event) {
    onFirstGesture();
    if (puzzle.phase === 'goodnight') {
      onRestart();
      return;
    }
    const ring = ringAt(event);
    if (ring === -1) return;
    selectRing(puzzle, ring);
    drag.ring = ring;
    drag.startPointer = pointerAngle(event);
    drag.startRotation = puzzle.rings[ring].rotation;
    drag.active = true;
    canvas.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event) {
    if (!drag.active || drag.ring === -1) return;
    const turn = angleDelta(drag.startPointer, pointerAngle(event));
    dragRingTo(puzzle, drag.ring, drag.startRotation + turn);
  }

  function onPointerUp() {
    drag.active = false;
    drag.ring = -1;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);

  return {
    /** Turn the selected ring for one frame from whatever keys are held. */
    poll() {
      if (held.left && !held.right) turnSelected(puzzle, -1, KEY_STEP);
      else if (held.right && !held.left) turnSelected(puzzle, 1, KEY_STEP);
    },
  };
}
