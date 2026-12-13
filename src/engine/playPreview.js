/**
 * Versão 1.1: o preview tático da jogada (a soma das pontas antes de soltar a pedra).
 *
 * Com uma pedra selecionada na mão, cada ponta válida da mesa mostra a soma que as pontas
 * abertas teriam DEPOIS daquele encaixe; quando ela fecha múltiplo de 5, a vaga brilha e
 * ganha o selo "+N". A conta é a do próprio motor (gameReducer: playTile): a jogada é
 * simulada com `placeTile` (o mesmo encaixe, as mesmas regras de talismã/mesa: curinga,
 * ±1, Bucha de Aço, Dado de Osso, Mesa Desnivelada, Mesa Bêbada) e somada com `endsSum`;
 * a Mesa Úmida entra como o +1 da 1ª pedra sua na rodada, igual ao reducer.
 *
 * Tudo puro: não lê a mão do rival nem o dorme (nada de informação escondida) e não toca
 * o RNG da partida. Só serve para desenhar; quem paga o múltiplo de 5 continua sendo o reducer.
 */
import { SIDES, endsSum, getPlacement, placeTile } from './dominoLogic.js';
import { WET_BONUS_POINTS, tableModIs } from '../data/tableModifiers.js';

/** Nada pontua (o mesmo objeto sempre: a mesa memorizada não redesenha à toa). */
export const NO_PREVIEW = Object.freeze({});

const scores = (sum) => sum > 0 && sum % 5 === 0;

/**
 * Pontos livres que a próxima pedra de `seat` soma na conta do múltiplo de 5:
 * a Mesa Úmida dá +1 na 1ª pedra SUA ('player') da rodada (gameReducer: playTile).
 */
export function wetBonusFor(state, seat = 'player') {
  if (seat !== 'player' || !state) return 0;
  return tableModIs(state, 'mesaUmida') && !state.fx?.wetUsed ? WET_BONUS_POINTS : 0;
}

/**
 * Como fica a mesa se `tile` entrar na ponta `side`: { sum, five } ou null se não encaixa.
 * `sum` é a soma que o motor anuncia (com o +1 da Mesa Úmida só quando é ele que fecha o
 * múltiplo, como no reducer); `five` diz se a jogada paga o múltiplo de 5.
 */
export function previewPlay(tile, board, side, rules, wetBonus = 0) {
  if (!tile || !board) return null;
  if (!board.root ? side !== SIDES.ROOT : !getPlacement(tile, board, side, rules)) return null;
  const after = placeTile(board, tile, side, rules);
  const plain = endsSum(after);
  if (scores(plain)) return { sum: plain, five: true };
  const wet = plain + wetBonus;
  if (wetBonus && scores(wet)) return { sum: wet, five: true };
  return { sum: plain, five: false };
}

/**
 * As pontas de `sides` em que a jogada fecha múltiplo de 5: { [side]: soma }.
 * Sem nenhuma, devolve NO_PREVIEW (identidade estável).
 */
export function previewFives(tile, board, sides, rules, wetBonus = 0) {
  if (!tile || !board || !sides?.length) return NO_PREVIEW;
  let out = null;
  for (const side of sides) {
    const p = previewPlay(tile, board, side, rules, wetBonus);
    if (p?.five) out = { ...out, [side]: p.sum };
  }
  return out ? Object.freeze(out) : NO_PREVIEW;
}
