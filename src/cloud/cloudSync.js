import { cleanCode, cloudApi } from './cloudApi.js';
import { cloudConfigured } from './cloudConfig.js';

/**
 * Versão 4.1: o save na nuvem. O save do jogo continua no aparelho (localStorage); cada aparelho
 * entra sozinho numa conta anônima e a fotografia de tudo que é `buxaria…` vai para a nuvem sempre
 * que muda. O CÓDIGO DO SAVE (16 letras e números) traz esse progresso para outro aparelho, ou de
 * volta para este se o navegador apagar tudo (o Safari apaga o que um site guardou depois de uns
 * dias sem abrir).
 *
 * Quem ganha quando os dois mudaram: o jogador escolhe (o conflito mostra os dois lados). Quando só
 * um lado mudou desde a última sincronia (o `meta` guarda a rev e a marca do que foi), ele ganha
 * sozinho, sem perguntar.
 */

export const SESSION_KEY = 'buxaria-cloud:sessao';
export const META_KEY = 'buxaria-cloud:meta';
const PENDING_KEY = 'buxaria-cloud:email';
/** O jogador apagou a nuvem deste aparelho: não entra sozinho de novo até ele religar. */
const OPTOUT_KEY = 'buxaria-cloud:desligada';
/** O servidor recusou a conta anônima (desligada no projeto): tenta de novo só depois de um tempo. */
const ANON_OFF_KEY = 'buxaria-cloud:anon-off';
const ANON_RETRY_MS = 6 * 3600e3;

/** O que é do aparelho e não viaja (a sala aberta, o servidor da mesa, o dev, som e opções). */
// versão 1.1: a velocidade da partida é opção do aparelho, como o som (não vai para a nuvem)
const LOCAL_ONLY = new Set(['buxaria:pvp:room', 'buxaria:pvp-server', 'buxaria:muted', 'buxaria:settings', 'buxaria:speed']);

export function isSyncedKey(k) {
  return typeof k === 'string' && k.startsWith('buxaria') && !k.startsWith('buxaria-cloud') && !k.startsWith('buxaria:dev') && !LOCAL_ONLY.has(k);
}

function store() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function readJson(key) {
  try {
    const raw = store()?.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeJson(key, value) {
  try {
    if (value === null) store()?.removeItem(key);
    else store()?.setItem(key, JSON.stringify(value));
  } catch {
    /* sem espaço ou sem storage: a nuvem segue só na memória */
  }
}

/** A fotografia do save: { v, keys: { chave: texto } } com as chaves em ordem (marca estável). */
export function takeSnapshot() {
  const ls = store();
  const keys = {};
  if (ls) {
    const names = [];
    for (let i = 0; i < ls.length; i += 1) {
      const k = ls.key(i);
      if (isSyncedKey(k)) names.push(k);
    }
    names.sort();
    for (const k of names) keys[k] = ls.getItem(k);
  }
  return { v: 1, keys };
}

/** Troca o save do aparelho pela fotografia (as chaves de sincronia que não vieram somem). */
export function applySnapshot(snap) {
  const ls = store();
  if (!ls || !snap?.keys || typeof snap.keys !== 'object') return false;
  // versão 4.1: tudo ou nada. Se o aparelho encher no meio (o Safari dá ~5 MB), o save de antes
  // volta inteiro, em vez de ficar meio save novo e meio velho
  const before = takeSnapshot();
  try {
    const drop = [];
    for (let i = 0; i < ls.length; i += 1) {
      const k = ls.key(i);
      if (isSyncedKey(k) && !(k in snap.keys)) drop.push(k);
    }
    for (const k of drop) ls.removeItem(k);
    for (const [k, v] of Object.entries(snap.keys)) if (isSyncedKey(k) && typeof v === 'string') ls.setItem(k, v);
    return true;
  } catch {
    try {
      for (const k of Object.keys(snap.keys)) if (isSyncedKey(k) && !(k in before.keys)) ls.removeItem(k);
      for (const [k, v] of Object.entries(before.keys)) ls.setItem(k, v);
    } catch {
      /* nem a volta coube: o backup do IndexedDB segue com o save inteiro */
    }
    return false;
  }
}

/** A marca da fotografia (FNV-1a de 32 bits do texto): igual = o mesmo save. */
export function snapshotHash(snap) {
  const text = JSON.stringify(snap?.keys ?? {});
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

function parse(snap, key) {
  try {
    const raw = snap?.keys?.[key];
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** O resumo de um save para o jogador comparar (nível, moedas, runs, coleção, personagem). */
export function summarize(snap) {
  const profile = parse(snap, 'buxaria:online:perfil') ?? {};
  const stats = parse(snap, 'buxaria_lifetime_stats') ?? {};
  const book = parse(snap, 'buxaria:collection') ?? {};
  const count = (v) => (Array.isArray(v) ? v.length : 0);
  return {
    level: Number(profile.level) || 1,
    coins: Number.isFinite(Number(profile.coins)) ? Number(profile.coins) : 100,
    runs: Number(stats.runsStarted) || 0,
    wins: Number(stats.runsWon) || 0,
    book: count(book.relics) + count(book.tiles) + count(book.rivals),
    hasChar: typeof profile.char === 'string' && profile.char.length > 0,
    hasRun: Boolean(snap?.keys?.['buxaria:run']),
  };
}

/** Save sem progresso nenhum (aparelho novo): pode ser trocado pelo da nuvem sem perguntar. */
export function isBlank(snap) {
  const s = summarize(snap);
  return s.level <= 1 && s.runs === 0 && s.book === 0 && !s.hasChar && !s.hasRun;
}

// ---------------------------------------------------------------- o estado (para a tela)

/**
 * status: 'off' (sem conta), 'code' (esperando o código), 'synced', 'error', 'conflict'; `busy`
 * enquanto fala com o servidor. O resto: email, lastSync (ms), error (reason), wait (s), conflict { local, cloud, cloudAt }.
 */
let state = { status: 'off', busy: false, email: null, lastSync: 0, error: null, wait: 0, conflict: null, code: null, optout: false };
const listeners = new Set();

function set(patch) {
  // mudar de fase encerra a espera (a não ser que o próprio patch diga que segue esperando)
  state = { ...state, ...('status' in patch && !('busy' in patch) ? { busy: false } : null), ...patch };
  for (const fn of listeners) fn();
}

export function subscribeCloud(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function cloudState() {
  return state;
}

let reload = () => globalThis.location?.reload();
/** Os testes trocam o recarregar da página (depois de baixar o save da nuvem). */
export function setReloadForTests(fn) {
  reload = fn;
}

function session() {
  const s = readJson(SESSION_KEY);
  return s?.at && s?.rt && s?.uid ? s : null;
}

/** A sessão com o crachá em dia (renova um minuto antes de vencer). */
async function liveSession() {
  const s = session();
  if (!s) throw Object.assign(new Error('auth'), { reason: 'auth' });
  if (s.exp - 60 > Date.now() / 1000) return s;
  const next = await cloudApi().refresh(s.rt);
  writeJson(SESSION_KEY, next);
  return next;
}

function fail(e) {
  if (e?.reason === 'auth') {
    // a sessão caiu (senha trocada, conta apagada, muito tempo fora): volta a pedir o e-mail
    writeJson(SESSION_KEY, null);
    set({ status: 'off', email: null, error: 'expired', conflict: null });
    return;
  }
  set({ status: session() ? 'error' : state.status === 'code' ? 'code' : 'off', error: e?.reason ?? 'server', wait: e?.wait ?? 0 });
}

// ---------------------------------------------------------------- entrar

export async function sendCode(email) {
  const clean = String(email ?? '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) {
    set({ error: 'badEmail' });
    return false;
  }
  set({ busy: true, error: null });
  try {
    await cloudApi().sendCode(clean);
    writeJson(PENDING_KEY, { email: clean, at: Date.now() });
    set({ status: 'code', email: clean, error: null, wait: 0 });
    return true;
  } catch (e) {
    set({ status: 'off', error: e.reason ?? 'server', wait: e.wait ?? 0 });
    return false;
  }
}

export async function verifyCode(code) {
  const digits = String(code ?? '').replace(/\D/g, '');
  if (digits.length < 6) {
    set({ error: 'badCode' });
    return false;
  }
  set({ busy: true, error: null });
  try {
    const s = await cloudApi().verify(state.email, digits);
    writeJson(SESSION_KEY, s);
    writeJson(PENDING_KEY, null);
    set({ email: s.email ?? state.email });
    await reconcile();
    return true;
  } catch (e) {
    set({ status: 'code', error: e.reason ?? 'server', wait: e.wait ?? 0 });
    return false;
  }
}

export function changeEmail() {
  writeJson(PENDING_KEY, null);
  set({ status: 'off', email: null, error: null });
}

// ---------------------------------------------------------------- sincronizar

let busy = null;

/** Junta o aparelho e a nuvem (na entrada, ao abrir o jogo e quando a gravação esbarra noutra rev). */
export function reconcile() {
  if (!busy) busy = doReconcile().finally(() => (busy = null));
  return busy;
}

async function doReconcile() {
  set({ busy: true, error: null });
  try {
    const s = await liveSession();
    const api = cloudApi();
    const cloud = await api.getSave(s.at, s.uid);
    const local = takeSnapshot();
    const localHash = snapshotHash(local);
    const meta = readJson(META_KEY);
    const known = meta?.uid === s.uid ? meta : null;
    if (!cloud) return await upload(s, local, localHash, 0);
    const cloudHash = snapshotHash(cloud.data);
    if (cloudHash === localHash) return remember(s, cloud.rev, localHash, cloud.at, cloud.code);
    // o aparelho conhece a última sincronia: quem mudou desde ela ganha (um APAGAR PROGRESSO
    // daqui sobe como está); sem ela (aparelho novo ou que perdeu tudo), um save vazio pega o da nuvem
    if (known && known.rev === cloud.rev) return await upload(s, local, localHash, cloud.rev);
    if (known && known.hash === localHash) return download(s, cloud, cloudHash);
    if (isBlank(local)) return download(s, cloud, cloudHash);
    set({ status: 'conflict', conflict: { local: summarize(local), cloud: summarize(cloud.data), cloudAt: cloud.at, rev: cloud.rev } });
  } catch (e) {
    fail(e);
  }
}

function remember(s, rev, hash, at, code) {
  const keep = code ?? readJson(META_KEY)?.code ?? null;
  writeJson(META_KEY, { uid: s.uid, rev, hash, at, code: keep });
  set({ status: 'synced', email: s.email, lastSync: at || Date.now(), error: null, conflict: null, code: keep });
}

async function upload(s, snap, hash, rev) {
  const done = await cloudApi().putSave(s.at, s.uid, snap, rev);
  remember(s, done.rev, hash, done.at, done.code);
}

function download(s, cloud, hash) {
  applySnapshot(cloud.data);
  writeJson(META_KEY, { uid: s.uid, rev: cloud.rev, hash, at: cloud.at, code: cloud.code ?? null });
  set({ status: 'synced', email: s.email, lastSync: cloud.at || Date.now(), conflict: null, code: cloud.code ?? null });
  // os módulos do jogo leem o save ao abrir: recarregar é o jeito certo de todos verem o novo
  reload();
}

/** O jogador escolheu no conflito: 'local' (fica o deste aparelho) ou 'cloud' (o da nuvem). */
export async function resolveConflict(choice) {
  const c = state.conflict;
  if (!c) return;
  set({ busy: true, error: null });
  try {
    const s = await liveSession();
    if (choice === 'local') {
      const local = takeSnapshot();
      await upload(s, local, snapshotHash(local), c.rev);
    } else {
      const cloud = await cloudApi().getSave(s.at, s.uid);
      if (cloud) download(s, cloud, snapshotHash(cloud.data));
    }
  } catch (e) {
    if (e?.reason === 'conflict') return reconcile();
    fail(e);
  }
}

let pushing = false;

/** Grava se o save mudou desde a última vez (chamado de tempos em tempos e ao sair do jogo). */
export async function pushIfChanged() {
  if (busy || pushing || state.status === 'conflict' || state.status === 'code') return;
  const s = session();
  const meta = readJson(META_KEY);
  if (!s || meta?.uid !== s.uid) return;
  const local = takeSnapshot();
  const hash = snapshotHash(local);
  if (hash === meta.hash) return;
  pushing = true;
  let clash = false;
  try {
    const live = await liveSession();
    await upload(live, local, hash, meta.rev);
  } catch (e) {
    // outro aparelho gravou antes: junta de novo (pode virar a pergunta do conflito)
    if (e?.reason === 'conflict') clash = true;
    else fail(e);
  } finally {
    pushing = false;
  }
  if (clash) await reconcile();
}

export async function signOut() {
  const s = session();
  await pushIfChanged();
  if (s) await cloudApi().logout(s.at);
  writeJson(SESSION_KEY, null);
  writeJson(META_KEY, null);
  set({ status: 'off', email: null, error: null, conflict: null, lastSync: 0 });
}

/** Apaga a conta e o save da nuvem (o deste aparelho fica). A Play Store exige este botão. */
export async function deleteAccount() {
  set({ busy: true, error: null });
  try {
    const s = await liveSession();
    await cloudApi().deleteAccount(s.at);
    writeJson(SESSION_KEY, null);
    writeJson(META_KEY, null);
    writeJson(OPTOUT_KEY, { at: Date.now() });
    set({ status: 'off', email: null, error: null, conflict: null, lastSync: 0, code: null, optout: true });
    return true;
  } catch (e) {
    fail(e);
    return false;
  }
}

// ---------------------------------------------------------------- a conta anônima e o código

/** A sessão deste aparelho; sem nenhuma, entra numa conta anônima nova (sem perguntar nada). */
async function ensureSession() {
  const have = session();
  if (have) return have;
  if (readJson(OPTOUT_KEY)) {
    set({ status: 'off', optout: true });
    return null;
  }
  const off = readJson(ANON_OFF_KEY);
  if (off?.at && Date.now() - off.at < ANON_RETRY_MS) {
    set({ status: 'off', error: 'disabled' });
    return null;
  }
  set({ busy: true, error: null });
  try {
    const s = await cloudApi().signInAnon();
    writeJson(SESSION_KEY, s);
    writeJson(ANON_OFF_KEY, null);
    return s;
  } catch (e) {
    if (e?.reason === 'disabled') writeJson(ANON_OFF_KEY, { at: Date.now() });
    set({ status: 'off', error: e?.reason ?? 'server' });
    return null;
  }
}

/** Traz o progresso do código para este aparelho (o deste aparelho é trocado por ele). */
export async function claimSaveCode(code) {
  const clean = cleanCode(code);
  if (clean.length !== 16) {
    set({ error: 'badSaveCode' });
    return false;
  }
  if (clean === state.code) {
    set({ error: 'sameSaveCode' });
    return false;
  }
  set({ busy: true, error: null });
  try {
    if (!(await ensureSession())) return false;
    const s = await liveSession();
    const got = await cloudApi().claimCode(s.at, clean);
    if (!got) {
      set({ busy: false, error: 'noSaveCode' });
      return false;
    }
    download(s, got, snapshotHash(got.data));
    return true;
  } catch (e) {
    fail(e);
    return false;
  }
}

/** Religa a nuvem neste aparelho (depois de APAGAR DA NUVEM). */
export async function turnCloudOn() {
  writeJson(OPTOUT_KEY, null);
  writeJson(ANON_OFF_KEY, null);
  set({ optout: false, error: null });
  if (await ensureSession()) await reconcile();
}

let started = false;
const PUSH_MS = 20000;

/** Liga a nuvem ao abrir o jogo: entra (anônimo, se for a primeira vez), junta os saves e, dali em
 * diante, grava o que mudar. */
export async function startCloud() {
  if (started || !cloudConfigured()) return;
  started = true;
  // (unref: no Node dos testes o relógio não segura o processo aberto)
  globalThis.setInterval?.(() => pushIfChanged(), PUSH_MS)?.unref?.();
  globalThis.document?.addEventListener?.('visibilitychange', () => {
    if (globalThis.document.visibilityState === 'hidden') pushIfChanged();
  });
  const meta = readJson(META_KEY);
  if (session()) set({ status: 'synced', email: session().email, lastSync: meta?.uid === session().uid ? meta.at : 0, code: meta?.uid === session().uid ? (meta.code ?? null) : null });
  if (await ensureSession()) await reconcile();
}

/** Para os testes: começa do zero. */
export function resetCloudForTests() {
  started = false;
  state = { status: 'off', busy: false, email: null, lastSync: 0, error: null, wait: 0, conflict: null, code: null, optout: false };
}
