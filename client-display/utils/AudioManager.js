/**
 * AudioManager — Sons procéduraux via Web Audio API.
 * Aucun fichier externe : tir, explosion, defuse, powerup générés à la volée.
 * Idéal pour un projet universitaire : ça marche partout, zéro dépendance.
 */
let ctx = null;

function getContext() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  }
  return ctx;
}

function playTone(freq, duration, type = 'square', vol = 0.08) {
  const c = getContext();
  if (c.state === 'suspended') c.resume();
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.connect(gain);
  gain.connect(c.destination);
  osc.frequency.value = freq;
  osc.type = type;
  gain.gain.setValueAtTime(vol, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration);
  osc.start(c.currentTime);
  osc.stop(c.currentTime + duration);
}

/** Tir : court "pek" */
export function playShoot() {
  playTone(880, 0.04, 'square', 0.06);
  setTimeout(() => playTone(440, 0.03, 'square', 0.04), 20);
}

/** Explosion : boom bas */
export function playExplosion() {
  const c = getContext();
  if (c.state === 'suspended') c.resume();
  const osc = c.createOscillator();
  const gain = c.createGain();
  const filter = c.createBiquadFilter();
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(c.destination);
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(80, c.currentTime);
  osc.frequency.exponentialRampToValueAtTime(20, c.currentTime + 0.15);
  filter.type = 'lowpass';
  filter.frequency.value = 400;
  gain.gain.setValueAtTime(0.15, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.2);
  osc.start(c.currentTime);
  osc.stop(c.currentTime + 0.2);
}

/** Defuse : clic satisfaisant */
export function playDefuse() {
  playTone(523, 0.06, 'sine', 0.1);
  setTimeout(() => playTone(784, 0.08, 'sine', 0.08), 50);
}

/** Power-up : petit jingle */
export function playPowerup() {
  [523, 659, 784].forEach((f, i) => {
    setTimeout(() => playTone(f, 0.1, 'sine', 0.07), i * 80);
  });
}
