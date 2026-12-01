// Orbit Ember sound: every effect is synthesised with WebAudio, no audio files.
// The context is created lazily on the first user gesture, so loading the page
// (or a headless screenshot run) never needs audio permission.
let ctx = null;
let muted = false;
let master = null;

function ensureContext() {
  if (ctx) return ctx;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
  return ctx;
}

export function unlockAudio() {
  const c = ensureContext();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.35;
}

export function isMuted() {
  return muted;
}

function tone(freqFrom, freqTo, seconds, type, volume) {
  if (muted) return;
  const c = ensureContext();
  if (!c || !master) return;
  try {
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  } catch {
    // Audio is decoration; a failure here must never break the game.
  }
}

function noise(seconds, volume, lowpass) {
  if (muted) return;
  const c = ensureContext();
  if (!c || !master) return;
  try {
    const now = c.currentTime;
    const length = Math.max(1, Math.floor(c.sampleRate * seconds));
    const buffer = c.createBuffer(1, length, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = c.createBufferSource();
    source.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = c.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
  } catch {
    // Audio is decoration; a failure here must never break the game.
  }
}

/** Bright blip, pitch rising with the combo multiplier. */
export function playPickup(combo) {
  const base = 620 + Math.min(combo, 4) * 120;
  tone(base, base * 1.6, 0.12, 'sine', 0.5);
  tone(base * 2, base * 2.4, 0.08, 'triangle', 0.18);
}

/** Crunchy explosion for a mine or asteroid hit. */
export function playExplosion() {
  noise(0.45, 0.7, 900);
  tone(160, 40, 0.4, 'sawtooth', 0.4);
}

/** Short rising fanfare when a wave is cleared. */
export function playWaveClear() {
  const notes = [523, 659, 784, 1047];
  notes.forEach((freq, i) => {
    setTimeout(() => tone(freq, freq, 0.22, 'triangle', 0.4), i * 90);
  });
}

/** Soft whoosh when the slingshot fires. */
export function playLaunch() {
  noise(0.25, 0.3, 2400);
  tone(220, 520, 0.2, 'sine', 0.25);
}

/** Low sad fall for game over. */
export function playGameOver() {
  const notes = [392, 330, 262, 196];
  notes.forEach((freq, i) => {
    setTimeout(() => tone(freq, freq * 0.94, 0.35, 'sawtooth', 0.3), i * 170);
  });
}
