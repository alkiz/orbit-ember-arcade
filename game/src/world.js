// Orbit Ember world: the ship, the planets that bend its flight, the shards it
// chases, the mines and asteroids it must dodge, and the wave that ties them
// together. All simulation is fixed-step and seeded, so ?seed=N replays the
// same field every time.
import { FIELD, SHIP, GRAVITY, SCORING, waveSpec } from './config.js';
import { makeRng, range, rangeInt, pick } from './random.js';
import { playPickup, playExplosion, playWaveClear, playLaunch, playGameOver } from './audio.js';

export const EVENT_NONE = 0;
export const EVENT_PICKUP = 1;
export const EVENT_HIT = 2;
export const EVENT_WAVE_CLEAR = 4;
export const EVENT_OVER = 8;

export const STEP = 1 / 60;
const PAD = { x: 130, y: FIELD.height / 2 };
const PLANET_COLORS = ['#c96f3b', '#4b7fb8', '#7a5fb8', '#3f9e7a', '#b85c7a'];
const PLANET_NAMES = ['Ember Prime', 'Tide Hollow', 'Violet Deep', 'Jade Drift', 'Rose Maw'];

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function makeStars(rng) {
  const stars = [];
  for (let i = 0; i < 170; i += 1) {
    stars.push({
      x: rng() * FIELD.width,
      y: rng() * FIELD.height,
      r: range(rng, 0.6, 2.2),
      twinkle: range(rng, 0, Math.PI * 2),
      speed: range(rng, 0.4, 1.6),
    });
  }
  return stars;
}

function makeNebulae(rng) {
  const nebulae = [];
  for (let i = 0; i < 5; i += 1) {
    nebulae.push({
      x: rng() * FIELD.width,
      y: rng() * FIELD.height,
      r: range(rng, 180, 340),
      color: pick(rng, ['#3b1d5e', '#0d2b45', '#4a154b', '#123a2e']),
    });
  }
  return nebulae;
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    seed,
    rng,
    state: null,
    stars: makeStars(rng),
    nebulae: makeNebulae(rng),
  };
  world.reset = () => resetWorld(world);
  world.step = (dt, input) => stepWorld(world, dt, input);
  world.launch = (vx, vy) => launchShip(world, vx, vy);
  world.startGame = () => startGame(world);
  world.skipToWave = (wave) => skipToWave(world, wave);
  world.predict = (vx, vy) => predictPath(world, vx, vy);
  world.reset();
  return world;
}

function resetWorld(world) {
  const s = {
    screen: 'title',
    score: 0,
    best: 0,
    lives: 3,
    wave: 1,
    combo: 0,
    comboTimer: 0,
    shardsTaken: 0,
    shardsTarget: 0,
    time: 0,
    elapsed: 0,
    shake: 0,
    banner: '',
    bannerTimer: 0,
    waveClearTimer: 0,
    overReason: '',
    muted: false,
    ship: {
      x: PAD.x,
      y: PAD.y,
      vx: 0,
      vy: 0,
      angle: 0,
      alive: true,
      invuln: 0,
      trailTimer: 0,
      thrusting: false,
    },
    planets: [],
    shards: [],
    mines: [],
    asteroids: [],
    particles: [],
    floaters: [],
  };
  try {
    s.best = Number(window.localStorage.getItem('orbit-ember-best') || 0) || 0;
  } catch {
    s.best = 0;
  }
  world.state = s;
  buildWave(world, 1);
  s.screen = 'title';
}

function buildWave(world, wave) {
  const s = world.state;
  const rng = world.rng;
  const spec = waveSpec(wave);
  s.wave = wave;
  s.shardsTarget = spec.shards;
  s.shardsTaken = 0;
  s.waveClearTimer = 0;

  s.planets = [];
  for (let i = 0; i < spec.planets; i += 1) {
    let x;
    let y;
    let tries = 0;
    do {
      x = range(rng, 420, FIELD.width - 120);
      y = range(rng, 110, FIELD.height - 110);
      tries += 1;
    } while (tries < 40 && (distance(x, y, PAD.x, PAD.y) < GRAVITY.padClearance
      || s.planets.some((p) => distance(x, y, p.x, p.y) < 260)));
    const radius = range(rng, 42, 68);
    s.planets.push({
      x, y,
      radius,
      mass: radius * radius * 1.15,
      color: PLANET_COLORS[(wave + i) % PLANET_COLORS.length],
      name: PLANET_NAMES[(wave + i) % PLANET_NAMES.length],
      ring: rng() < 0.55,
      ringTilt: range(rng, -0.5, 0.5),
      rot: range(rng, 0, Math.PI * 2),
      rotSpeed: range(rng, -0.12, 0.12),
    });
  }

  s.shards = [];
  for (let i = 0; i < spec.shards; i += 1) {
    let x;
    let y;
    let tries = 0;
    do {
      x = range(rng, 300, FIELD.width - 60);
      y = range(rng, 70, FIELD.height - 70);
      tries += 1;
    } while (tries < 40 && s.planets.some((p) => distance(x, y, p.x, p.y) < p.radius + 70));
    s.shards.push({ x, y, taken: false, phase: range(rng, 0, Math.PI * 2), spin: range(rng, 1.2, 2.4) });
  }

  s.mines = [];
  for (let i = 0; i < spec.mines; i += 1) {
    let x;
    let y;
    let tries = 0;
    do {
      x = range(rng, 380, FIELD.width - 70);
      y = range(rng, 80, FIELD.height - 80);
      tries += 1;
    } while (tries < 40 && (distance(x, y, PAD.x, PAD.y) < 220
      || s.planets.some((p) => distance(x, y, p.x, p.y) < p.radius + 60)
      || s.shards.some((sh) => distance(x, y, sh.x, sh.y) < 90)));
    s.mines.push({
      x, y,
      r: 17,
      baseX: x, baseY: y,
      driftPhase: range(rng, 0, Math.PI * 2),
      driftSpeed: range(rng, 0.3, 0.7),
      driftAmp: spec.mineDrift,
      blink: range(rng, 0, Math.PI * 2),
    });
  }

  s.asteroids = [];
  for (let i = 0; i < spec.asteroids; i += 1) {
    const fromLeft = rng() < 0.5;
    s.asteroids.push({
      x: fromLeft ? -40 : FIELD.width + 40,
      y: range(rng, 60, FIELD.height - 60),
      vx: (fromLeft ? 1 : -1) * spec.asteroidSpeed * range(rng, 0.8, 1.3),
      vy: range(rng, -14, 14),
      r: range(rng, 14, 30),
      rot: range(rng, 0, Math.PI * 2),
      rotSpeed: range(rng, -1.2, 1.2),
      verts: Array.from({ length: 9 }, () => range(rng, 0.72, 1.15)),
    });
  }
}

function startGame(world) {
  const s = world.state;
  s.score = 0;
  s.lives = 3;
  s.combo = 0;
  s.comboTimer = 0;
  s.elapsed = 0;
  s.overReason = '';
  s.particles = [];
  s.floaters = [];
  resetShip(world);
  buildWave(world, 1);
  s.screen = 'play';
  showBanner(world, 'WAVE 1 — COLLECT THE SHARDS');
}

function skipToWave(world, wave) {
  const s = world.state;
  s.score = (wave - 1) * 500;
  s.lives = 3;
  s.combo = 0;
  s.elapsed = 0;
  s.particles = [];
  s.floaters = [];
  resetShip(world);
  buildWave(world, wave);
  s.screen = 'play';
  showBanner(world, `WAVE ${wave} — IT GETS BUSIER`);
}

function resetShip(world) {
  const s = world.state;
  s.ship.x = PAD.x;
  s.ship.y = PAD.y;
  s.ship.vx = 0;
  s.ship.vy = 0;
  s.ship.angle = 0;
  s.ship.alive = true;
  s.ship.invuln = 1.2;
  s.ship.trailTimer = 0;
}

function showBanner(world, text) {
  const s = world.state;
  s.banner = text;
  s.bannerTimer = 2.6;
}

function addFloater(world, x, y, text, color) {
  world.state.floaters.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
}

function burst(world, x, y, color, count, speed) {
  const s = world.state;
  for (let i = 0; i < count; i += 1) {
    const angle = world.rng() * Math.PI * 2;
    const v = range(world.rng, speed * 0.3, speed);
    s.particles.push({
      x, y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v,
      life: range(world.rng, 0.35, 0.8),
      maxLife: 0.8,
      size: range(world.rng, 2, 5),
      color,
    });
  }
}

function launchShip(world, vx, vy) {
  const s = world.state;
  if (s.screen !== 'play' || !s.ship.alive) return false;
  const speed = Math.hypot(vx, vy);
  if (speed < 40) return false;
  const clamped = Math.min(speed, SHIP.maxLaunch);
  s.ship.vx = (vx / speed) * clamped;
  s.ship.vy = (vy / speed) * clamped;
  s.ship.angle = Math.atan2(s.ship.vy, s.ship.vx);
  playLaunch();
  burst(world, s.ship.x, s.ship.y, '#ffb347', 10, 160);
  return true;
}

/** Dotted preview of where a launch with (vx, vy) would fly under gravity. */
function predictPath(world, vx, vy) {
  const s = world.state;
  const points = [];
  let x = s.ship.x;
  let y = s.ship.y;
  let px = vx;
  let py = vy;
  const dt = 1 / 30;
  for (let i = 0; i < 46; i += 1) {
    for (const p of s.planets) {
      const dx = p.x - x;
      const dy = p.y - y;
      const d2 = dx * dx + dy * dy;
      const d = Math.sqrt(d2) || 1;
      if (d < p.radius + 6) return points;
      const accel = Math.min(GRAVITY.constant * p.mass / d2, GRAVITY.maxAccel);
      px += (dx / d) * accel * dt;
      py += (dy / d) * accel * dt;
    }
    x += px * dt;
    y += py * dt;
    if (x < -20 || x > FIELD.width + 20 || y < -20 || y > FIELD.height + 20) break;
    if (i % 2 === 0) points.push({ x, y });
  }
  return points;
}

function gravityAt(world, x, y) {
  const s = world.state;
  let ax = 0;
  let ay = 0;
  for (const p of s.planets) {
    const dx = p.x - x;
    const dy = p.y - y;
    const d2 = dx * dx + dy * dy;
    const d = Math.sqrt(d2) || 1;
    if (d <= p.radius) continue;
    const accel = Math.min(GRAVITY.constant * p.mass / d2, GRAVITY.maxAccel);
    ax += (dx / d) * accel;
    ay += (dy / d) * accel;
  }
  return { ax, ay };
}

function hitShip(world, reason) {
  const s = world.state;
  if (s.ship.invuln > 0 || !s.ship.alive) return EVENT_NONE;
  s.lives -= 1;
  s.combo = 0;
  s.shake = 14;
  burst(world, s.ship.x, s.ship.y, '#ff6b35', 42, 320);
  burst(world, s.ship.x, s.ship.y, '#ffd166', 20, 200);
  playExplosion();
  if (s.lives <= 0) {
    s.ship.alive = false;
    s.overReason = reason;
    s.screen = 'over';
    if (s.score > s.best) {
      s.best = s.score;
      try {
        window.localStorage.setItem('orbit-ember-best', String(s.best));
      } catch {
        // Best score is a nicety; storage may be unavailable.
      }
    }
    playGameOver();
    return EVENT_HIT | EVENT_OVER;
  }
  addFloater(world, s.ship.x, s.ship.y - 30, reason, '#ff8fa3');
  resetShip(world);
  return EVENT_HIT;
}

function stepWorld(world, dt, input) {
  const s = world.state;
  s.time += dt;
  if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 30);
  if (s.bannerTimer > 0) s.bannerTimer -= dt;
  if (s.comboTimer > 0) {
    s.comboTimer -= dt;
    if (s.comboTimer <= 0) s.combo = 0;
  }
  for (let i = s.particles.length - 1; i >= 0; i -= 1) {
    const p = s.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.98;
    p.vy *= 0.98;
    if (p.life <= 0) s.particles.splice(i, 1);
  }
  for (let i = s.floaters.length - 1; i >= 0; i -= 1) {
    const f = s.floaters[i];
    f.life -= dt;
    f.y -= 34 * dt;
    if (f.life <= 0) s.floaters.splice(i, 1);
  }
  for (const p of s.planets) p.rot += p.rotSpeed * dt;
  for (const m of s.mines) {
    m.x = m.baseX + Math.cos(s.time * m.driftSpeed + m.driftPhase) * m.driftAmp;
    m.y = m.baseY + Math.sin(s.time * m.driftSpeed * 0.8 + m.driftPhase) * m.driftAmp;
    m.blink += dt;
  }
  for (const a of s.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.rotSpeed * dt;
    if (a.x < -60) a.x = FIELD.width + 50;
    if (a.x > FIELD.width + 60) a.x = -50;
    if (a.y < -60) a.y = FIELD.height + 50;
    if (a.y > FIELD.height + 60) a.y = -50;
  }

  if (s.screen !== 'play') return EVENT_NONE;
  s.elapsed += dt;
  const ship = s.ship;
  if (ship.invuln > 0) ship.invuln -= dt;

  // Slingshot release from the input, or a held drag keeps the ship parked.
  if (input && input.launch) {
    launchShip(world, input.launch.x, input.launch.y);
  }
  const aiming = input ? input.aiming : false;
  if (aiming && ship.alive) {
    ship.vx = 0;
    ship.vy = 0;
  } else if (ship.alive) {
    // Gentle thrust, then gravity, then integrate.
    const thrust = input ? input.thrust : { x: 0, y: 0 };
    ship.thrusting = thrust.x !== 0 || thrust.y !== 0;
    ship.vx += thrust.x * SHIP.thrust * dt;
    ship.vy += thrust.y * SHIP.thrust * dt;
    const g = gravityAt(world, ship.x, ship.y);
    ship.vx += g.ax * dt;
    ship.vy += g.ay * dt;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (speed > 60) ship.angle = Math.atan2(ship.vy, ship.vx);

    // Glowing trail while the ember flies.
    ship.trailTimer -= dt;
    if (ship.trailTimer <= 0 && speed > 80) {
      ship.trailTimer = SHIP.trailEvery;
      s.particles.push({
        x: ship.x - Math.cos(ship.angle) * 14,
        y: ship.y - Math.sin(ship.angle) * 14,
        vx: -ship.vx * 0.05 + range(world.rng, -12, 12),
        vy: -ship.vy * 0.05 + range(world.rng, -12, 12),
        life: 0.5,
        maxLife: 0.5,
        size: range(world.rng, 2.5, 5),
        color: pick(world.rng, ['#ffb347', '#ff6b35', '#ffd166']),
      });
    }
  }

  if (!ship.alive) return EVENT_NONE;

  // Bounce softly off the field edges instead of dying on them.
  if (ship.x < SHIP.radius) { ship.x = SHIP.radius; ship.vx = Math.abs(ship.vx) * 0.55; }
  if (ship.x > FIELD.width - SHIP.radius) { ship.x = FIELD.width - SHIP.radius; ship.vx = -Math.abs(ship.vx) * 0.55; }
  if (ship.y < SHIP.radius) { ship.y = SHIP.radius; ship.vy = Math.abs(ship.vy) * 0.55; }
  if (ship.y > FIELD.height - SHIP.radius) { ship.y = FIELD.height - SHIP.radius; ship.vy = -Math.abs(ship.vy) * 0.55; }

  // Planets: a hard hit costs a life; a close graze just bends the flight.
  for (const p of s.planets) {
    if (distance(ship.x, ship.y, p.x, p.y) < p.radius + SHIP.radius - 2) {
      return hitShip(world, 'CRASHED INTO ' + p.name.toUpperCase());
    }
  }

  // Shards: fly through one to collect it; quick chains raise the combo.
  let events = EVENT_NONE;
  for (const shard of s.shards) {
    if (shard.taken) continue;
    if (distance(ship.x, ship.y, shard.x, shard.y) < SHIP.radius + 20) {
      shard.taken = true;
      s.shardsTaken += 1;
      if (s.comboTimer > 0) s.combo = Math.min(s.combo + 1, SCORING.comboMax);
      else s.combo = 1;
      s.comboTimer = SCORING.comboWindow;
      const gained = SCORING.shard * s.combo;
      s.score += gained;
      burst(world, shard.x, shard.y, '#7df9ff', 18, 180);
      addFloater(world, shard.x, shard.y - 18, `+${gained}`, '#7df9ff');
      playPickup(s.combo);
      events |= EVENT_PICKUP;
    }
  }

  // Mines and asteroids: touching one costs a life.
  if (ship.invuln <= 0) {
    for (const m of s.mines) {
      if (distance(ship.x, ship.y, m.x, m.y) < m.r + SHIP.radius - 2) {
        return events | hitShip(world, 'VOID MINE!');
      }
    }
    for (const a of s.asteroids) {
      if (distance(ship.x, ship.y, a.x, a.y) < a.r * 0.85 + SHIP.radius - 2) {
        return events | hitShip(world, 'ASTEROID HIT!');
      }
    }
  }

  // Wave clear: every shard taken. A short fanfare, then the next wave.
  if (s.shardsTaken >= s.shardsTarget && s.waveClearTimer <= 0) {
    s.score += SCORING.waveClearBonus;
    addFloater(world, FIELD.width / 2, FIELD.height / 2 - 60, `WAVE BONUS +${SCORING.waveClearBonus}`, '#ffd166');
    playWaveClear();
    s.waveClearTimer = 1.6;
    events |= EVENT_WAVE_CLEAR;
  }
  if (s.waveClearTimer > 0) {
    s.waveClearTimer -= dt;
    if (s.waveClearTimer <= 0) {
      buildWave(world, s.wave + 1);
      showBanner(world, `WAVE ${s.wave} — IT GETS BUSIER`);
    }
  }
  return events;
}
