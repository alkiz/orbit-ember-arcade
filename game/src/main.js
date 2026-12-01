// Orbit Ember entry point: the canvas, the fixed-step loop, the screen state
// machine (title / play / pause / over), and the ?shot= staging that paints a
// scene twice and raises window.__shotReady for screenshots. The game also
// exposes window.__orbit for playtests: screen() and the live state.
import { FIELD, SHIP } from './config.js';
import { STEP, createWorld } from './world.js';
import { render } from './render.js';
import { createInput, thrustVector, wasPressed, takeRelease } from './input.js';
import { stageShot } from './shots.js';
import { unlockAudio, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = FIELD.width;
canvas.height = FIELD.height;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 1) || 1;
const shotName = params.get('shot');
const statusEl = document.getElementById('status');

const world = createWorld(seed);
const input = createInput(canvas);

let screen = 'title';
let lastTime = performance.now();
let accumulator = 0;

function setScreen(next) {
  screen = next;
  world.state.screen = next;
  updateStatus();
}

function updateStatus() {
  if (!statusEl) return;
  const s = world.state;
  statusEl.textContent = `Orbit Ember: ${screen}, score ${s.score}, lives ${s.lives}, wave ${s.wave}.`;
}

function startOrRestart() {
  unlockAudio();
  world.startGame();
  setScreen('play');
}

function togglePause() {
  if (screen === 'play') setScreen('pause');
  else if (screen === 'pause') setScreen('play');
}

function handleMenuKeys() {
  if (wasPressed(input, 'Enter') || wasPressed(input, 'Space')) {
    if (screen === 'title' || screen === 'over') startOrRestart();
    else if (screen === 'pause') setScreen('play');
  }
  if (wasPressed(input, 'KeyP')) togglePause();
  if (wasPressed(input, 'KeyM')) {
    setMuted(!isMuted());
    world.state.muted = isMuted();
  }
}

/** The slingshot aim the renderer draws, with a gravity-bent preview path. */
function currentAim() {
  if (!input.dragging || screen !== 'play') return null;
  const s = world.state;
  const dx = input.dragStart.x - input.dragCurrent.x;
  const dy = input.dragStart.y - input.dragCurrent.y;
  const drag = Math.hypot(dx, dy);
  if (drag < 12) {
    return { dragging: true, dragStart: input.dragStart, dragCurrent: input.dragCurrent, predicted: [] };
  }
  const vx = dx * SHIP.launchPower;
  const vy = dy * SHIP.launchPower;
  return {
    dragging: true,
    dragStart: input.dragStart,
    dragCurrent: input.dragCurrent,
    predicted: world.predict(vx, vy),
  };
}

function frame(now) {
  const elapsed = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  handleMenuKeys();

  if (screen === 'play') {
    const release = takeRelease(input);
    const launch = release && Math.hypot(release.x, release.y) > 12
      ? { x: release.x * SHIP.launchPower, y: release.y * SHIP.launchPower }
      : null;
    const stepInput = {
      thrust: thrustVector(input),
      aiming: input.dragging,
      launch,
    };
    accumulator += elapsed;
    while (accumulator >= STEP) {
      world.step(STEP, stepInput);
      stepInput.launch = null;
      accumulator -= STEP;
    }
    if (world.state.screen === 'over') setScreen('over');
  } else {
    // Title, pause and game-over screens still animate the sky.
    accumulator += elapsed;
    while (accumulator >= STEP) {
      world.step(STEP, { thrust: { x: 0, y: 0 }, aiming: false, launch: null });
      accumulator -= STEP;
    }
  }

  render(ctx, world, currentAim());
  requestAnimationFrame(frame);
}

window.__orbit = {
  screen: () => screen,
  // A getter, not a snapshot: world.reset() replaces world.state, so a plain
  // reference would keep pointing at the stale first state.
  get state() { return world.state; },
  world,
  start: startOrRestart,
  launch: (vx, vy) => world.launch(vx, vy),
};

// A screenshot scene: stage it from the real rules, clear any transient
// floating text (a crash notice fades in a second; a still frame should not
// catch it mid-fade), paint twice, then signal.
if (shotName) {
  const staged = stageShot(shotName, world);
  world.state.floaters = [];
  setScreen(staged);
  render(ctx, world, null);
  render(ctx, world, null);
  window.__shotReady = true;
} else {
  updateStatus();
  requestAnimationFrame(frame);
}
