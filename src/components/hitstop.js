/**
 * Versão 1.1 (pacote de gameplay, frente impacto): o HITSTOP. Na jogada de alto impacto (batida de
 * bucha ou carretão, múltiplo de 5 de 10 para cima, sequência de 4x ou mais) a mesa congela de 55 a
 * 90 ms no quadro em que a pedra encosta no feltro; só depois saem o tremor, as faíscas e o tranco
 * da lâmpada que o jogo já tinha. O som da pancada sai na hora do contato (o congelamento é só da
 * imagem). Nunca atrasa a lógica, a vez nem a rede: quem chama só adia o próprio efeito visual
 * (afterHitstop). Com as animações reduzidas não congela nada.
 *
 * Quem decide:
 *  - o canal juice: 'hitstop' { ms } (qualquer frente pede) e 'play' (a frente sequência avisa a
 *    jogada; aqui se decide pelo payload, ver hitstopMsFor);
 *  - a própria mesa, no pouso da pedra (App, duelo e roda), com o que ela já sabe da jogada.
 * Os dois caminhos se juntam: um pedido logo depois de outro (até HITSTOP_MERGE_MS) só estica o
 * mesmo congelamento, nunca congela duas vezes.
 */
import { juice } from '../engine/juiceBus.js';
import { prefersReducedMotion } from './motion.js';
import { getGameSpeed } from '../engine/gameSpeed.js';

export const HITSTOP_MIN_MS = 55;
export const HITSTOP_MAX_MS = 90;
/** Dois pedidos dentro desta janela são o mesmo contato. */
export const HITSTOP_MERGE_MS = 220;
/** A batida de bucha/carretão espera o contato da pancada final (TableBoard) por até isto. */
const FINALE_WAIT_MS = 2500;
/** O que congela: a mesa (feltro, pedras, sala) e a camada dos números dourados e faíscas. */
// versão 1.1.1: só as pedras e os efeitos do pouso (a sala, a lâmpada e o feltro seguem; varrer tudo pesava)
const ROOTS = '.board-world, .juice-layer';

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const clampMs = (ms) => Math.round(Math.min(HITSTOP_MAX_MS, Math.max(HITSTOP_MIN_MS, ms)));

/**
 * Quanto congelar (ms) para uma jogada; 0 = não congela. Recebe o payload do 'play' (ou algo com
 * os mesmos campos): { mine, points, mult5, finish, streak }.
 *  - batida de carretão (cruzada): 90; de bucha: 80
 *  - sequência do jogador: 4x → 70, 5x → 80, 6x ou mais → 90 (o hitstop estendido da 6x)
 *  - múltiplo de 5: 10 → 60, 15 → 65, 20 → 70, 25 ou mais → 75
 * Vale o maior dos três.
 */
export function hitstopMsFor(play) {
  if (!play) return 0;
  let ms = 0;
  if (play.finish === 'cruzada') ms = 90;
  else if (play.finish === 'bucha') ms = 80;
  const streak = play.mine ? Number(play.streak) || 0 : 0;
  if (streak >= 6) ms = Math.max(ms, 90);
  else if (streak === 5) ms = Math.max(ms, 80);
  else if (streak === 4) ms = Math.max(ms, 70);
  const points = Number(play.points) || 0;
  const five = play.mult5 ?? (points > 0 && points % 5 === 0);
  // versão 1.1: a mesa tem 2 pontas (a soma vai até 12), então o alto impacto começa no 10
  if (five && points >= 10) ms = Math.max(ms, Math.min(75, 60 + (points - 10)));
  return ms > 0 ? clampMs(ms) : 0;
}

/** É batida que termina na pancada final da mesa (a pedra sobe e desce com tudo)? */
const isSlamFinish = (play) => play?.finish === 'bucha' || play?.finish === 'cruzada';

// o congelamento em curso
let startedAt = -Infinity;
let holdUntil = 0;
let paused = [];
let releaseTimer = 0;
let finaleArmed = null;
const waiting = new Set();

function pauseTable() {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.add('is-table-hitstop');
  if (typeof document.getAnimations !== 'function') return;
  const roots = [...document.querySelectorAll(ROOTS)];
  if (!roots.length) return;
  // versão 1.1.1: só as animações da própria mesa (varrer as do documento inteiro, com a sala,
  // as partículas e o HUD, pesava a cada batida)
  const anims = roots.flatMap((root) => (typeof root.getAnimations === 'function' ? root.getAnimations({ subtree: true }) : []));
  for (const anim of anims) {
    if (anim.playState !== 'running') continue;
    try {
      anim.pause();
      paused.push(anim);
    } catch {
      // a animação acabou de sair
    }
  }
}

function release() {
  releaseTimer = 0;
  if (typeof document !== 'undefined') document.documentElement.classList.remove('is-table-hitstop');
  const list = paused;
  paused = [];
  for (const anim of list) {
    try {
      if (anim.playState === 'paused') anim.play();
    } catch {
      // o elemento saiu da página no meio
    }
  }
}

function schedule() {
  clearTimeout(releaseTimer);
  releaseTimer = setTimeout(release, Math.max(0, holdUntil - now()));
}

/**
 * Congela a mesa por `ms` a partir de agora (ou estica o congelamento do mesmo contato).
 * Devolve quanto falta para soltar (ms); 0 se não congelou.
 */
export function freezeTable(ms) {
  const want = Number(ms) || 0;
  if (want <= 0 || prefersReducedMotion() || typeof document === 'undefined') return 0;
  const t = now();
  // versão 1.1.1: na partida acelerada o congelamento encurta junto (90 ms em 2x parecia travada)
  const hold = Math.max(35, Math.round(clampMs(want) / getGameSpeed()));
  if (t - startedAt <= HITSTOP_MERGE_MS) {
    // o mesmo contato: estica a partir de quando começou (nunca congela duas vezes)
    holdUntil = Math.max(holdUntil, startedAt + hold);
    if (holdUntil > t) schedule();
    return Math.max(0, holdUntil - t);
  }
  startedAt = t;
  holdUntil = t + hold;
  pauseTable();
  schedule();
  return hold;
}

/** Quanto falta (ms) para a mesa voltar a andar. */
export const hitstopLeft = () => Math.max(0, holdUntil - now());

/**
 * Roda `fn` (tremor, faíscas, lâmpada) quando a mesa soltar. Espera uma microtarefa antes de
 * olhar: um 'play' avisado logo depois, no mesmo tique, ainda segura o efeito.
 */
export function afterHitstop(fn) {
  const run = () => {
    const left = hitstopLeft();
    if (left <= 0) {
      fn();
      return;
    }
    const id = setTimeout(() => {
      waiting.delete(id);
      fn();
    }, left);
    waiting.add(id);
  };
  if (typeof queueMicrotask === 'function') queueMicrotask(run);
  else Promise.resolve().then(run);
}

/**
 * A pancada final da batida (TableBoard): o congelamento que o 'play' da bucha/carretão deixou
 * armado, ou o padrão da bucha. Só vale uma vez.
 */
export function takeFinaleHitstop(fallback = 80) {
  const armed = finaleArmed && now() - finaleArmed.at <= FINALE_WAIT_MS ? finaleArmed.ms : 0;
  finaleArmed = null;
  return Math.max(armed, fallback);
}

/** O 'play' do canal: decide sozinho. A batida de bucha/carretão espera a pancada final. */
export function onPlay(play) {
  const ms = hitstopMsFor(play);
  if (!ms) return 0;
  if (isSlamFinish(play)) {
    finaleArmed = { ms, at: now() };
    return 0;
  }
  return freezeTable(ms);
}

let installs = 0;
let offs = [];
/** Liga a escuta do canal (main.jsx). Devolve o desligar. */
export function installHitstop() {
  installs += 1;
  if (installs === 1) {
    offs = [juice.on('hitstop', (p) => freezeTable(p?.ms)), juice.on('play', onPlay)];
  }
  return () => {
    installs = Math.max(0, installs - 1);
    if (installs) return;
    offs.forEach((off) => off());
    offs = [];
    resetHitstop();
  };
}

/** Solta tudo agora (desmontar / testes). */
export function resetHitstop() {
  clearTimeout(releaseTimer);
  waiting.forEach((id) => clearTimeout(id));
  waiting.clear();
  release();
  startedAt = -Infinity;
  holdUntil = 0;
  finaleArmed = null;
}

/**
 * O múltiplo de 5 que veio com a jogada `placed` num lote de eventos (o primeiro do mesmo jogador
 * antes da próxima pedra), ou null. Solo e duelo: 'tilePlaced' / 'bonus5'; roda: 'play' / 'five'.
 */
export function fiveAfter(events, placed, { play = 'tilePlaced', five = 'bonus5' } = {}) {
  const i = events.indexOf(placed);
  if (i < 0) return null;
  for (let k = i + 1; k < events.length; k += 1) {
    const e = events[k];
    if (e.type === play) break;
    if (e.type === five && (e.by == null || e.by === placed.by)) return e;
  }
  return null;
}
