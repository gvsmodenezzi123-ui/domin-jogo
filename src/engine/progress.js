/**
 * Tudo que o jogo guarda no aparelho (localStorage), num lugar só:
 *   buxaria:run         save da run (engine/save.js) para o CONTINUAR
 *   buxaria:collection  o que você já viu: talismãs, pedras de grife e rivais (Livro de Boteco)
 *   buxaria:settings    volume dos efeitos, da música e vibração
 *   (conquistas em engine/achievements.js; tampinhas, Peças Pretas, maletas e desafios
 *   em engine/meta.js: "Apagar tudo" não mexe nisso)
 *
 * Sem storage (aba privada, Safari bloqueando) tudo continua funcionando,
 * só não sobrevive ao fechar o app.
 */

import { isValidSave } from './save.js';

const RUN_KEY = 'buxaria:run';
const COLLECTION_KEY = 'buxaria:collection';
const SETTINGS_KEY = 'buxaria:settings';
const OPENING_KEY = 'buxaria:opening';

function read(key) {
  try {
    const raw = globalThis.localStorage?.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    if (value === null) globalThis.localStorage?.removeItem(key);
    else globalThis.localStorage?.setItem(key, JSON.stringify(value));
  } catch {
    /* sem storage: vale só nesta sessão */
  }
}

// ---------------------------------------------------------------------------
// Save da run
// ---------------------------------------------------------------------------

export function loadRunSave() {
  const save = read(RUN_KEY);
  return isValidSave(save) ? save : null;
}

export const writeRunSave = (save) => write(RUN_KEY, save);

export const clearRunSave = () => write(RUN_KEY, null);

// ---------------------------------------------------------------------------
// Coleção (Livro de Boteco)
// ---------------------------------------------------------------------------

const EMPTY_COLLECTION = Object.freeze({ relics: [], tiles: [], rivals: [] });

export function loadCollection() {
  const data = read(COLLECTION_KEY);
  const list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
  return { relics: list(data?.relics), tiles: list(data?.tiles), rivals: list(data?.rivals) };
}

/**
 * Junta o que apareceu agora ao que já estava no livro. Devolve a coleção
 * nova (ou a mesma, se nada era novo) e grava só quando muda.
 */
export function discover(collection, seen) {
  let changed = false;
  const next = { ...collection };
  for (const kind of Object.keys(EMPTY_COLLECTION)) {
    const fresh = (seen[kind] ?? []).filter((id) => id && !next[kind].includes(id));
    if (fresh.length) {
      next[kind] = [...next[kind], ...new Set(fresh)];
      changed = true;
    }
  }
  if (!changed) return collection;
  write(COLLECTION_KEY, next);
  return next;
}

// ---------------------------------------------------------------------------
// Opções
// ---------------------------------------------------------------------------

/** Volumes padrão do motor de som (engine/audioSynth.js). */
export const DEFAULT_SETTINGS = Object.freeze({ sfx: 0.7, music: 0.4, haptics: true, reducedMotion: false, visual: 'novo', onlineTiles: 'bone', graphics: 'auto' });

/**
 * Versão 1.1.1: os gráficos (OPÇÕES → GRÁFICOS). `auto`: leves no Android (o WebView dele refaz em
 * tela cheia, a cada quadro, as camadas de mistura e de desfoque que o iPhone segura sem esforço) e
 * completos no resto; `leve` e `completo` forçam um dos dois.
 */
export const GRAPHICS = Object.freeze(['auto', 'leve', 'completo']);

/** Versão 2.23: as pedras do modo online (só enfeite, cada um vê as suas): marfim, pretas ou pratas. */
export const ONLINE_TILES = Object.freeze(['bone', 'onyx', 'silver']);
export const ONLINE_TILE_NAMES = Object.freeze({ bone: 'MARFIM', onyx: 'PRETAS', silver: 'PRATAS' });

/** Versão 2.20: o visual do jogo (OPÇÕES → VISUAL). `novo` é o de madeira; `classico`, o de antes. */
export const VISUALS = Object.freeze(['novo', 'classico']);

const clamp01 = (v, fallback) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback);

export function loadSettings() {
  const data = read(SETTINGS_KEY);
  return {
    sfx: clamp01(data?.sfx, DEFAULT_SETTINGS.sfx),
    music: clamp01(data?.music, DEFAULT_SETTINGS.music),
    haptics: typeof data?.haptics === 'boolean' ? data.haptics : DEFAULT_SETTINGS.haptics,
    reducedMotion: typeof data?.reducedMotion === 'boolean' ? data.reducedMotion : DEFAULT_SETTINGS.reducedMotion,
    visual: VISUALS.includes(data?.visual) ? data.visual : DEFAULT_SETTINGS.visual,
    onlineTiles: ONLINE_TILES.includes(data?.onlineTiles) ? data.onlineTiles : DEFAULT_SETTINGS.onlineTiles,
    graphics: GRAPHICS.includes(data?.graphics) ? data.graphics : DEFAULT_SETTINGS.graphics,
  };
}

export function saveSettings(settings) {
  write(SETTINGS_KEY, settings);
  haptics.enabled = settings.haptics;
}

/** Patch 1.1: a abertura já passou inteira uma vez neste aparelho (daí em diante ela tem PULAR). */
export const openingSeen = () => read(OPENING_KEY) === true;
export const markOpeningSeen = () => write(OPENING_KEY, true);

/** "Resetar progresso": apaga a run salva e o Livro de Boteco (as opções ficam). */
export function resetProgress() {
  write(RUN_KEY, null);
  write(COLLECTION_KEY, null);
  return { ...EMPTY_COLLECTION, relics: [], tiles: [], rivals: [] };
}

// ---------------------------------------------------------------------------
// Vibração (respeita a opção)
// ---------------------------------------------------------------------------

export const haptics = {
  enabled: loadSettings().haptics,
  vibrate(pattern) {
    if (!this.enabled) return;
    try {
      globalThis.navigator?.vibrate?.(pattern);
    } catch {
      /* sem vibração neste aparelho */
    }
  },
};

export const haptic = (pattern) => haptics.vibrate(pattern);
