/**
 * Versão 1.1 (pacote de gameplay, frente SEQUÊNCIA): o detector que transforma as mudanças da
 * partida nos eventos do canal de efeitos (src/engine/juiceBus.js). É ele que emite 'play',
 * 'pass', 'draw', 'round', 'streak' e 'rival-panic' (contrato no topo do juiceBus).
 *
 * Lê só o que o motor já anotou: os eventos numerados (`seq`) do estado. Nada aqui muda o
 * estado do jogo; o detector só guarda até onde já leu e a sequência de múltiplos de 5.
 *
 * Duas fontes:
 *  - `feedGame(state)`: o gameReducer (solo, campanha e o duelo 1x1, já visto da sua cadeira,
 *    em que você é sempre 'player'). Os pontos vêm do evento 'bonus5' do motor (a soma que ele
 *    realmente usou, com a Mesa Úmida e companhia), nunca de uma conta à parte.
 *  - `feedTable(view, { me })`: o motor da roda (src/table/tableEngine.js), que troca a lista
 *    de eventos a cada ação. A roda clássica não paga o múltiplo de 5: a soma vem da mesa.
 *
 * Nunca emite a mesma jogada duas vezes: cada fonte (`scope`) começa do ponto em que estava
 * quando o detector a viu pela primeira vez (a mesa que já estava aberta não toca de novo),
 * relê só o que tem `seq` maior que o último lido e, se o `seq` voltar (save carregado, mesa
 * nova), só se realinha, sem emitir nada.
 */
import { endsSum } from './dominoLogic.js';
import { STREAK_PANIC, isFiveSum, nextFiveStreak } from './fiveStreak.js';
import { juice } from './juiceBus.js';

/** Como o motor chama a batida que fechou a rodada (o que chega em `finish`). */
const FINISH_KINDS = new Set(['normal', 'bucha', 'duasPontas', 'cruzada', 'tranca']);

const maxSeq = (events) => {
  let top = 0;
  for (const ev of events ?? []) if (ev.seq > top) top = ev.seq;
  return top;
};

export function createJuiceDetector({ emit = (type, payload) => juice.emit(type, payload) } = {}) {
  let scope;
  let lastSeq = null;
  let streak = 0;
  let panic = false;

  function setStreak(n, reason) {
    if (n === streak) return;
    const prev = streak;
    streak = n;
    emit('streak', { n, prev, reason });
    const on = n >= STREAK_PANIC;
    if (on !== panic) {
      panic = on;
      emit('rival-panic', { on });
    }
  }

  /** Começa (ou recomeça) uma fonte: lê daqui para a frente, sem tocar o que já passou. */
  function rebase(nextScope, seq) {
    if (scope !== nextScope) setStreak(0, 'reset');
    scope = nextScope;
    lastSeq = seq;
  }

  function onRoundStart() {
    emit('round', { phase: 'start' });
    setStreak(0, 'round');
  }

  function onPlay({ actor, mine, tileId, isDouble, side, points, mult5, finish, mode, enhancement = null, seq }) {
    const n = nextFiveStreak(streak, { type: 'play', mine, mult5 });
    emit('play', { actor, mine, tileId, isDouble: Boolean(isDouble), side: side ?? null, points: mult5 ? points : 0, mult5, finish: finish ?? null, streak: mine ? n : streak, mode, enhancement, seq });
    if (mine) setStreak(n, mult5 ? 'five' : 'miss');
  }

  function onPass(actor, mine) {
    emit('pass', { actor, mine });
    if (mine) setStreak(0, 'pass');
  }

  /** Solo, campanha e duelo: os eventos do gameReducer (você é a cadeira 'player'). */
  function feedGame(state, { scope: nextScope = 'game', mode = 'buxaria' } = {}) {
    if (!state || !Array.isArray(state.events)) return;
    const top = Number.isFinite(state.seq) ? state.seq : maxSeq(state.events);
    if (nextScope !== scope || lastSeq === null || top < lastSeq) {
      rebase(nextScope, top);
      return;
    }
    if (top === lastSeq) return;
    const from = lastSeq;
    lastSeq = top;
    const fresh = state.events.filter((ev) => ev.seq > from);
    const actorOf = (seat) => (seat === 'player' ? 'player' : 'rival');
    for (let i = 0; i < fresh.length; i += 1) {
      const ev = fresh[i];
      switch (ev.type) {
        case 'roundStart':
          onRoundStart();
          break;
        case 'tilePlaced': {
          // o que o motor anotou junto desta pedra: o múltiplo de 5 dela e a batida que fechou a rodada
          let bonus = null;
          let finish = null;
          for (let j = i + 1; j < fresh.length; j += 1) {
            const later = fresh[j];
            if (later.type === 'tilePlaced' || later.type === 'pass' || later.type === 'drawTile' || later.type === 'roundStart') break;
            if (later.type === 'bonus5' && later.by === ev.by && !bonus) bonus = later;
            if (later.type === 'roundEnd' && !finish) {
              const kind = later.result?.kind;
              finish = FINISH_KINDS.has(kind) && (kind === 'tranca' || later.result?.lastTileId === ev.tileId) ? kind : null;
            }
          }
          onPlay({
            actor: actorOf(ev.by),
            mine: ev.by === 'player',
            tileId: ev.tileId,
            isDouble: ev.double,
            side: ev.side,
            points: bonus ? bonus.sum : 0,
            mult5: Boolean(bonus),
            finish,
            mode,
            enhancement: ev.enhancement ?? null,
            seq: ev.seq,
          });
          break;
        }
        case 'pass':
          onPass(actorOf(ev.by), ev.by === 'player');
          break;
        case 'drawTile': {
          // compras seguidas da mesma cadeira na mesma leva viram um evento só
          let count = 1;
          let last = ev;
          while (fresh[i + 1]?.type === 'drawTile' && fresh[i + 1].by === ev.by) {
            i += 1;
            count += 1;
            last = fresh[i];
          }
          emit('draw', { actor: actorOf(ev.by), mine: ev.by === 'player', count, turnTotal: Number.isFinite(last.n) ? last.n : null });
          break;
        }
        case 'roundEnd':
          emit('round', { phase: 'end' });
          break;
        default:
          break;
      }
    }
  }

  /** A roda (2 a 5): a lista de eventos é só a da última ação (`view.seq` conta as ações). */
  function feedTable(view, { me, scope: nextScope = 'table', mode = null } = {}) {
    if (!view || !Array.isArray(view.events) || !Number.isFinite(view.seq)) return;
    if (nextScope !== scope || lastSeq === null || view.seq < lastSeq) {
      rebase(nextScope, view.seq);
      return;
    }
    if (view.seq === lastSeq) return;
    lastSeq = view.seq;
    const tableMode = mode ?? (view.rules?.classic === false ? 'buxaria' : 'classico');
    const events = view.events;
    for (const ev of events) {
      switch (ev.type) {
        case 'roundStart':
          onRoundStart();
          break;
        case 'play': {
          const sum = view.board ? endsSum(view.board) : 0;
          const over = events.find((e) => e.type === 'roundOver');
          const r = over?.result;
          const finish = r ? (r.kind === 'batida' ? (FINISH_KINDS.has(r.batida) ? r.batida : 'normal') : 'tranca') : null;
          const tile = view.board ? findBoardTile(view.board, ev.tileId) : null;
          onPlay({
            actor: ev.by,
            mine: ev.by === me,
            tileId: ev.tileId,
            isDouble: tile ? tile.a === tile.b : false,
            side: ev.side,
            points: isFiveSum(sum) ? sum : 0,
            mult5: isFiveSum(sum),
            finish,
            mode: tableMode,
            seq: view.seq,
          });
          break;
        }
        case 'pass':
          onPass(ev.by, ev.by === me);
          break;
        case 'draw':
          emit('draw', { actor: ev.by, mine: ev.by === me, count: 1, turnTotal: Number.isFinite(ev.n) ? ev.n : null });
          break;
        case 'roundOver':
          emit('round', { phase: 'end' });
          break;
        default:
          break;
      }
    }
  }

  /** A tela saiu: a sequência apaga (sem som) e o rival sai do pânico. */
  function dispose() {
    setStreak(0, 'reset');
  }

  return {
    feedGame,
    feedTable,
    dispose,
    // versão 1.1: o LABORATÓRIO do painel DEV começa a sequência em N (a próxima de verdade sobe)
    setStreak: (n) => setStreak(n, 'dev'),
    get streak() {
      return streak;
    },
  };
}

function findBoardTile(board, tileId) {
  if (board.root?.id === tileId) return board.root;
  return board.left.find((t) => t.id === tileId) ?? board.right.find((t) => t.id === tileId) ?? null;
}
