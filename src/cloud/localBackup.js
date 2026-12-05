import { applySnapshot, isBlank, snapshotHash, takeSnapshot } from './cloudSync.js';

/**
 * Versão 4.1: a cópia de segurança do save dentro do próprio aparelho. O save mora no
 * localStorage; uma segunda cópia vai para o IndexedDB sempre que muda. Se o localStorage aparecer
 * vazio (limpeza do navegador, WebView que perdeu os dados, armazenamento cheio) e a cópia tiver
 * progresso, o jogo volta com ela. E o jogo pede ao navegador para não apagar nada sozinho
 * (`navigator.storage.persist`).
 */

const DB = 'buxaria-backup';
const STORE = 'save';
const KEY = 'ultimo';
const RESTORED = 'buxaria-backup-restaurado';

function openDb() {
  return new Promise((resolve) => {
    try {
      const req = globalThis.indexedDB?.open(DB, 1);
      if (!req) return resolve(null);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function read(db) {
  return new Promise((resolve) => {
    try {
      const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(KEY);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function write(db, value) {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(value, KEY);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

let db = null;
let lastHash = null;

/**
 * Grava a cópia se o save mudou desde a última. Um save vazio nunca apaga uma cópia com progresso,
 * a não ser com `force` (o APAGAR PROGRESSO das opções, que é de propósito).
 */
export async function backupNow({ force = false } = {}) {
  if (!db) return;
  const snap = takeSnapshot();
  if (isBlank(snap) && !force) return;
  const hash = snapshotHash(snap);
  if (hash === lastHash) return;
  if (await write(db, { at: Date.now(), hash, snap })) lastHash = hash;
}

/**
 * Ao abrir o jogo: pede o armazenamento persistente, confere a cópia e, se o save do aparelho
 * sumiu e a cópia tem progresso, devolve o save e recarrega (uma vez só por sessão).
 * Devolve true quando vai recarregar.
 */
export async function startLocalBackup({ reload = () => globalThis.location?.reload() } = {}) {
  try {
    globalThis.navigator?.storage?.persist?.().catch?.(() => {});
  } catch {
    /* sem a API */
  }
  db = await openDb();
  if (!db) return false;
  const saved = await read(db);
  const local = takeSnapshot();
  let restored = false;
  try {
    restored = globalThis.sessionStorage?.getItem(RESTORED) === '1';
  } catch {
    restored = false;
  }
  if (saved?.snap && !isBlank(saved.snap) && isBlank(local) && !restored) {
    applySnapshot(saved.snap);
    try {
      globalThis.sessionStorage?.setItem(RESTORED, '1');
    } catch {
      /* sem sessionStorage */
    }
    reload();
    return true;
  }
  lastHash = saved?.hash ?? null;
  await backupNow();
  globalThis.setInterval?.(() => backupNow(), 15000)?.unref?.();
  globalThis.document?.addEventListener?.('visibilitychange', () => {
    if (globalThis.document.visibilityState === 'hidden') backupNow();
  });
  globalThis.addEventListener?.('pagehide', () => backupNow());
  return false;
}
