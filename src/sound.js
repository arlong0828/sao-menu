// Small synthesised UI chimes, so there are no audio files to license.
let ctx;
export const sound = { enabled: true };

const NOTES = {
  open: [[1319, 0], [1760, 0.07], [2637, 0.14]],
  close: [[2093, 0], [1397, 0.08]],
  hover: [[2400, 0, 0.02]],
  click: [[1760, 0], [2349, 0.05]],
};

/** Browsers may keep audio off until the page gets a real click or key press. */
export function unlock() {
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') ctx.resume();
}

export function play(name) {
  if (!sound.enabled) return;
  unlock();
  // Notes queued while suspended would all sound at once later, so drop them.
  if (ctx.state !== 'running') return;
  for (const [freq, delay, volume = 0.08] of NOTES[name]) {
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.4);
  }
}
