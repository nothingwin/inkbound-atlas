// Synthesized score + effects. No audio files: a slow plucked-string
// arpeggio in D dorian over a soft drone, plus ink-and-paper foley.
export function createSynth() {
  let ctx = null, master = null, muted = false, step = 0, nextNote = 0;
  const SCALE = [293.66, 329.63, 349.23, 440.0, 523.25, 587.33, 659.25, 698.46];
  const PATTERN = [0, 3, 4, 2, 5, 4, 3, 1, 0, 3, 6, 5, 4, 2, 1, 2];
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination);
      const drone = ctx.createOscillator(), dg = ctx.createGain();
      drone.type = 'sine'; drone.frequency.value = 73.42; dg.gain.value = 0.045;
      drone.connect(dg); dg.connect(master); drone.start();
      nextNote = ctx.currentTime + 0.1;
      return true;
    } catch { return false; }
  }
  function pluck(freq, when, vol = 0.11, dur = 1.4) {
    const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    o.type = 'triangle'; o.frequency.value = freq;
    f.type = 'lowpass'; f.frequency.setValueAtTime(2400, when);
    f.frequency.exponentialRampToValueAtTime(500, when + dur);
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(vol, when + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(f); f.connect(g); g.connect(master);
    o.start(when); o.stop(when + dur + 0.05);
  }
  function tick(playing, danger) {
    if (!ctx || muted || !playing) return;
    const interval = danger ? 0.31 : 0.46;
    while (nextNote < ctx.currentTime + 0.25) {
      const idx = PATTERN[step % PATTERN.length];
      pluck(SCALE[idx] * (step % 32 >= 24 ? 0.5 : 1), Math.max(nextNote, ctx.currentTime), danger ? 0.13 : 0.09);
      if (step % 8 === 0) pluck(SCALE[0] / 2, Math.max(nextNote, ctx.currentTime), 0.12, 2.4);
      step++; nextNote += interval;
    }
  }
  function blip(freq, dur = 0.12, type = 'sine', vol = 0.14, slide = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  return {
    start: ensure,
    tick,
    get muted() { return muted; },
    toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; },
    step() { blip(190 + Math.random() * 60, 0.05, 'triangle', 0.035); },
    seal() { [587.33, 880, 1174.66].forEach((f, i) => setTimeout(() => blip(f, 0.35, 'sine', 0.16), i * 90)); },
    torch() { blip(392, 0.3, 'sine', 0.12, 392); },
    portal() { blip(220, 0.4, 'sawtooth', 0.05, 660); },
    gate() { blip(98, 0.25, 'square', 0.06, -40); },
    caught() { blip(311, 0.5, 'sawtooth', 0.14, -220); },
    unlock() { [440, 554.37, 659.25, 880].forEach((f, i) => setTimeout(() => blip(f, 0.5, 'triangle', 0.15), i * 110)); },
    win() { [293.66, 440, 587.33, 880, 1174.66].forEach((f, i) => setTimeout(() => blip(f, 0.7, 'triangle', 0.16), i * 130)); },
    lose() { [392, 329.63, 261.63, 196].forEach((f, i) => setTimeout(() => blip(f, 0.6, 'triangle', 0.14), i * 160)); },
  };
}
