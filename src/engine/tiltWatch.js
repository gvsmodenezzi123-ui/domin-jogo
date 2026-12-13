/**
 * Versão 1.1 (pacote de gameplay, frente TILT): quando o rival "entra em tilt". Escuta o canal
 * dos efeitos (juiceBus.js) e decide quem sua e treme; não mexe em nada do jogo (só efeito).
 *
 * Gatilhos:
 *   - você faz 10+ pontos numa jogada ('play' com mine e points >= TILT_POINTS);
 *   - a sua sequência de múltiplos de 5 sobe e chega a 4+ ('streak' com n >= 4 e n > prev);
 *   - um rival compra 3+ pedras seguidas do dorme sem jogar ('draw' de quem não é você, somando
 *     `count` até ele jogar; a rodada nova zera). Passar a vez não zera: comprou e não jogou.
 * E o pânico contínuo ('rival-panic' { on }), que só repassa.
 *
 * Quem sofre (`who`): 'opponent' (a jogada foi sua: no solo e no duelo é o rival; na roda, o
 * próximo a jogar) ou o `actor` de quem comprou.
 */
import { juice } from './juiceBus.js';

// versão 1.1: a soma das 2 pontas vai até 12: o tilt vem no múltiplo de 10
export const TILT_POINTS = 10;
export const TILT_STREAK = 4;
export const TILT_DRAWS = 3;

/** Estado inicial do contador de compras seguidas (por quem comprou). */
export const tiltStart = () => ({ draws: {} });

/**
 * O passo puro: o estado e o evento entram; sai o estado novo e, se for o caso, o tilt
 * (`{ who, why }`) e o pânico (`panic`: true/false/undefined).
 */
export function tiltStep(state, type, p = {}) {
  const s = state ?? tiltStart();
  if (type === 'play') {
    const draws = p.mine ? s.draws : { ...s.draws, [p.actor ?? 'rival']: 0 };
    const next = draws === s.draws ? s : { ...s, draws };
    if (p.mine && (p.points ?? 0) >= TILT_POINTS) return { state: next, fire: { who: 'opponent', why: 'points' } };
    return { state: next, fire: null };
  }
  if (type === 'streak') {
    const n = p.n ?? 0;
    if (n >= TILT_STREAK && n > (p.prev ?? 0)) return { state: s, fire: { who: 'opponent', why: 'streak' } };
    return { state: s, fire: null };
  }
  if (type === 'draw') {
    if (p.mine) return { state: s, fire: null };
    const who = p.actor ?? 'rival';
    const before = s.draws[who] ?? 0;
    const after = before + Math.max(1, p.count ?? 1);
    const next = { ...s, draws: { ...s.draws, [who]: after } };
    // a cada 3 compras seguidas (3, 6, 9...) ele sua de novo
    const fire = Math.floor(after / TILT_DRAWS) > Math.floor(before / TILT_DRAWS) ? { who, why: 'draws' } : null;
    return { state: next, fire };
  }
  if (type === 'round') return { state: tiltStart(), fire: null };
  if (type === 'rival-panic') return { state: s, fire: null, panic: Boolean(p.on) };
  return { state: s, fire: null };
}

// ------------------------------------------------------------------ a ponte com o canal
const subs = new Set();
let state = tiltStart();
let panic = false;
let offs = null;

function feed(type, payload) {
  const r = tiltStep(state, type, payload);
  state = r.state;
  if (r.panic !== undefined) panic = r.panic;
  // o fim da rodada também desliga o pânico (a sequência acabou junto)
  if (type === 'round') panic = false;
  if (r.fire || r.panic !== undefined || type === 'round') subs.forEach((fn) => fn({ fire: r.fire, panic }));
}

function attach() {
  if (offs) return;
  offs = ['play', 'streak', 'draw', 'round', 'rival-panic'].map((type) => juice.on(type, (p) => feed(type, p)));
}
function detach() {
  // (um busto que troca de assinatura sai e volta na mesma hora: não zera o contador por isso)
  if (!offs || subs.size) return;
  offs.forEach((off) => off());
  offs = null;
  state = tiltStart();
  panic = false;
}

/**
 * Assina o tilt: `fn({ fire, panic })` a cada gatilho (fire: `{ who, why }` ou null) e a cada
 * mudança do pânico. Só escuta o canal enquanto tem alguém assinando. Devolve o cancelamento.
 */
export function onTilt(fn) {
  subs.add(fn);
  attach();
  return () => {
    subs.delete(fn);
    if (!subs.size) setTimeout(detach, 0);
  };
}

/** O pânico agora (para quem monta no meio dele). */
export const tiltPanic = () => panic;
