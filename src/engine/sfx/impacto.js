/**
 * Versão 1.1 (pacote de gameplay, frente impacto): os sons do odômetro e da compra milagrosa.
 * Tudo passa pelo `sound` (audioSynth): respeita o mudo, o volume e o limite de vozes.
 */

/**
 * Versão 1.1: o tique do odômetro, um estalinho seco de catraca (um por número que passa).
 * `step` sobe o tom de leve a cada tique da mesma rolagem; `soft` é o placar do rival.
 */
export function playOdometerTick(sound, step = 0, { soft = false } = {}) {
  if (!sound?.ready?.() || sound.isMuted) return;
  const k = Math.min(Math.max(0, step), 14);
  const freq = 1480 * 2 ** (k / 24);
  const peak = soft ? 0.035 : 0.06;
  sound.tone({ type: 'square', freq, freqEnd: freq * 0.82, peak, dur: 0.012, attack: 0.001 });
  sound.noise({ freq: 5200, q: 3, peak: peak * 0.7, dur: 0.008 });
}

/**
 * Versão 1.1: o "achado" do NO TALO!: arpejo subindo em quadrada (dó, mi, sol, dó) e um brilho
 * agudo no fim; com `five` (a pedra fecha múltiplo de 5) ganha mais uma nota e o sininho.
 */
export function playNoTalo(sound, { five = false } = {}) {
  if (!sound?.ready?.() || sound.isMuted) return;
  const notes = five ? [523.25, 659.25, 783.99, 1046.5, 1318.51] : [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, i) => {
    sound.tone({ type: 'square', freq, peak: 0.07, dur: 0.07, attack: 0.002, delay: i * 0.045 });
  });
  const end = notes.length * 0.045;
  sound.tone({ type: 'triangle', freq: notes[notes.length - 1] * 2, peak: 0.12, dur: 0.22, attack: 0.003, delay: end });
  if (five) sound.tone({ freq: 2637, peak: 0.06, dur: 0.3, attack: 0.004, delay: end + 0.05 });
}
