/**
 * Versão 4.0: os quadros prontos dos personagens do criador guardados no aparelho (IndexedDB), para
 * não desenhar de novo quem já passou por aqui: o seu e os dos últimos com quem você jogou. Sem
 * IndexedDB (aba anônima, armazenamento cheio), segue sem guardar.
 */
const DB_NAME = 'buxaria-personagens';
const STORE = 'quadros';
const MAX_KEEP = 24;

let opening = null;
function db() {
  if (opening) return opening;
  opening = new Promise((ok) => {
    try {
      const req = globalThis.indexedDB?.open(DB_NAME, 1);
      if (!req) {
        ok(null);
        return;
      }
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => ok(req.result);
      req.onerror = () => ok(null);
      req.onblocked = () => ok(null);
    } catch {
      ok(null);
    }
  });
  return opening;
}

function tx(store, mode, fn) {
  return new Promise((ok) => {
    try {
      const t = store.transaction(STORE, mode);
      const req = fn(t.objectStore(STORE));
      t.oncomplete = () => ok(req?.result ?? null);
      t.onerror = () => ok(null);
      t.onabort = () => ok(null);
    } catch {
      ok(null);
    }
  });
}

/** Os quadros guardados de `key` (ou null). */
export async function loadCharFrames(key) {
  const d = await db();
  if (!d) return null;
  return tx(d, 'readonly', (s) => s.get(key));
}

/** Guarda os quadros de `key` e, passando de 24, joga fora os mais velhos (menos os de `keep`). */
export async function saveCharFrames(key, value, keep = []) {
  const d = await db();
  if (!d) return;
  await tx(d, 'readwrite', (s) => s.put({ ...value, at: Date.now() }, key));
  const all = await new Promise((ok) => {
    try {
      const t = d.transaction(STORE, 'readonly');
      const out = [];
      const req = t.objectStore(STORE).openCursor();
      req.onsuccess = () => {
        const c = req.result;
        if (!c) return;
        out.push([c.key, c.value?.at ?? 0]);
        c.continue();
      };
      t.oncomplete = () => ok(out);
      t.onerror = () => ok([]);
    } catch {
      ok([]);
    }
  });
  if (all.length <= MAX_KEEP) return;
  const old = all.filter(([k]) => k !== key && !keep.includes(k)).sort((a, b) => a[1] - b[1]);
  const drop = old.slice(0, all.length - MAX_KEEP);
  if (drop.length) await tx(d, 'readwrite', (s) => drop.forEach(([k]) => s.delete(k)));
}
