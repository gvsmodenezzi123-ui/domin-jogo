/**
 * Versão 4.0: quem desenha os personagens do criador no jogo. Os ajudantes (renderWorker.js, até
 * quatro) fazem os raios e o acabamento; aqui ficam a fila (o criador na frente, os quadros de
 * fundo atrás, sem tomar todos os ajudantes) e o registro de cada personagem: o código vira uma
 * ficha com chave no elenco (art/castHD.js) e os quadros dele vão chegando aos pedaços (o busto, o
 * corpo sentado, os emotes), sempre no formato do elenco. Quem desenha personagem repinta sozinho
 * a cada chegada. O que fica pronto é guardado no aparelho (charCache.js).
 */
import RenderWorker from './renderWorker.js?worker';
import { castFront, castSeated, hasCastData, putCastData, registerCastSpec } from '../components/art/castHD.js';
import { PORTRAIT_EMBER, PORTRAITS } from '../components/art/portraitSpecs.js';
import { charKeyOf, decodeChar, shapeKeyOf, specOf } from './charModel.js';
import { loadCharFrames, saveCharFrames } from './charCache.js';
import { liteGraphics } from '../components/motion.js';

import { CHAR_ENGINE, FACE_F, FACE_S, FH, FW, GESTURE_BASE, GESTURE_N, GEST_S, SH, SW } from './charConst.js';

export { CHAR_ENGINE, FACE_F, FACE_S, FH, FW, GESTURE_BASE, GESTURE_N, GEST_S, SH, SW };
const MOODS = ['blink', 'talk', 'thinking', 'smug', 'hurt'];

const dims = (view) => (view === 'front' ? [FW, FH] : [SW, SH]);

// ------------------------------------------------------------------ os ajudantes e a fila
const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
let SLOTS = Math.max(1, Math.min(4, cores - 1));
/** Os pedidos de fundo (prioridade abaixo de 4) nunca ocupam todos os ajudantes. */
let BG_MAX = Math.max(1, SLOTS - 1);
/**
 * Versão 1.1.1: gráficos leves (Android): três ajudantes no máximo (dois para os quadros de fundo).
 * Com quatro desenhando raios ao mesmo tempo, o Android ficava sem processador para a tela (a mesa
 * engasgava enquanto os personagens chegavam).
 */
function sizePool() {
  if (!liteGraphics()) return;
  SLOTS = Math.max(1, Math.min(3, cores - 1));
  BG_MAX = Math.max(1, SLOTS - 1);
}
let bgPaused = false;
/**
 * Com o criador aberto, os quadros de fundo esperam (o espelho e as amostras vão antes): os que já
 * estavam desenhando saem do ajudante (que é trocado por um novo) e voltam para a fila.
 */
export function pauseBackground(on) {
  bgPaused = Boolean(on);
  if (bgPaused) {
    startWorkers();
    startFast();
    preemptBackground();
  }
  pump();
}
function preemptBackground() {
  if (!workers) return;
  workers = workers.map((w) => {
    const j = w.job;
    // (só o que foi sem transferir nada: o pedido volta inteiro para a fila)
    if (!j || j.prio >= 4 || j.transfer?.length) return w;
    w.onmessage = null;
    w.job = null;
    w.terminate();
    bgRunning -= 1;
    pending.delete(j.seq);
    queue.push(j);
    try {
      return spawn();
    } catch {
      return null;
    }
  });
  workers = workers.filter(Boolean);
  if (!workers.length) fallBack();
}
const queue = [];
const pending = new Map();
let workers = null;
let mainThread = null;
let seq = 0;
let bgRunning = 0;

/** As referências dos emotes em uso (`ctx`): um ajudante novo recebe as que valem agora. */
const liveCtx = new Map();
function spawn() {
  const w = new RenderWorker();
  w.job = null;
  w.onmessage = (e) => finished(w, e.data);
  w.onerror = (ev) => {
    ev?.preventDefault?.();
    fallBack();
  };
  for (const job of liveCtx.values()) w.postMessage({ id: null, type: 'ctx', job });
  return w;
}
function startWorkers() {
  if (workers || mainThread) return;
  sizePool();
  workers = [];
  try {
    for (let i = 0; i < SLOTS; i += 1) workers.push(spawn());
  } catch {
    fallBack();
  }
}

/**
 * O ajudante das repinturas (trocou só a cor: milissegundos). Fica fora da fila dos raios, para
 * nunca esperar atrás de um desenho comprido. Se não abrir, as repinturas vão para a fila de todos.
 */
let fast = null;
const fastQueue = [];
function startFast() {
  if (fast !== null || mainThread) return;
  try {
    fast = new RenderWorker();
    fast.job = null;
    fast.onmessage = (e) => fastDone(e.data);
    fast.onerror = (ev) => {
      ev?.preventDefault?.();
      dropFast();
      pump();
    };
  } catch {
    fast = false;
  }
}
function dropFast() {
  const lost = fast?.job ? [fast.job] : [];
  fast?.terminate?.();
  fast = false;
  for (const j of [...lost, ...fastQueue.splice(0)]) queue.push(j);
}
function pumpFast() {
  if (!fast || fast.job || !fastQueue.length) return;
  let best = 0;
  for (let i = 1; i < fastQueue.length; i += 1) if (fastQueue[i].prio > fastQueue[best].prio || (fastQueue[i].prio === fastQueue[best].prio && fastQueue[i].seq < fastQueue[best].seq)) best = i;
  const [j] = fastQueue.splice(best, 1);
  fast.job = j;
  fast.postMessage({ id: j.seq, type: j.type, job: j.job }, j.transfer);
}
function fastDone(data) {
  const j = fast.job;
  fast.job = null;
  if (j) {
    if (data.error) j.reject(new Error(data.error));
    else j.resolve(data.out);
  }
  pumpFast();
}

/** Sem ajudante (o aparelho recusou): a página desenha sozinha, um pedido por vez, sem travar a tela. */
function fallBack() {
  if (mainThread) return;
  const lost = (workers ?? []).map((w) => w.job).filter(Boolean);
  for (const w of workers ?? []) w.terminate?.();
  workers = null;
  if (fast) dropFast();
  fast = false;
  mainThread = { busy: false, handle: null };
  for (const j of lost) queue.push(j);
  bgRunning = 0;
  import('./renderJobs.js').then((m) => {
    mainThread.handle = m.handle;
    pump();
  });
}

function nextJob() {
  let best = -1;
  for (let i = 0; i < queue.length; i += 1) {
    const j = queue[i];
    if (j.prio < 4 && (bgPaused || bgRunning >= BG_MAX)) continue;
    if (best < 0 || j.prio > queue[best].prio || (j.prio === queue[best].prio && j.seq < queue[best].seq)) best = i;
  }
  return best < 0 ? null : queue.splice(best, 1)[0];
}

function pump() {
  if (mainThread) {
    if (mainThread.busy || !mainThread.handle) return;
    const j = nextJob();
    if (!j) return;
    mainThread.busy = true;
    setTimeout(() => {
      try {
        const { out } = mainThread.handle(j.type, j.job);
        j.resolve(out);
      } catch (err) {
        j.reject(err);
      }
      mainThread.busy = false;
      pump();
    }, 0);
    return;
  }
  if (!workers) return;
  for (const w of workers) {
    if (w.job) continue;
    const j = nextJob();
    if (!j) return;
    w.job = j;
    if (j.prio < 4) bgRunning += 1;
    pending.set(j.seq, j);
    w.postMessage({ id: j.seq, type: j.type, job: j.job }, j.transfer);
  }
}

/**
 * A fila anda depois que as respostas já chegaram a quem pediu: quem espera várias faixas pede o
 * acabamento na hora, e ele passa na frente das amostras (que, de outro modo, pegariam o ajudante).
 * Os pedidos feitos juntos (o espelho e as amostras de uma vez) também entram juntos.
 */
let pumpSoon = false;
function schedulePump() {
  if (pumpSoon) return;
  pumpSoon = true;
  setTimeout(() => {
    pumpSoon = false;
    pump();
  }, 0);
}

function finished(w, data) {
  const j = w.job;
  w.job = null;
  if (j) {
    if (j.prio < 4) bgRunning -= 1;
    pending.delete(j.seq);
    if (data.error) j.reject(new Error(data.error));
    else j.resolve(data.out);
  }
  schedulePump();
}

const CANCELLED = 'cancelado';
/**
 * Um pedido para os ajudantes. `prio`: 10 o espelho do criador, 8 as amostras, 6 o acabamento,
 * 3 os personagens dos outros na mesa, 2 o seu, abaixo de 1 os emotes. `owner`: quem pode cancelar.
 */
export function run(type, job, { prio = 0, owner = null, transfer = [] } = {}) {
  startWorkers();
  if (type === 'recolor') startFast();
  return new Promise((resolve, reject) => {
    seq += 1;
    const j = { seq, type, job, prio, owner, transfer, resolve, reject };
    // a repintura vai para o ajudante dela (na hora)
    if (type === 'recolor' && fast) {
      fastQueue.push(j);
      pumpFast();
      return;
    }
    queue.push(j);
    schedulePump();
  });
}
/** Tira da fila o que `owner` pediu e ainda não começou (a promessa falha com "cancelado"). */
export function cancel(owner) {
  for (const q of [queue, fastQueue]) {
    for (let i = q.length - 1; i >= 0; i -= 1) {
      if (q[i].owner !== owner) continue;
      const [j] = q.splice(i, 1);
      j.reject(new Error(CANCELLED));
    }
  }
}
export const isCancel = (err) => err?.message === CANCELLED;
/** Manda para todos os ajudantes (as referências dos emotes de um personagem). */
function broadcast(type, job) {
  startWorkers();
  if (type === 'ctx') {
    if (job.images) liveCtx.set(job.cid, job);
    else liveCtx.delete(job.cid);
  }
  if (mainThread) {
    const go = () => (mainThread.handle ? mainThread.handle(type, job) : setTimeout(go, 50));
    go();
    return;
  }
  for (const w of workers) w.postMessage({ id: null, type, job });
}

// ------------------------------------------------------------------ trocar só a cor (sem raios)
/**
 * Os tons e os materiais de cada desenho já feito (recortados no que tem desenho), pela forma da
 * ficha (sem as cores), a vista, a cara, a finura, o recorte e o gesto. Trocou só a cor, o desenho
 * sai destes tons em milissegundos, igualzinho ao de raios (tools/volume/custom.mjs: recolorImage).
 */
const PX = new Map();
const PX_MAX = 24 * 1024 * 1024;
let pxBytes = 0;
const pxSize = (px) => px.mat.byteLength + px.tone.byteLength + px.z.byteLength;
const pxKey = (spec, view, mood, ss, region, gesture) => `${shapeKeyOf(spec)}|${view}|${mood}|${ss}|${region ? region.join(',') : '-'}|${gesture ? `${gesture.id}:${gesture.f ?? ''}:${gesture.raise ?? ''}` : '-'}`;
function keepPx(key, px) {
  if (!px) return;
  const old = PX.get(key);
  if (old) {
    pxBytes -= pxSize(old);
    PX.delete(key);
  }
  PX.set(key, px);
  pxBytes += pxSize(px);
  while (pxBytes > PX_MAX && PX.size > 1) {
    const [k, v] = PX.entries().next().value;
    PX.delete(k);
    pxBytes -= pxSize(v);
  }
}
function pxOf(key) {
  const px = PX.get(key);
  if (!px) return null;
  // (o último usado vai para o fim da fila de saída)
  PX.delete(key);
  PX.set(key, px);
  return px;
}

/**
 * Desenha uma vista e devolve o RGBA dela (W × H; fora da `region`, vazio). Com `split`, os raios
 * vão em faixas para todos os ajudantes ao mesmo tempo (o espelho do criador: chega antes). Se a
 * mesma forma já foi desenhada (só a cor mudou), só repinta: na frente da fila e num instante.
 */
export async function renderView({ spec, view = 'front', mood = 'idle', ss = 1, region = null, gesture = null }, { split = false, rows: bandRows = 0, prio = 8, owner = null } = {}) {
  const key = pxKey(spec, view, mood, ss, region, gesture);
  const px = pxOf(key);
  if (px) return run('recolor', { spec, view, mood, gesture, px }, { prio: prio + 2, owner });
  if (!split) {
    const res = await run('image', { spec, view, mood, ss, region, gesture, keepPx: true }, { prio, owner });
    keepPx(key, res.px);
    return res.img;
  }
  const [W, H] = dims(view);
  const [rx0, ry0, rx1, ry1] = region ?? [0, 0, W, H];
  const x0 = Math.max(0, rx0 - 3);
  const y0 = Math.max(0, ry0 - 3);
  const x1 = Math.min(W, rx1 + 3);
  const y1 = Math.min(H, ry1 + 3);
  // (as faixas: finas no espelho, que chega em pedaços por todos os ajudantes; grossas nas amostras)
  const rows = bandRows || (ss === 1 ? 10 : 5);
  const parts = [];
  for (let y = y0; y < y1; y += rows) {
    const b = { i0: x0 * ss, i1: x1 * ss, j0: y * ss, j1: Math.min(y + rows, y1) * ss };
    parts.push(run('bands', { spec, view, mood, ss, gesture, ...b }, { prio, owner }).then((out) => ({ ...out, ...b })));
  }
  const bands = await Promise.all(parts);
  const res = await run('finish', { spec, view, mood, ss, gesture, bands, keepPx: true }, { prio: prio + 0.5, owner, transfer: bands.flatMap((b) => [b.mat.buffer, b.lit.buffer, b.z.buffer, b.spec.buffer]) });
  keepPx(key, res.px);
  return res.img;
}

/** A mesma forma já foi desenhada assim (trocar a cor sai na hora)? */
export const hasShape = ({ spec, view = 'front', mood = 'idle', ss = 1, region = null, gesture = null }) => PX.has(pxKey(spec, view, mood, ss, region, gesture));

// ------------------------------------------------------------------ o registro dos personagens
const REG = new Map();
let ownKey = null;

/** O código → a chave dele no elenco (a ficha já registrada; os quadros ainda não). Null se não vale. */
export function registerChar(code) {
  const st = decodeChar(code);
  if (!st) return null;
  const key = charKeyOf(code);
  if (!REG.has(key)) {
    const spec = specOf(st);
    PORTRAITS[key] = spec;
    registerCastSpec(key, spec);
    // quem fuma solta fumaça (a ponta do cigarro certa chega com os quadros)
    if (spec.smokes) PORTRAIT_EMBER[key] = Object.freeze({ x: 46, y: 47, grid: 64, moods: Object.freeze(['idle', 'thinking', 'smug']) });
    REG.set(key, { key, code, spec, data: null, want: new Set(), prio: 0, running: false, fails: 0, done: new Set() });
  }
  return key;
}

/** A ficha registrada de `key` (ou null). */
export const specOfKey = (key) => REG.get(key)?.spec ?? null;

/** O personagem é o seu (os quadros dele não saem do aparelho quando a lista dos guardados enche). */
export function setOwnChar(code) {
  ownKey = code ? registerChar(code) : null;
  return ownKey;
}

/**
 * Pede os quadros de um personagem: `parts` entre 'front' (o busto e os humores), 'side' (sentado:
 * as pernas, o corpo e os humores), 'frontG' e 'sideG' (os emotes de frente e de lado). Devolve a
 * chave na hora; os quadros vão chegando (o que já estava guardado no aparelho chega primeiro).
 */
export function prepareChar(code, parts = ['front', 'side'], prio = 2) {
  const key = registerChar(code);
  if (!key) return null;
  const e = REG.get(key);
  for (const p of parts) e.want.add(p);
  e.prio = Math.max(e.prio, prio);
  kick(e);
  return key;
}

function blank() {
  return { front: null, side: null, frontG: null, frontR: null, sideG: null, sideR: null, spots: null };
}
const has = (e, part) => e.done.has(part);
const publish = (e) => putCastData(e.key, e.data);

async function kick(e) {
  if (e.running) return;
  e.running = true;
  try {
    if (!e.data) {
      e.data = blank();
      const saved = await loadCharFrames(e.key).catch(() => null);
      if (saved && saved.v === CHAR_ENGINE && saved.code === e.code) {
        for (const k of Object.keys(blank())) if (saved[k]) e.data[k] = saved[k];
        for (const p of saved.parts ?? []) e.done.add(p);
        if (e.done.size) publish(e);
      }
    }
    let changed = false;
    // a ordem: o busto, o corpo sentado e só depois os emotes
    for (const part of ['front', 'side', 'frontG', 'sideG']) {
      if (!e.want.has(part) || has(e, part)) continue;
      if (part === 'frontG' && !has(e, 'front')) continue;
      if (part === 'sideG' && !has(e, 'side')) continue;
      // os emotes de um personagem por vez (as referências dele ficam nos ajudantes enquanto isso)
      await (part.endsWith('G') ? emoteTurn(() => BAKE[part](e)) : BAKE[part](e));
      e.done.add(part);
      changed = true;
    }
    if (changed) {
      const value = { v: CHAR_ENGINE, code: e.code, parts: [...e.done], ...e.data };
      saveCharFrames(e.key, value, ownKey ? [ownKey] : []).catch(() => {});
    }
  } catch (err) {
    if (!isCancel(err)) {
      e.fails += 1;
      console.warn('personagem', e.key, err);
    }
  } finally {
    e.running = false;
    // pediram mais coisa enquanto desenhava? (desiste depois de três falhas)
    const missing = [...e.want].some((p) => !e.done.has(p) && (p === 'front' || p === 'side' || e.done.has(p === 'frontG' ? 'front' : 'side')));
    if (missing && e.fails < 3) setTimeout(() => kick(e), 0);
  }
}

let emoteChain = Promise.resolve();
function emoteTurn(fn) {
  const next = emoteChain.then(fn, fn);
  emoteChain = next.catch(() => {});
  return next;
}

const P_BASE = (e) => Math.max(2, e.prio);
const P_EMOTE = (e) => Math.min(1, e.prio / 3);

const BAKE = {
  /** O busto: o parado e os cinco humores (os recortes do rosto). */
  async front(e) {
    const { spec } = e;
    const pr = P_BASE(e);
    // o de outra pessoa na mesa: um rápido primeiro (um raio por pixel), o fino logo depois
    if (!e.seed && e.prio >= 3 && !e.data.front) {
      const quick = await run('frame', { spec, view: 'front', mood: 'idle', ss: 1, enc: 'full' }, { prio: pr + 0.5 });
      e.data.front = { idle: quick.frame };
      publish(e);
    }
    // o seu, saindo do criador: o espelho já tinha o busto fino
    const seed = e.seed;
    e.seed = null;
    const [idle, spots] = await Promise.all([
      seed ? run('encode', { img: seed, W: FW, H: FH }, { prio: pr }).then((r) => ({ frame: r.frame, img: seed })) : run('frame', { spec, view: 'front', mood: 'idle', ss: 2, enc: 'full', keep: true }, { prio: pr }),
      run('spots', { spec }, { prio: pr }),
    ]);
    e.data.front = { idle: idle.frame };
    e.data.spots = spots;
    publish(e);
    const moods = await Promise.all(MOODS.map((m) => run('frame', { spec, view: 'front', mood: m, ss: 2, region: FACE_F, patchBase: idle.img, base: idle.img, enc: 'delta' }, { prio: pr })));
    MOODS.forEach((m, i) => {
      e.data.front[m] = moods[i].frame;
    });
    publish(e);
  },
  /** Sentado de lado: as pernas, o corpo de cima e os humores. */
  async side(e) {
    const { spec } = e;
    const pr = P_BASE(e) - 0.2;
    const [legs, upper] = await Promise.all([run('frame', { spec, view: 'legs', mood: 'idle', ss: 2, enc: 'full' }, { prio: pr }), run('frame', { spec, view: 'upper', mood: 'idle', ss: 2, enc: 'full', keep: true }, { prio: pr })]);
    e.data.side = { idle: upper.frame, legs: legs.frame };
    publish(e);
    const moods = await Promise.all(MOODS.map((m) => run('frame', { spec, view: 'upper', mood: m, ss: 2, region: FACE_S, patchBase: upper.img, base: upper.img, enc: 'delta' }, { prio: pr })));
    MOODS.forEach((m, i) => {
      e.data.side[m] = moods[i].frame;
    });
    publish(e);
  },
  /** Os emotes de frente: o braço (e a risada) por cima do rosto do gesto. */
  async frontG(e) {
    const { spec } = e;
    const pr = P_EMOTE(e);
    const cid = `${e.key}:f`;
    const topIdle = castFront(e.data, 'idle', false).data;
    const topSmug = castFront(e.data, 'smug', false).data;
    const [refIdle, refSmug] = await Promise.all(['idle', 'smug'].map((m) => run('frame', { spec, view: 'front', mood: m, ss: 1, keep: true }, { prio: pr })));
    broadcast('ctx', { cid, images: { topIdle, topSmug, refIdle: refIdle.img, refSmug: refSmug.img } });
    const frontG = {};
    const frontR = {};
    const jobs = [];
    for (const [id, n] of Object.entries(GESTURE_N)) {
      const b = GESTURE_BASE[id] === 'smug' ? 'Smug' : 'Idle';
      const job = (gesture) => run('frame', { spec, view: 'front', ss: 1, gesture, region: 'auto', cid, patchBase: `ref${b}`, top: `top${b}`, ref: `ref${b}`, enc: 'mask' }, { prio: pr });
      frontG[id] = [];
      frontR[id] = [];
      for (let f = 0; f < n; f += 1) jobs.push(job({ id, f }).then((r) => (frontG[id][f] = r.frame)));
      for (let i = 0; i < 2; i += 1) jobs.push(job({ id, raise: i }).then((r) => (frontR[id][i] = r.frame)));
    }
    await Promise.all(jobs);
    broadcast('ctx', { cid, images: null });
    e.data.frontG = frontG;
    e.data.frontR = frontR;
    publish(e);
  },
  /** Os emotes sentado: o braço de cá erguido (nas palmas, a mão de lá também). */
  async sideG(e) {
    const { spec } = e;
    const pr = P_EMOTE(e) - 0.1;
    const cid = `${e.key}:s`;
    const topIdle = castSeated(e.data, 'idle', false, 'right', 'madeira', 'upper').data;
    const topSmug = castSeated(e.data, 'smug', false, 'right', 'madeira', 'upper').data;
    const refs = await Promise.all(['idle', 'smug'].map((m) => run('frame', { spec, view: 'upper', mood: m, ss: 1, region: GEST_S, patchBase: topIdle, keep: true }, { prio: pr })));
    broadcast('ctx', { cid, images: { up: topIdle, topIdle, topSmug, refIdle: refs[0].img, refSmug: refs[1].img } });
    const sideG = {};
    const sideR = {};
    const jobs = [];
    for (const [id, n] of Object.entries(GESTURE_N)) {
      const b = GESTURE_BASE[id] === 'smug' ? 'Smug' : 'Idle';
      const job = (gesture) => run('frame', { spec, view: 'upper', ss: 1, gesture, region: GEST_S, cid, patchBase: 'up', top: `top${b}`, ref: `ref${b}`, enc: 'mask' }, { prio: pr });
      sideG[id] = [];
      sideR[id] = [];
      for (let f = 0; f < n; f += 1) jobs.push(job({ id, f }).then((r) => (sideG[id][f] = r.frame)));
      for (let i = 0; i < 2; i += 1) jobs.push(job({ id, raise: i }).then((r) => (sideR[id][i] = r.frame)));
    }
    await Promise.all(jobs);
    broadcast('ctx', { cid, images: null });
    e.data.sideG = sideG;
    e.data.sideR = sideR;
    publish(e);
  },
};

/**
 * O busto fino que o espelho do criador já desenhou (RGBA 176 × 168, ss 2) para o personagem de
 * `code`: os quadros dele começam dali, sem desenhar de novo.
 */
export function seedFront(code, img) {
  const key = registerChar(code);
  const e = key && REG.get(key);
  if (e && !e.done.has('front') && img?.length === FW * FH * 4) e.seed = Uint8ClampedArray.from(img);
}

/** Já tem o busto (o retrato) pronto? */
export const charReady = (key, part = 'front') => Boolean(REG.get(key)?.done.has(part)) && hasCastData(key);
