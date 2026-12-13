/**
 * Versão 1.1 (pacote de gameplay · cadeia): o som de cada elo da reação em cadeia dos talismãs.
 * Um "plim" de fichinha de metal que sobe na escala pentatônica a cada talismã (0, 2, 4, 7, 9, 12...
 * semitons), com o estalo curto do talismã batendo. Duas vozes por elo (o limite de vozes do motor
 * é curto e os elos se sobrepõem). Recebe o `sound` (engine/audioSynth.js): respeita mudo e volume.
 */
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

/** Frequência (Hz) do elo `step` (0 = o primeiro): os seus em Dó, os do rival uma quinta abaixo. */
export function chainFreq(step = 0, tone = 'player') {
  const k = Math.min(Math.max(0, Math.floor(step)), PENTA.length - 1);
  const root = tone === 'enemy' ? 349.23 : 523.25;
  return root * 2 ** (PENTA[k] / 12);
}

/** Toca o elo `step` da cadeia. */
export function playChainLink(sound, step = 0, tone = 'player') {
  if (!sound?.tone) return;
  const f = chainFreq(step, tone);
  // o estalo: onda quadrada curtinha caindo de leve (o talismã pula na mesa)
  sound.tone({ type: 'square', freq: f, freqEnd: f * 0.94, peak: 0.07, dur: 0.05, attack: 0.002 });
  // o plim: triângulo com uma parcial de sino, um tico depois
  sound.tone({ type: 'triangle', freq: f * 2, peak: 0.13 + Math.min(step, 6) * 0.008, dur: 0.2, attack: 0.002, delay: 0.025, partials: [[1, 1], [2.76, 0.28]] });
}
