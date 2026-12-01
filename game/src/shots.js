// Screenshot scenes behind ?shot=start|play|wave|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot that fires the slingshot at the nearest shard, so the frame
// is what a short game really looks like and the same seed always gives the
// same frame.
import { FIELD, SHIP } from './config.js';
import { STEP, EVENT_OVER } from './world.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 24;
const WAVE_SECONDS = 2;
const END_LIMIT_SECONDS = 300;

/** Launch the ship straight at a point, with enough power to get there. */
function fireAt(world, targetX, targetY, power) {
  const s = world.state;
  const dx = targetX - s.ship.x;
  const dy = targetY - s.ship.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = Math.min(SHIP.maxLaunch, 260 + dist * power);
  world.launch((dx / dist) * speed, (dy / dist) * speed);
}

/** The nearest shard the ship has not taken yet, or null. */
function nearestShard(state) {
  let best = null;
  let bestDist = Infinity;
  for (const shard of state.shards) {
    if (shard.taken) continue;
    const d = Math.hypot(shard.x - state.ship.x, shard.y - state.ship.y);
    if (d < bestDist) {
      bestDist = d;
      best = shard;
    }
  }
  return best;
}

/** The nearest mine, for the end scene's deliberately doomed pilot. */
function nearestMine(state) {
  let best = null;
  let bestDist = Infinity;
  for (const mine of state.mines) {
    const d = Math.hypot(mine.x - state.ship.x, mine.y - state.ship.y);
    if (d < bestDist) {
      bestDist = d;
      best = mine;
    }
  }
  return best;
}

/** Distance from point (px, py) to the segment (ax, ay)-(bx, by). */
function segmentDistance(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** True when a straight launch from the ship to the target stays clear of planets (and mines, when avoiding them). */
function launchIsClear(state, target, avoidMines) {
  const s = state.ship;
  for (const p of state.planets) {
    if (segmentDistance(p.x, p.y, s.x, s.y, target.x, target.y) < p.radius + 55) return false;
  }
  if (avoidMines) {
    for (const m of state.mines) {
      if (segmentDistance(m.x, m.y, s.x, s.y, target.x, target.y) < 60) return false;
    }
  }
  return true;
}

/**
 * Steering thrust for the autopilot: pull toward the target, push away from
 * planets and (when avoiding them) mines and asteroids that get too close —
 * the way a careful player would fly.
 */
function steerThrust(state, target, avoidMines) {
  const ship = state.ship;
  let tx = 0;
  let ty = 0;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const d = Math.hypot(dx, dy) || 1;
  tx = dx / d;
  ty = dy / d;
  const repel = (ox, oy, radius, zone, weight) => {
    const rx = ship.x - ox;
    const ry = ship.y - oy;
    const rd = Math.hypot(rx, ry) || 1;
    if (rd < zone) {
      const w = (1 - (rd - radius) / (zone - radius)) * weight;
      tx += (rx / rd) * w;
      ty += (ry / rd) * w;
    }
  };
  for (const p of state.planets) repel(p.x, p.y, p.radius, p.radius + 150, 2.4);
  if (avoidMines) {
    for (const m of state.mines) repel(m.x, m.y, m.r, 130, 2.6);
    for (const a of state.asteroids) repel(a.x, a.y, a.r, 130, 2.0);
  }
  const len = Math.hypot(tx, ty) || 1;
  return { x: tx / len, y: ty / len };
}

/**
 * Step the world while the autopilot steers toward its target with gentle
 * thrust (as a player holding WASD would) and fires the slingshot whenever the
 * ship has slowed and the line to the target is clear, or whenever a while has
 * passed with no shard collected. `aimAt` picks the target each step;
 * `stopWhen` ends the run early. Returns true when the game ended.
 */
function autopilotRun(world, seconds, aimAt, stopWhen, avoidMines = true) {
  const steps = Math.floor(seconds / STEP);
  let lastTaken = world.state.shardsTaken;
  let sinceTaken = 0;
  for (let i = 0; i < steps; i += 1) {
    const s = world.state;
    if (s.screen !== 'play') return true;
    const target = aimAt(s);
    const thrust = target && s.ship.alive ? steerThrust(s, target, avoidMines) : { x: 0, y: 0 };
    const speed = Math.hypot(s.ship.vx, s.ship.vy);
    if (s.shardsTaken !== lastTaken) {
      lastTaken = s.shardsTaken;
      sinceTaken = 0;
    } else {
      sinceTaken += STEP;
    }
    if (s.ship.alive && target && (speed < 260 || sinceTaken > 7) && launchIsClear(s, target, avoidMines)) {
      // A stalled ship gets a fresh launch instead of drifting forever.
      if (sinceTaken > 7) {
        s.ship.vx = 0;
        s.ship.vy = 0;
      }
      fireAt(world, target.x, target.y, 1.1);
      sinceTaken = 0;
    }
    const events = world.step(STEP, { thrust, aiming: false, launch: null });
    if (stopWhen && stopWhen(s)) return false;
    if (events & EVENT_OVER) return true;
  }
  return world.state.screen !== 'play';
}

/**
 * Set `world` to the named scene (start, play, wave or end; any other name is
 * start) and return the screen to draw over it. The screen returned is the
 * world's real screen, so a scene that ends in a crash shows the game over it
 * earned instead of a play screen it did not.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    world.startGame();
    autopilotRun(world, PLAY_SECONDS, nearestShard, null);
    if (world.state.screen !== 'play') {
      // The pilot crashed out: restart and play a shorter, safer run.
      world.startGame();
      autopilotRun(world, 10, nearestShard, null);
    }
    return world.state.screen;
  }
  if (name === 'wave') {
    world.skipToWave(2);
    autopilotRun(world, WAVE_SECONDS, nearestShard, null);
    if (world.state.screen !== 'play') {
      world.skipToWave(2);
      autopilotRun(world, WAVE_SECONDS, nearestShard, null);
    }
    return world.state.screen;
  }
  if (name === 'end') {
    world.startGame();
    // First play well enough to bank some score, then fly into a mine on purpose.
    autopilotRun(world, 30, nearestShard, (s) => s.score >= 300);
    if (world.state.screen !== 'play') {
      // The pilot died while banking score: start over, keeping the score.
      const banked = world.state.score;
      world.startGame();
      world.state.score = banked;
    }
    const s = world.state;
    s.lives = 1;
    s.ship.invuln = 0;
    autopilotRun(world, END_LIMIT_SECONDS, nearestMine, null, false);
    // If the doomed pilot somehow survived, force the ending on the spot.
    if (world.state.screen === 'play') {
      const st = world.state;
      const mine = nearestMine(st);
      st.ship.alive = true;
      st.ship.invuln = 0;
      if (mine) {
        st.ship.x = mine.x;
        st.ship.y = mine.y;
        st.ship.vx = 0;
        st.ship.vy = 0;
      }
      world.step(STEP, { thrust: { x: 0, y: 0 }, aiming: false, launch: null });
    }
    return world.state.screen;
  }
  // start: the title screen over a field that has been idling a while.
  for (let i = 0; i < START_SECONDS / STEP; i += 1) {
    world.step(STEP, { thrust: { x: 0, y: 0 }, aiming: false, launch: null });
  }
  return world.state.screen;
}
