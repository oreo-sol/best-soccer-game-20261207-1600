// Synthesised sound for Liga Kampung Cup — WebAudio only, no audio files.
// One clear job: every whistle, kick, cheer and click the game plays.
// All sounds are built from oscillators and filtered noise at run time.

let context = null;
let muted = false;
let cheerGain = null;
let cheerTimer = null;

function audioContext() {
  if (context) return context;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  context = new AudioCtx();
  return context;
}

// Call from the first user gesture so the browser lets sound start.
export function unlockAudio() {
  const ctx = audioContext();
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  if (muted) stopCheer();
  return muted;
}

function noiseBuffer(ctx, seconds) {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function playNoise({ seconds, filterFreq, gainPeak, attack = 0.01 }) {
  if (muted) return;
  const ctx = audioContext();
  if (!ctx) return;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx, seconds);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  filter.Q.value = 0.8;
  const gain = ctx.createGain();
  const now = ctx.currentTime;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(now);
  source.stop(now + seconds);
}

function playTone({ freq, freqEnd, seconds, type = 'sine', gainPeak = 0.2 }) {
  if (muted) return;
  const ctx = audioContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  osc.type = type;
  const now = ctx.currentTime;
  osc.frequency.setValueAtTime(freq, now);
  if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, now + seconds);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + seconds);
}

// A soft boot thump when a foot meets the ball.
export function playKick(power = 1) {
  playTone({ freq: 150, freqEnd: 55, seconds: 0.09, type: 'sine', gainPeak: 0.25 * power });
  playNoise({ seconds: 0.05, filterFreq: 900, gainPeak: 0.12 * power });
}

// A short pass blip, lighter than a kick.
export function playPass() {
  playTone({ freq: 520, freqEnd: 340, seconds: 0.07, type: 'triangle', gainPeak: 0.12 });
}

// The referee's whistle: one blast, or two short plus one long for full time.
export function playWhistle(blasts = 1) {
  if (muted) return;
  const ctx = audioContext();
  if (!ctx) return;
  const gap = 0.22;
  for (let i = 0; i < blasts; i++) {
    const start = ctx.currentTime + i * gap;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(2350, start);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 32;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 130;
    lfo.connect(lfoGain).connect(osc.frequency);
    const gain = ctx.createGain();
    const length = i === blasts - 1 && blasts > 1 ? 0.55 : 0.16;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.07, start + 0.015);
    gain.gain.setValueAtTime(0.07, start + length - 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + length + 0.02);
    lfo.start(start);
    lfo.stop(start + length + 0.02);
  }
}

// The crowd swells after a goal and fades on its own.
export function playCheer(seconds = 2.4) {
  if (muted) return;
  const ctx = audioContext();
  if (!ctx) return;
  stopCheer();
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx, seconds + 0.4);
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 700;
  filter.Q.value = 0.5;
  cheerGain = ctx.createGain();
  const now = ctx.currentTime;
  cheerGain.gain.setValueAtTime(0.0001, now);
  cheerGain.gain.exponentialRampToValueAtTime(0.16, now + 0.25);
  cheerGain.gain.setValueAtTime(0.16, now + Math.max(0.3, seconds - 0.8));
  cheerGain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  source.connect(filter).connect(cheerGain).connect(ctx.destination);
  source.start(now);
  source.stop(now + seconds + 0.05);
  cheerTimer = window.setTimeout(() => {
    try { source.stop(); } catch { /* already stopped */ }
    cheerGain = null;
  }, (seconds + 0.1) * 1000);
}

export function stopCheer() {
  if (cheerTimer) {
    window.clearTimeout(cheerTimer);
    cheerTimer = null;
  }
  if (cheerGain && context) {
    try { cheerGain.gain.cancelScheduledValues(context.currentTime); } catch { /* gone */ }
    cheerGain = null;
  }
}

// A small UI click for buttons and the kickoff.
export function playClick() {
  playTone({ freq: 880, freqEnd: 660, seconds: 0.05, type: 'triangle', gainPeak: 0.1 });
}

// A low crowd murmur that sits under play; started once, quiet on purpose.
export function startMurmur() {
  if (muted) return;
  const ctx = audioContext();
  if (!ctx) return;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx, 3);
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const gain = ctx.createGain();
  gain.gain.value = 0.018;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start();
}
