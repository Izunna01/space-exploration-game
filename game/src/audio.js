// audio.js — every sound the game makes, synthesised in WebAudio. No audio
// files: the engine hum follows thrust, a scan pings, a discovery chimes.
// Everything is guarded: until the first gesture there is no context, and a
// headless run without audio simply stays silent.
export function createAudio() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 48;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineGain);
      engineGain.connect(master);
      engineOsc.start();
      return true;
    } catch {
      return false;
    }
  }

  function blip(freq, dur, type, vol, when = 0) {
    if (!ensure() || muted) return;
    try {
      const t = ctx.currentTime + when;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g);
      g.connect(master);
      o.start(t);
      o.stop(t + dur + 0.02);
    } catch { /* silent */ }
  }

  return {
    unlock() { ensure(); },
    setMuted(m) {
      muted = m;
      if (master) master.gain.value = m ? 0 : 0.5;
    },
    get muted() { return muted; },
    engine(on, speed) {
      if (!ensure() || muted) return;
      try {
        const target = on ? 0.05 + Math.min(0.06, speed / 7000) : 0;
        engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.1);
        engineOsc.frequency.setTargetAtTime(48 + speed * 0.12, ctx.currentTime, 0.1);
      } catch { /* silent */ }
    },
    scanPing() { blip(880, 0.25, 'sine', 0.18); blip(1320, 0.3, 'sine', 0.1, 0.08); },
    discovery() { blip(523, 0.2, 'triangle', 0.2); blip(659, 0.2, 'triangle', 0.2, 0.12); blip(784, 0.35, 'triangle', 0.22, 0.24); },
    thud() { blip(90, 0.18, 'square', 0.25); },
    clunk() { blip(220, 0.12, 'square', 0.15); blip(160, 0.15, 'square', 0.12, 0.07); },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => blip(f, 0.3, 'triangle', 0.2, i * 0.14)); },
    sad() { [392, 330, 262].forEach((f, i) => blip(f, 0.35, 'triangle', 0.18, i * 0.18)); },
  };
}
