/**
 * Versão 1.1 (pacote de gameplay, frente SEQUÊNCIA): os sons da sequência de múltiplos de 5.
 * Cada função recebe o `sound` (src/engine/audioSynth.js) e usa só tone/noise, que já respeitam
 * mudo, volume e o limite de vozes.
 */

/** A sequência subiu: um "plim" curto que sobe de tom a cada degrau (1x a 7x). */
export function playStreakUp(sound, n) {
  if (!sound?.ready?.()) return;
  const step = Math.min(Math.max(n, 1), 7) - 1;
  const base = 523.25 * 2 ** (step * 2 / 12);
  sound.tone({ type: 'square', freq: base, peak: 0.07, dur: 0.07 });
  sound.tone({ type: 'square', freq: base * 1.5, peak: 0.06, dur: 0.1, delay: 0.06 });
  // do 2x em diante, o fogo pega: um sopro grave de chama
  if (n >= 2) sound.noise({ freq: 380, filter: 'lowpass', q: 0.8, peak: 0.12 + Math.min(n, 7) * 0.015, dur: 0.22, attack: 0.02 });
}

/** A brasa apagando ("psssh"): o chiado de vapor caindo de agudo para grave. */
export function playEmberOut(sound) {
  if (!sound?.ready?.()) return;
  sound.noise({ freq: 5200, filter: 'highpass', q: 0.7, peak: 0.16, dur: 0.18, attack: 0.008 });
  sound.noise({ freq: 2600, filter: 'bandpass', q: 0.9, peak: 0.11, dur: 0.28, attack: 0.02, delay: 0.05 });
  sound.noise({ freq: 900, filter: 'bandpass', q: 1.1, peak: 0.06, dur: 0.24, attack: 0.03, delay: 0.14 });
  sound.tone({ type: 'triangle', freq: 300, freqEnd: 140, peak: 0.04, dur: 0.18, delay: 0.02 });
}

/** O choque elétrico do 5x e do 6x: um estalo agudo de faísca. */
export function playSparkZap(sound) {
  if (!sound?.ready?.()) return;
  sound.noise({ freq: 6400, filter: 'bandpass', q: 3, peak: 0.12, dur: 0.05 });
  sound.tone({ type: 'sawtooth', freq: 1760, freqEnd: 880, peak: 0.035, dur: 0.08, delay: 0.01 });
}

/** O acorde triunfal do 7x+: Dó maior em arpejo rápido com a oitava em cima e um sino. */
export function playTriumphChord(sound) {
  if (!sound?.ready?.()) return;
  const notes = [261.63, 329.63, 392.0, 523.25];
  notes.forEach((f, i) => {
    sound.tone({ type: 'square', freq: f, peak: 0.065, dur: 0.55 - i * 0.05, delay: i * 0.045 });
    sound.tone({ type: 'triangle', freq: f * 2, peak: 0.045, dur: 0.6, delay: i * 0.045 + 0.01 });
  });
  sound.tone({ type: 'sine', freq: 1046.5, peak: 0.08, dur: 0.9, delay: 0.2, partials: [[1, 1], [2.76, 0.35], [5.4, 0.15]] });
}
