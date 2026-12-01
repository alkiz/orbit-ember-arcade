// Keyboard + mouse input for Orbit Ember. The canvas listens for WASD / arrows
// (gentle thrust), the slingshot drag (mouse down on the ship, drag, release to
// fire), and the menu keys the main loop reads (Enter, P, M).
import { FIELD } from './config.js';

export const KEY_THRUST = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    keys,
    // Mouse position in field coordinates (canvas is 1280x800 internally).
    mouse: { x: FIELD.width / 2, y: FIELD.height / 2 },
    dragging: false,
    dragStart: { x: 0, y: 0 },
    dragCurrent: { x: 0, y: 0 },
    // Set true for one frame when the player releases a drag.
    released: false,
    releaseVector: { x: 0, y: 0 },
    // Edge-triggered menu keys, consumed by the main loop.
    pressed: new Set(),
  };

  function toField(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    state.pressed.add(event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    keys.clear();
    state.dragging = false;
  });

  canvas.addEventListener('mousedown', (event) => {
    const p = toField(event);
    state.mouse = p;
    state.dragging = true;
    state.dragStart = { ...p };
    state.dragCurrent = { ...p };
  });
  canvas.addEventListener('mousemove', (event) => {
    const p = toField(event);
    state.mouse = p;
    if (state.dragging) state.dragCurrent = { ...p };
  });
  window.addEventListener('mouseup', () => {
    if (!state.dragging) return;
    state.dragging = false;
    state.released = true;
    state.releaseVector = {
      x: state.dragStart.x - state.dragCurrent.x,
      y: state.dragStart.y - state.dragCurrent.y,
    };
  });

  // Touch: one finger drags the slingshot exactly like the mouse.
  canvas.addEventListener('touchstart', (event) => {
    event.preventDefault();
    const touch = event.touches[0];
    const p = toField(touch);
    state.mouse = p;
    state.dragging = true;
    state.dragStart = { ...p };
    state.dragCurrent = { ...p };
  }, { passive: false });
  canvas.addEventListener('touchmove', (event) => {
    event.preventDefault();
    const p = toField(event.touches[0]);
    state.mouse = p;
    if (state.dragging) state.dragCurrent = { ...p };
  }, { passive: false });
  canvas.addEventListener('touchend', (event) => {
    event.preventDefault();
    if (!state.dragging) return;
    state.dragging = false;
    state.released = true;
    state.releaseVector = {
      x: state.dragStart.x - state.dragCurrent.x,
      y: state.dragStart.y - state.dragCurrent.y,
    };
  }, { passive: false });

  return state;
}

/** Normalised thrust from the keys held this frame: {x, y} each in [-1, 1]. */
export function thrustVector(input) {
  let x = 0;
  let y = 0;
  for (const code of input.keys) {
    const dir = KEY_THRUST[code];
    if (dir) {
      x += dir[0];
      y += dir[1];
    }
  }
  const len = Math.hypot(x, y);
  if (len > 1) {
    x /= len;
    y /= len;
  }
  return { x, y };
}

/** True once if the key was pressed since the last call; consumes it. */
export function wasPressed(input, code) {
  if (!input.pressed.has(code)) return false;
  input.pressed.delete(code);
  return true;
}

/** Consume a pending slingshot release, or null when there is none. */
export function takeRelease(input) {
  if (!input.released) return null;
  input.released = false;
  return { ...input.releaseVector };
}
