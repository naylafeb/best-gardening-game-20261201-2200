// Tiny WebAudio blips, synthesised on the spot: no sound files, no network. The context is
// created on the first user gesture, so browsers never block it, and shot mode stays silent.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    } catch {
      return null;
    }
    return context;
  }

  function blip(freq, seconds, type, gain) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx || ctx.state === 'suspended') return;
    try {
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      amp.gain.setValueAtTime(gain, ctx.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + seconds);
    } catch {
      // Sound is garnish: a failure never stops the game.
    }
  }

  /** A short patter for a rainy dawn: several quick high sine drops in a row. */
  function rainPatter() {
    if (muted) return;
    const ctx = ensure();
    if (!ctx || ctx.state === 'suspended') return;
    for (let i = 0; i < 6; i += 1) {
      setTimeout(() => blip(1200 + i * 90, 0.05, 'sine', 0.04), i * 55);
    }
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    plant() {
      blip(320, 0.12, 'triangle', 0.12);
      setTimeout(() => blip(420, 0.1, 'triangle', 0.1), 70);
    },
    water() {
      blip(880, 0.08, 'sine', 0.07);
      setTimeout(() => blip(660, 0.1, 'sine', 0.07), 60);
    },
    harvest() {
      blip(523, 0.1, 'triangle', 0.12);
      setTimeout(() => blip(659, 0.1, 'triangle', 0.12), 80);
      setTimeout(() => blip(784, 0.14, 'triangle', 0.12), 160);
    },
    sell() {
      blip(988, 0.12, 'square', 0.05);
      setTimeout(() => blip(1319, 0.16, 'square', 0.05), 90);
    },
    denied() {
      blip(160, 0.12, 'square', 0.06);
    },
    day() {
      blip(392, 0.14, 'sine', 0.09);
      setTimeout(() => blip(523, 0.18, 'sine', 0.09), 110);
    },
    rain() {
      rainPatter();
    },
  };
}
