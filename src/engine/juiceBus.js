/**
 * Versão 1.1 (pacote de gameplay): o canal de eventos da "dopamina" da partida. Quem detecta a
 * jogada emite; quem faz efeito (fogo, hitstop, suor do rival, trilha) escuta. Nada aqui mexe no
 * estado do jogo, nas regras, no save ou no online: é só para efeitos de tela e de som.
 *
 * Eventos (contrato; quem emite está entre colchetes):
 *  'play'   [sequência] uma pedra bateu na mesa, de qualquer cadeira:
 *           { actor: 'player'|'rival'|<id da cadeira online>, mine: boolean, tileId, isDouble,
 *             side, points: soma das pontas se deu múltiplo de 5 (senão 0), mult5: boolean,
 *             finish: null|'normal'|'bucha'|'cruzada'|'tranca' (batida que fechou a rodada),
 *             streak: fiveStreak do jogador DEPOIS desta jogada, mode: 'buxaria'|'classico' }
 *  'streak' [sequência] { n, prev }  a sequência de múltiplos de 5 do jogador mudou (0 = apagou)
 *  'pass'   [sequência] { actor, mine }
 *  'draw'   [sequência] { actor, mine, count }  comprou pedra(s) do dorme
 *  'hitstop'  [qualquer] { ms }  pede o congelamento curto da mesa (quem implementa: hitstop)
 *  'rival-panic' [sequência] { on: boolean }  o rival em pânico contínuo (sequência 6x+)
 *  'round'  [sequência] { phase: 'start'|'end' }
 */
const handlers = new Map();

export const juice = {
  on(type, fn) {
    if (!handlers.has(type)) handlers.set(type, new Set());
    handlers.get(type).add(fn);
    return () => handlers.get(type)?.delete(fn);
  },
  emit(type, payload = {}) {
    const set = handlers.get(type);
    if (!set) return;
    for (const fn of [...set]) {
      try {
        fn(payload);
      } catch (err) {
        console.error('[juice]', type, err);
      }
    }
  },
  /** só para testes */
  reset() {
    handlers.clear();
  },
};
