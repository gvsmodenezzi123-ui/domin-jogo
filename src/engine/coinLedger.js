/**
 * Versão 4.1: o LIVRO-CAIXA das moedas da conta (as do perfil, não o $ da run). Cada moeda que
 * entra ou sai da carteira fica anotada uma vez só, pela origem, para a aba ESTATÍSTICAS do
 * perfil mostrar de onde veio e para onde foi. Gravado no aparelho em `buxaria:moedas:livro`
 * (JSON; vai junto na foto da nuvem, como o perfil). Quem mexe na carteira (pvp/onlineProfile.js)
 * anota aqui na mesma hora.
 *
 *   entrou: campanha, partida rápida, apostas ganhas (só o prêmio: a aposta que volta não é
 *           ganho), troco dos repetidos do baú e códigos de resgate
 *   saiu:   baús, loja e apostas perdidas (a retida no começo só conta quando a partida acaba)
 *
 * Cada linha guarda o total e quantas vezes (`{ amount, n }`). Um livro torto, de outra versão
 * ou que não existe vira o livro vazio (nada de NaN nem negativo).
 */
import { readRaw, writeJson } from './storage.js';

export const COIN_LEDGER_KEY = 'buxaria:moedas:livro';

/** As linhas do livro, na ordem da tela. */
export const LEDGER_IN = Object.freeze(['campanha', 'rapida', 'apostas', 'troco', 'codigos']);
export const LEDGER_OUT = Object.freeze(['baus', 'loja', 'apostas']);

/** O nome de cada linha na tela. */
export const LEDGER_LABEL = Object.freeze({
  in: Object.freeze({ campanha: 'CAMPANHA', rapida: 'PARTIDA RÁPIDA', apostas: 'APOSTAS GANHAS', troco: 'TROCO DE REPETIDOS', codigos: 'CÓDIGOS' }),
  out: Object.freeze({ baus: 'BAÚS', loja: 'LOJA', apostas: 'APOSTAS PERDIDAS' }),
});

const LISTS = { in: LEDGER_IN, out: LEDGER_OUT };

const count = (x) => (Number.isFinite(x) && x > 0 ? Math.min(1e12, Math.floor(x)) : 0);

function emptySide(dir) {
  return Object.fromEntries(LISTS[dir].map((cat) => [cat, { amount: 0, n: 0 }]));
}

export const emptyLedger = () => ({ v: 1, in: emptySide('in'), out: emptySide('out') });

/** O livro gravado, consertado (as linhas que não existem somem; as que faltam entram zeradas). */
export function sanitizeLedger(raw) {
  const book = emptyLedger();
  if (!raw || typeof raw !== 'object') return book;
  for (const dir of ['in', 'out']) {
    const side = raw[dir] && typeof raw[dir] === 'object' ? raw[dir] : {};
    for (const cat of LISTS[dir]) {
      const row = side[cat];
      if (row && typeof row === 'object') book[dir][cat] = { amount: count(row.amount), n: count(row.n) };
    }
  }
  return book;
}

let cache = { raw: undefined, value: null };

/** O livro agora (o mesmo objeto enquanto nada mudar: serve ao useSyncExternalStore). */
export function loadCoinLedger() {
  const raw = readRaw(COIN_LEDGER_KEY);
  if (cache.raw !== raw || !cache.value) {
    let parsed = null;
    try {
      parsed = raw ? JSON.parse(raw) : null;
    } catch {
      parsed = null;
    }
    cache = { raw, value: Object.freeze(sanitizeLedger(parsed)) };
  }
  return cache.value;
}

const listeners = new Set();
export function subscribeCoinLedger(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/**
 * Anota movimentos: `[{ dir: 'in' | 'out', cat, amount }]`, numa gravação só. Valor zero, negativo
 * ou linha desconhecida não entra. Devolve o livro novo.
 */
export function recordCoins(entries) {
  const list = (Array.isArray(entries) ? entries : [entries]).filter((e) => e && LISTS[e.dir]?.includes(e.cat) && count(e.amount) > 0);
  if (!list.length) return loadCoinLedger();
  const book = sanitizeLedger(loadCoinLedger());
  for (const e of list) {
    const row = book[e.dir][e.cat];
    book[e.dir][e.cat] = { amount: row.amount + count(e.amount), n: row.n + 1 };
  }
  writeJson(COIN_LEDGER_KEY, book);
  for (const fn of [...listeners]) fn();
  return loadCoinLedger();
}

/** Os totais: { in, out, net } (net = o que entrou menos o que saiu). */
export function ledgerTotals(book) {
  const sum = (side) => Object.values(side).reduce((a, r) => a + r.amount, 0);
  const i = sum(book.in);
  const o = sum(book.out);
  return { in: i, out: o, net: i - o };
}

/** Zera o livro (painel DEV e testes). */
export function resetCoinLedger() {
  writeJson(COIN_LEDGER_KEY, null);
  cache = { raw: undefined, value: null };
  for (const fn of [...listeners]) fn();
}
