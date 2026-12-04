// audio.js — every sound in the game, synthesised, no audio files.
// One job: WebAudio bleeps and drones — thrust hum, scan ping, discovery
// chime, dock clunk, nova drone. Silent until the first key or click,
// because browsers demand a gesture before sound.
export function createAudio() {
  return {
    ctx: null,
    master: null,
    muted: false,
    thrustOsc: null,
    thrustGain: null,
    thrustFilter: null,
  };
}

function ensure(audio) {
  if (audio.ctx) return true;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    audio.ctx = new Ctx();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.5;
    audio.master.connect(audio.ctx.destination);
    return true;
  } catch {
    return false;
  }
}

export function unlockAudio(audio) {
  if (!ensure(audio)) return;
  if (audio.ctx.state === 'suspended') audio.ctx.resume();
}

export function setMuted(audio, muted) {
  audio.muted = muted;
  if (audio.master) audio.master.gain.value = muted ? 0 : 0.5;
  if (muted) stopThrust(audio);
}

function blip(audio, freq, dur, type, vol, when = 0, slideTo = null) {
  if (!ensure(audio) || audio.muted || !audio.ctx) return;
  const t = audio.ctx.currentTime + when;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

// The scan ping: a sine sweep that falls as the ring travels out.
export function playScanPing(audio) {
  blip(audio, 880, 0.7, 'sine', 0.22, 0, 220);
}

// The discovery chime: three notes, rising — the moment a find lands.
export function playDiscovery(audio, rarity) {
  const base = rarity === 'relic' ? 523 : rarity === 'rare' ? 466 : 440;
  blip(audio, base, 0.35, 'triangle', 0.3, 0);
  blip(audio, base * 1.25, 0.4, 'triangle', 0.3, 0.09);
  blip(audio, base * 1.5, 0.55, 'triangle', 0.32, 0.18);
  if (rarity === 'relic') blip(audio, base * 2, 0.7, 'sine', 0.2, 0.27);
}

// Docking clunk + refuel tick.
export function playDock(audio) {
  blip(audio, 180, 0.18, 'square', 0.18, 0, 90);
  blip(audio, 660, 0.12, 'sine', 0.2, 0.12);
}

export function playUiBlip(audio) {
  blip(audio, 520, 0.07, 'sine', 0.12);
}

// The nova drone: a low swell as the deadline closes in.
export function playNovaDrone(audio) {
  blip(audio, 55, 2.2, 'sawtooth', 0.16, 0, 38);
  blip(audio, 82, 2.2, 'sine', 0.12, 0.1, 55);
}

// Continuous thrust hum, started/stopped with the burn.
export function startThrust(audio) {
  if (!ensure(audio) || audio.muted || audio.thrustOsc || !audio.ctx) return;
  const osc = audio.ctx.createOscillator();
  const filter = audio.ctx.createBiquadFilter();
  const gain = audio.ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.value = 70;
  filter.type = 'lowpass';
  filter.frequency.value = 320;
  gain.gain.value = 0;
  gain.gain.linearRampToValueAtTime(0.1, audio.ctx.currentTime + 0.08);
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(audio.master);
  osc.start();
  audio.thrustOsc = osc;
  audio.thrustGain = gain;
  audio.thrustFilter = filter;
}

export function stopThrust(audio) {
  if (!audio.thrustOsc || !audio.ctx) return;
  const osc = audio.thrustOsc;
  const gain = audio.thrustGain;
  gain.gain.linearRampToValueAtTime(0, audio.ctx.currentTime + 0.1);
  osc.stop(audio.ctx.currentTime + 0.15);
  audio.thrustOsc = null;
  audio.thrustGain = null;
  audio.thrustFilter = null;
}
