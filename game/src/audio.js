// ASH & IVY — every sound is synthesised with WebAudio: no files, no
// network, nothing to load. Each play() call is guarded, so the game runs
// exactly the same headless (no AudioContext) as it does with sound on.
// The context is created on the first user gesture, never before.
export function createAudio() {
  let ctx = null;
  const audio = {
    ensure() {
      if (ctx) return true;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        ctx = new AC();
        return true;
      } catch {
        return false;
      }
    },
    tone(freq, dur, type = 'sine', vol = 0.15, slideTo = null) {
      if (!this.ensure()) return;
      try {
        const t0 = ctx.currentTime;
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t0);
        if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
        g.gain.setValueAtTime(vol, t0);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        o.connect(g).connect(ctx.destination);
        o.start(t0);
        o.stop(t0 + dur + 0.02);
      } catch { /* sound is never worth crashing for */ }
    },
    noise(dur, vol = 0.2, freq = 1200) {
      if (!this.ensure()) return;
      try {
        const t0 = ctx.currentTime;
        const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.setValueAtTime(vol, t0);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        src.connect(f).connect(g).connect(ctx.destination);
        src.start(t0);
      } catch { /* sound is never worth crashing for */ }
    },
    swing() { this.noise(0.12, 0.10, 2400); },
    hit() { this.noise(0.10, 0.28, 900); this.tone(160, 0.12, 'square', 0.12, 60); },
    heavy() { this.noise(0.18, 0.32, 500); this.tone(110, 0.2, 'square', 0.16, 45); },
    block() { this.tone(880, 0.08, 'triangle', 0.14, 660); this.noise(0.05, 0.10, 3200); },
    ko() { this.tone(70, 0.5, 'sine', 0.3, 35); this.noise(0.4, 0.3, 300); },
    jump() { this.tone(300, 0.12, 'sine', 0.08, 520); },
    click() { this.tone(660, 0.06, 'triangle', 0.10); },
    round() { this.tone(523, 0.12, 'triangle', 0.14); this.tone(784, 0.2, 'triangle', 0.14); },
  };
  return audio;
}
