/**
 * Versão 1.1 (pacote de gameplay, frente TILT): o resmungo de quem entrou em tilt. Um "hmf"
 * na voz do próprio rival (o perfil do audioSynth: a onda e o grave dele), caindo de tom, em
 * cima de um sopro grave de tensão e de um engolido seco no fim. ~0,4 s. Respeita mudo, volume
 * e o limite de vozes (tudo passa pelo sound.tone/noise).
 */
import { voiceProfile } from '../audioSynth.js';

export function playTilt(sound, character = 'default') {
  if (!sound?.ready?.()) return;
  const { baseFreq, type } = voiceProfile(character);
  // o sopro de tensão, grave e abafado
  sound.noise({ freq: 320, filter: 'lowpass', q: 0.8, peak: 0.16, dur: 0.22, attack: 0.03 });
  // o resmungo: duas sílabas descendo ("hm-mf"), na voz dele
  sound.tone({ type, freq: baseFreq * 1.12, freqEnd: baseFreq * 0.86, peak: 0.2, dur: 0.11, attack: 0.012 });
  sound.tone({ type, freq: baseFreq * 0.98, freqEnd: baseFreq * 0.7, peak: 0.18, dur: 0.15, attack: 0.012, delay: 0.13 });
  // o engolido seco (gulp): um bip curto subindo
  sound.tone({ type: 'sine', freq: 520, freqEnd: 860, peak: 0.1, dur: 0.05, attack: 0.004, delay: 0.33 });
}

/** O pânico: só um suspiro nervoso curto, mais baixo (toca quando o pânico liga). */
export function playPanic(sound, character = 'default') {
  if (!sound?.ready?.()) return;
  const { baseFreq, type } = voiceProfile(character);
  sound.tone({ type, freq: baseFreq * 1.25, freqEnd: baseFreq * 1.05, peak: 0.12, dur: 0.09, attack: 0.01 });
  sound.tone({ type, freq: baseFreq * 1.3, freqEnd: baseFreq * 1.0, peak: 0.1, dur: 0.09, attack: 0.01, delay: 0.12 });
  sound.noise({ freq: 900, filter: 'bandpass', q: 0.7, peak: 0.07, dur: 0.18, attack: 0.04, delay: 0.05 });
}
