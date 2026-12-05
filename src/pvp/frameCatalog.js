import { CHALLENGE_FRAMES, CREATOR_FRAMES, FRAMES, LEGEND_FRAMES, SHOP_FRAMES } from '../engine/playerProgression.js';
import { challengeOf } from '../data/meta.js';

/**
 * Versão 4.0: todas as molduras numa lista só (perfil e coleção). O que separa uma da outra é a
 * legenda de onde ela veio: o nível, a loja ou o desafio.
 */
export const ALL_FRAME_LIST = Object.freeze([
  ...FRAMES.map((f) => Object.freeze({ ...f, source: 'nivel' })),
  ...SHOP_FRAMES.map((f) => Object.freeze({ ...f, source: 'loja' })),
  ...CHALLENGE_FRAMES.map((f) => Object.freeze({ ...f, source: 'desafio' })),
  // versão 4.1: a do criador só aparece para quem tem (perfil e coleção)
  ...CREATOR_FRAMES.map((f) => Object.freeze({ ...f, source: 'criador', hidden: true })),
  // versão 4.1: as lendárias (saem dos baús da loja)
  ...LEGEND_FRAMES.map((f) => Object.freeze({ ...f, source: 'bau' })),
]);
/** Versão 4.1: o baú de cada lendária (as que ainda não estão em nenhum: null, "em breve"). */
export const LEGEND_CHEST = Object.freeze({
  311: 'BAÚ DA FÊNIX',
  fenix: 'BAÚ DA FÊNIX',
  312: 'BAÚ DA VIA LÁCTEA',
  galaxia: 'BAÚ DA VIA LÁCTEA',
  313: 'BAÚ DA TEMPESTADE',
  raio: 'BAÚ DA TEMPESTADE',
  314: 'BAÚ DO BAILE',
  carnaval: 'BAÚ DO BAILE',
  315: 'BAÚ DO ABISMO',
  abismo: 'BAÚ DO ABISMO',
});

/** A legenda curta (perfil): NÍVEL 5 · LOJA · DESAFIO. */
export const frameCaption = (f) => (f.source === 'nivel' ? `NV ${f.level}` : f.source === 'loja' ? 'LOJA' : f.source === 'criador' ? 'CRIADOR' : f.source === 'bau' ? 'BAÚ' : 'DESAFIO');

/** A frase inteira (coleção): de onde veio, ou como conseguir. */
export function frameHow(f, owned) {
  if (f.source === 'nivel') return owned ? `Liberada ao chegar no nível ${f.level}.` : `Chegue ao nível ${f.level}.`;
  if (f.source === 'loja') return owned ? `Comprada na loja do online por ${f.price} moedas.` : 'À venda na loja do online.';
  if (f.source === 'criador') return 'Exclusiva do criador do Buxaria.';
  if (f.source === 'bau') return owned ? `Saiu no ${LEGEND_CHEST[f.level] ?? 'baú'}.` : LEGEND_CHEST[f.level] ? `Sai no ${LEGEND_CHEST[f.level]}, na loja.` : 'Lendária: vem num próximo baú da loja.';
  const name = challengeOf(f.challenge)?.name ?? 'um desafio';
  return owned ? `Prêmio do desafio ${name}.` : `Vença o desafio ${name}.`;
}

/** Se a conta já tem a moldura. */
export function ownsFrame(profile, f) {
  if (f.source === 'nivel') return (profile.unlockedFrames ?? []).includes(f.level);
  if (f.source === 'loja') return (profile.ownedItems ?? []).includes(`moldura:${f.level}`);
  if (f.source === 'criador') return (profile.specialFrames ?? []).includes(f.level);
  if (f.source === 'bau') return (profile.ownedItems ?? []).includes(`moldura:${f.level}`);
  return (profile.challengeFrames ?? []).includes(f.level);
}
