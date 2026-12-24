// Procedural sound: a gentle plucked melody and small effects, no audio files.

let ctx = null;
let muted = false;
let musicTimer = null;
let step = 0;

const SCALE = [262, 294, 330, 392, 440, 523, 587, 659];
const MELODY = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 7, 5, 4, 2, -1];

export function startAudio() {
  if (ctx) { ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  musicTimer = setInterval(() => {
    if (muted || !ctx) return;
    const note = MELODY[step++ % MELODY.length];
    if (note >= 0) pluck(SCALE[note], 0.05, 1.6);
    if (step % 8 === 0) pluck(SCALE[0] / 2, 0.035, 3.2);
  }, 460);
}

function pluck(freq, gain, decay) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = "triangle"; osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  osc.connect(g).connect(ctx.destination);
  osc.start(t); osc.stop(t + decay);
}

export function sfx(name) {
  if (!ctx || muted) return;
  const notes = {
    pickup: [659, 880], quest: [523, 659, 784, 1046], hit: [180], hurt: [140, 110],
    swing: [420], beacon: [392, 523, 659, 784], chest: [587, 740, 880], mount: [330, 440],
    level: [440, 554, 659, 880], win: [523, 659, 784, 1046, 1318],
  }[name] || [440];
  notes.forEach((f, i) => setTimeout(() => pluck(f, name === "hit" || name === "hurt" ? 0.09 : 0.07, 0.7), i * 95));
}

export function toggleMute() {
  muted = !muted;
  return muted;
}
