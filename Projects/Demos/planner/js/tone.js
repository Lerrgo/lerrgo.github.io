const FREQUENCY = 880;
const LENGTH = 0.25;

export function createTone(win) {
  const Context = win?.AudioContext ?? win?.webkitAudioContext ?? null;
  let ctx = null;
  const ready = () => {
    if (!Context) return null;
    if (!ctx) {
      try {
        ctx = new Context();
      } catch {
        return null;
      }
    }
    return ctx;
  };
  return {
    unlock() {
      const c = ready();
      if (c && c.state === 'suspended') c.resume?.().catch?.(() => {});
    },
    play() {
      const c = ready();
      if (!c || c.state !== 'running') return;
      const t = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.value = FREQUENCY;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.25, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + LENGTH);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(t);
      osc.stop(t + LENGTH);
    }
  };
}
