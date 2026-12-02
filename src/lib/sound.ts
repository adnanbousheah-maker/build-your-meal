/**
 * Tiny synthesized UI sounds (no audio files to download). Silent until the
 * first user gesture, as browsers require; every call is best-effort.
 */
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx ??= new AC();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = "sine", gain = 0.12, to?: number) {
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + start;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

/** A layer lands on the stack. */
export const playPop = () => tone(420, 0, 0.12, "sine", 0.1, 180);
/** A layer is thrown away. */
export const playWhoosh = () => tone(900, 0, 0.22, "triangle", 0.05, 140);
/** Added to the cart / order placed. */
export const playCoin = () => {
  tone(988, 0, 0.09, "square", 0.05);
  tone(1319, 0.08, 0.22, "square", 0.05);
};
/** New order on the kitchen screen. */
export const playDing = () => {
  tone(880, 0, 0.5, "sine", 0.18);
  tone(1175, 0.18, 0.7, "sine", 0.16);
};
/** Something went wrong (limit reached, wrong layer). */
export const playNope = () => tone(220, 0, 0.18, "sawtooth", 0.05, 150);
/** Slot machine tick. */
export const playTick = () => tone(1600, 0, 0.03, "square", 0.03);

/** Call from a user gesture so later sounds (e.g. kitchen) are allowed. */
export function unlockAudio() {
  audio();
}
