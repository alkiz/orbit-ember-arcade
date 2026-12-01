// Orbit Ember tuning: field size, ship physics, gravity, waves and colours.
// One place for every number the world and the renderer share.
export const FIELD = { width: 1280, height: 800 };

export const SHIP = {
  radius: 14,
  // Slingshot launch: velocity = drag vector * this, clamped to maxLaunch.
  launchPower: 2.6,
  maxLaunch: 760,
  // Gentle WASD / arrow thrust, pixels per second squared.
  thrust: 260,
  maxSpeed: 620,
  // Seconds of mercy after a hit before the next one can land.
  invulnSeconds: 2.0,
  trailEvery: 0.016,
};

export const GRAVITY = {
  // Acceleration = G * mass / dist^2, capped so a close pass never explodes.
  constant: 26000,
  maxAccel: 1500,
  // Planets closer than this many pixels to the ship's launch pad never spawn.
  padClearance: 190,
};

export const SCORING = {
  shard: 100,
  waveClearBonus: 250,
  // Picking shards quickly in a row raises the multiplier: x1, x2, x3, x4 (cap).
  comboWindow: 3.0,
  comboMax: 4,
};

// How each wave is built. shardTarget grows, and the field gets busier and faster.
export function waveSpec(wave) {
  return {
    wave,
    shards: 4 + wave,
    planets: Math.min(1 + Math.floor(wave / 2), 4),
    mines: Math.min(2 + wave, 9),
    asteroids: Math.min(1 + wave, 7),
    asteroidSpeed: 26 + wave * 7,
    mineDrift: 8 + wave * 3,
  };
}

export const COLORS = {
  spaceTop: '#070b1e',
  spaceBottom: '#1a0b2e',
  nebulaA: '#3b1d5e',
  nebulaB: '#0d2b45',
  ember: '#ffb347',
  emberCore: '#fff3c4',
  flame: '#ff6b35',
  shard: '#7df9ff',
  shardGlow: '#35e0ff',
  mine: '#ff3b5c',
  asteroid: '#8a7f8d',
  planetRing: 'rgba(255, 255, 255, 0.35)',
  hudText: '#f5f0ff',
  hudDim: '#b9a8d9',
  banner: '#ffd166',
};
