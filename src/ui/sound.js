/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// The soft chime for milestones. Made with the Web Audio API: no audio files.

/** @type {AudioContext | null} */
let context = null;

/**
 * Three soft rising notes. Silent when the browser has no audio support.
 * @returns {void}
 */
export function playChime() {
  const AudioCtor = window.AudioContext ?? /** @type {typeof AudioContext | undefined} */ (/** @type {any} */ (window).webkitAudioContext);
  if (!AudioCtor) return;
  try {
    context ??= new AudioCtor();
    const ctx = context;
    if (ctx.state === "suspended") void ctx.resume();
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((frequency, i) => {
      const start = now + i * 0.12;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.09, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.1);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 1.2);
    });
  } catch {
    // Audio is blocked or unavailable: the milestone still shows on screen.
  }
}
