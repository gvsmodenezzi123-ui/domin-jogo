/**
 * Versão 2.48: os fundos das telas do visual novo em volume (896 × 414, 256 cores), um módulo por
 * tela, que só chega quando a tela abre. Enquanto não chega, fica o fundo de sempre (o CSS). Versão
 * 2.49: as lojas (a faixa do balcão vem à parte, por cima de quem atende) e o porão do Seu Tião, no
 * palco deitado (1096 × 626: os 1000 × 450 do palco e a sobra); depois, os das outras telas.
 */
const LOADERS = {
  map: () => import('./stages/map.js'),
  shop: () => import('./stages/shop.js'),
  shopFront: () => import('./stages/shopFront.js'),
  black: () => import('./stages/black.js'),
  blackFront: () => import('./stages/blackFront.js'),
  tiao: () => import('./stages/tiao.js'),
  title: () => import('./stages/title.js'),
  titleFront: () => import('./stages/titleFront.js'),
  // versão 2.50: o Balcão de Maletas, o beco dos imprevistos, a calçada da mesa online e o fim da run
  counter: () => import('./stages/counter.js'),
  alley: () => import('./stages/alley.js'),
  street: () => import('./stages/street.js'),
  end: () => import('./stages/end.js'),
  endFront: () => import('./stages/endFront.js'),
  room: () => import('./stages/room.js'),
  // as maletas em volume (o mapa das peças, não uma URL só)
  cases: () => import('./caseVolumePx.js').then((m) => ({ default: m.CASE_PX_VOL })),
};

import { decodeSwayLayers } from './roomSway.js';

const ready = new Map();
/** Versão 4.1: as peças que mexem por cima de cada fundo (pela URL do fundo). */
const swayByUrl = new Map();
const pending = new Map();
const listeners = new Set();

export const hasNovoBack = (name) => Object.prototype.hasOwnProperty.call(LOADERS, name);
/** O fundo (data URL; nas maletas, o mapa das peças), se já chegou. */
export const novoBack = (name) => ready.get(name) ?? null;

/** Traz o fundo (uma vez só); resolve com a URL, ou null se não deu. */
export function loadNovoBack(name) {
  if (!hasNovoBack(name)) return Promise.resolve(null);
  if (ready.has(name)) return Promise.resolve(ready.get(name));
  let p = pending.get(name);
  if (!p) {
    p = LOADERS[name]()
      .then((m) =>
        decodeSwayLayers(m).then((layers) => {
          if (layers && typeof m.default === 'string') swayByUrl.set(m.default, layers);
          return m;
        }),
      )
      .then((m) => {
        ready.set(name, m.default);
        pending.delete(name);
        for (const fn of listeners) fn(name);
        return m.default;
      })
      .catch(() => {
        pending.delete(name);
        return null;
      });
    pending.set(name, p);
  }
  return p;
}

/** Versão 4.1: as peças que mexem por cima do fundo `url` (ou null). */
export const novoSway = (url) => swayByUrl.get(url) ?? null;

/** Avisa quando um fundo chega (devolve o desligar). */
export function subscribeNovoBack(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
