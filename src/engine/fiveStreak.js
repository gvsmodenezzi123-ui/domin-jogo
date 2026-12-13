/**
 * Versão 1.1 (pacote de gameplay, frente SEQUÊNCIA): a sequência de múltiplos de 5 do jogador
 * (`fiveStreak`). Lógica pura, só para efeitos de tela e som: nada aqui mexe em pontos, moedas,
 * dano, vez, sementes ou save.
 *
 * Regra:
 *  - começa em 0 (contador invisível);
 *  - cada jogada SUA que fecha múltiplo de 5 soma 1;
 *  - a sua jogada seguinte sem múltiplo de 5, ou o seu passe, zera;
 *  - rodada nova zera;
 *  - jogadas, compras e passes dos outros não mexem na sua sequência.
 */

/** A partir daqui o rival entra em pânico contínuo (e o hitstop estendido dispara). */
export const STREAK_PANIC = 6;
/** O degrau mais alto da escada visual (7x ou mais: chama dourada prismática). */
export const STREAK_MAX_TIER = 7;

/**
 * A sequência depois de um acontecimento. `ev`:
 *   { type: 'play', mine, mult5 } · { type: 'pass', mine } · { type: 'round' } (rodada nova)
 * Qualquer outra coisa (compra, jogada dos outros) devolve `n` sem mudar.
 */
export function nextFiveStreak(n, ev) {
  const cur = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  if (!ev) return cur;
  switch (ev.type) {
    case 'round':
      return 0;
    case 'pass':
      return ev.mine ? 0 : cur;
    case 'play':
      if (!ev.mine) return cur;
      return ev.mult5 ? cur + 1 : 0;
    default:
      return cur;
  }
}

/** O degrau visual da sequência (0 = escondido, 1..7; 7 vale para 7x ou mais). */
export function streakTier(n) {
  const cur = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  return Math.min(cur, STREAK_MAX_TIER);
}

/** O rival fica em pânico com a sequência nesse tamanho? */
export const isPanicStreak = (n) => streakTier(n) >= STREAK_PANIC;

/** Soma das pontas vale múltiplo de 5 (zero não conta), igual à regra do motor. */
export const isFiveSum = (sum) => Number.isFinite(sum) && sum > 0 && sum % 5 === 0;
