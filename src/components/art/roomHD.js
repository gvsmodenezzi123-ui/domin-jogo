/**
 * Versão 2.47: as salas da mesa deitada em volume. Cada sala foi renderizada fora do jogo
 * (tools/volume/cena: modelada por distância com sinal, iluminada pelas luzes dela e passada para
 * pixel art), com a câmera alta na MESMA perspectiva do tampo (o chão e a mesa ficam paralelos),
 * numa imagem larga de 1040 × 414: a tela de referência (896 × 414) no meio e 72 px de sobra de
 * cada lado. O jogo corta o meio que cabe em cada tela (a altura vai inteira, a sobra dos lados
 * aparece nas telas mais compridas). Nas salas de dia a imagem tem buraco onde é céu ou mar: a
 * camada de trás continua a de landRooms.js, com as nuvens e as cristas andando.
 *
 * Cada sala é um módulo à parte (o PNG em data URL), carregado só quando precisa; enquanto não
 * chega (ou sem Image, nos testes), fica a pintura de sempre (landRooms.js).
 */
import { decodeSwayLayers } from './roomSway.js';

export const HD_W = 1040;
export const HD_H = 414;

const LOADERS = {
  landroom: () => import('./rooms/landroom.js'),
  landsinuca: () => import('./rooms/landsinuca.js'),
  landbicho: () => import('./rooms/landbicho.js'),
  landnoite: () => import('./rooms/landnoite.js'),
  // versão 1.0.2: a sala do Dono quebrada (a forma verdadeira dele)
  landinferno: () => import('./rooms/landinferno.js'),
  landcalcada: () => import('./rooms/landcalcada.js'),
  landpraia: () => import('./rooms/landpraia.js'),
  landpraca: () => import('./rooms/landpraca.js'),
  // versão 4.0: os mapas novos
  landfeira: () => import('./rooms/landfeira.js'),
  landquintal: () => import('./rooms/landquintal.js'),
  landconves: () => import('./rooms/landconves.js'),
  landrodoviaria: () => import('./rooms/landrodoviaria.js'),
  landarraial: () => import('./rooms/landarraial.js'),
};

/** As salas que têm a versão em volume. */
export const HD_ROOM_IDS = Object.freeze(Object.keys(LOADERS));

const ready = new Map();
// versão 4.1: a camada que balança (copas, palmas, bandeirinhas), das salas que têm
const swayReady = new Map();
const pending = new Map();
const listeners = new Set();

export const hasRoomHD = (name) => Object.prototype.hasOwnProperty.call(LOADERS, name);

/** A imagem da sala, se já chegou (senão null). */
export const roomHD = (name) => ready.get(name) ?? null;

function decode(url) {
  return new Promise((resolve, reject) => {
    if (typeof Image === 'undefined') {
      reject(new Error('sem Image'));
      return;
    }
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

/** Traz a sala (uma vez só); resolve com a imagem, ou null se não deu. */
export function loadRoomHD(name) {
  if (!hasRoomHD(name)) return Promise.resolve(null);
  if (ready.has(name)) return Promise.resolve(ready.get(name));
  let p = pending.get(name);
  if (!p) {
    p = LOADERS[name]()
      .then((m) =>
        Promise.all([decode(m.default), decodeSwayLayers(m)]).then(([img, layers]) => {
          if (layers) swayReady.set(name, layers);
          return img;
        }),
      )
      .then((img) => {
        ready.set(name, img);
        pending.delete(name);
        for (const fn of listeners) fn(name);
        return img;
      })
      .catch(() => {
        pending.delete(name);
        return null;
      });
    pending.set(name, p);
  }
  return p;
}

/** Versão 4.1: as peças soltas que mexem na sala ({ top, bottom, flame }: as imagens), ou null. */
export const roomSway = (name) => swayReady.get(name) ?? null;

/** Já vai trazendo a sala (o mapa chama para a mesa do próximo nó). */
export const preloadRoomHD = (name) => {
  if (name) void loadRoomHD(name);
};

/** Avisa quando uma sala chega (devolve o desligar). */
export function subscribeRoomHD(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** O pedaço da imagem que cabe numa caixa de `bw` × `bh` px: [x0, largura], em px da imagem. */
export function roomCrop(bw, bh) {
  const vis = Math.max(1, Math.min(HD_W, Math.round((bw / Math.max(1, bh)) * HD_H)));
  return [Math.round((HD_W - vis) / 2), vis];
}

/**
 * Versão 4.1: a escala do canvas da sala no aparelho. A sala tem 414 px de altura e a tela quase
 * nunca tem 414 × um número inteiro de pixels do aparelho (iPhone 12 a 16: 2,8 a 2,85; SE: 1,6):
 * esticada direto, cada pixel da arte virava 2 ou 3 pixels do aparelho, salteado, e o pontilhado
 * e os azulejos ficavam tortos. Agora a sala é desenhada `n` vezes maior (pixels inteiros, sem
 * borrar) e o navegador só ajusta o resto (de 3 para 2,8: uma fração de pixel na borda de cada um,
 * todos do mesmo tamanho). `exact`: a tela já é um múltiplo inteiro (896 × 414 em 2× e 3×): fica
 * como era, pixel por pixel. `k`: a imagem da sala já vem em k× (o canvas fica em múltiplo dela).
 */
export function roomScale(boxH, k = 1) {
  const dpr = typeof window !== 'undefined' && window.devicePixelRatio > 0 ? window.devicePixelRatio : 1;
  const dev = (Math.max(1, boxH) * dpr) / HD_H;
  // versão 1.1.1: gráficos leves: no máximo 2× (a sala de 3× numa tela densa de Android passava de 3 megapixels)
  const lite = typeof document !== 'undefined' && document.documentElement.classList.contains('gfx-lite');
  const n = Math.min(lite ? Math.max(1, Math.floor(2 / k)) : 4, Math.max(1, Math.round(dev / k))) * k;
  return { n, exact: Math.abs(dev - n) < 0.02 };
}
