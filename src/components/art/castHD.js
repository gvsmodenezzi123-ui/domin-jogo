/**
 * Versão 2.46: os personagens em volume. Cada um foi modelado em 3D (a mesma cabeça de frente e de
 * perfil, o corpo, a roupa, o objeto e as mãos dos emotes), iluminado e passado para pixel art fora
 * do jogo (tools/volume); aqui ficam só os quadros prontos, em dois pedaços por personagem
 * (art/cast/<chave>.js: o parado e os humores; <chave>.g.js: os emotes), carregados em segundo
 * plano na abertura (`preloadCast`). Enquanto um não chega, o desenho antigo dele segue valendo
 * (sem os emotes, o rosto do emote sem o braço).
 *
 * Cada quadro: paleta RGBA + RLE em base64. O parado é inteiro; os humores, a boca falando e os
 * emotes são recortes por cima dele (o índice 1 da paleta quer dizer "fica o de baixo"). Cada emote
 * tem os quadros do gesto (`frontG`/`sideG`) e os dois do braço subindo (`frontR`/`sideR`), que
 * descem pelo caminho de volta.
 * De frente: 176×168 (o busto 88×84 em dobro). Sentado de lado: 240×328 (120×164 em dobro),
 * em camadas: a cadeira (a mesma para todos), as pernas e o corpo de cima.
 */
import { NPC_PORTRAITS, PORTRAITS } from './portraitSpecs.js';

const LOADERS = {
  tioZe: () => import('./cast/tioZe.js'),
  tonho: () => import('./cast/tonho.js'),
  baiano: () => import('./cast/baiano.js'),
  valdir: () => import('./cast/valdir.js'),
  neide: () => import('./cast/neide.js'),
  arlindo: () => import('./cast/arlindo.js'),
  marcao: () => import('./cast/marcao.js'),
  serginho: () => import('./cast/serginho.js'),
  cida: () => import('./cast/cida.js'),
  paulinho: () => import('./cast/paulinho.js'),
  tiao: () => import('./cast/tiao.js'),
  beto: () => import('./cast/beto.js'),
  carlinhos: () => import('./cast/carlinhos.js'),
  bigode: () => import('./cast/bigode.js'),
  sofia: () => import('./cast/sofia.js'),
  fausto: () => import('./cast/fausto.js'),
  alemao: () => import('./cast/alemao.js'),
  comendador: () => import('./cast/comendador.js'),
  donoDaNoite: () => import('./cast/donoDaNoite.js'),
  // versão 1.0.2: a forma verdadeira do Dono
  donoDemonio: () => import('./cast/donoDemonio.js'),
  voJuca: () => import('./cast/voJuca.js'),
  juvenal: () => import('./cast/juvenal.js'),
  zeca: () => import('./cast/zeca.js'),
  genesio: () => import('./cast/genesio.js'),
  marquinhos: () => import('./cast/marquinhos.js'),
  nelsinho: () => import('./cast/nelsinho.js'),
  soro: () => import('./cast/soro.js'),
  brandao: () => import('./cast/brandao.js'),
  geraldo: () => import('./cast/geraldo.js'),
  odete: () => import('./cast/odete.js'),
  valtinhoRenegado: () => import('./cast/valtinhoRenegado.js'),
  valtinho: () => import('./cast/valtinho.js'),
  seuTiao: () => import('./cast/seuTiao.js'),
  corvo: () => import('./cast/corvo.js'),
  chairs: () => import('./cast/chairs.js'),
};
/** Os emotes de cada um (o grosso dos quadros), num pedaço à parte: só aparecem na roda. */
const MOTION = {
  tioZe: () => import('./cast/tioZe.g.js'),
  tonho: () => import('./cast/tonho.g.js'),
  baiano: () => import('./cast/baiano.g.js'),
  valdir: () => import('./cast/valdir.g.js'),
  neide: () => import('./cast/neide.g.js'),
  arlindo: () => import('./cast/arlindo.g.js'),
  marcao: () => import('./cast/marcao.g.js'),
  serginho: () => import('./cast/serginho.g.js'),
  cida: () => import('./cast/cida.g.js'),
  paulinho: () => import('./cast/paulinho.g.js'),
  tiao: () => import('./cast/tiao.g.js'),
  beto: () => import('./cast/beto.g.js'),
  carlinhos: () => import('./cast/carlinhos.g.js'),
  bigode: () => import('./cast/bigode.g.js'),
  sofia: () => import('./cast/sofia.g.js'),
  fausto: () => import('./cast/fausto.g.js'),
  alemao: () => import('./cast/alemao.g.js'),
  comendador: () => import('./cast/comendador.g.js'),
  donoDaNoite: () => import('./cast/donoDaNoite.g.js'),
  donoDemonio: () => import('./cast/donoDemonio.g.js'),
  voJuca: () => import('./cast/voJuca.g.js'),
  juvenal: () => import('./cast/juvenal.g.js'),
  zeca: () => import('./cast/zeca.g.js'),
  genesio: () => import('./cast/genesio.g.js'),
  marquinhos: () => import('./cast/marquinhos.g.js'),
  nelsinho: () => import('./cast/nelsinho.g.js'),
  soro: () => import('./cast/soro.g.js'),
  brandao: () => import('./cast/brandao.g.js'),
  geraldo: () => import('./cast/geraldo.g.js'),
  odete: () => import('./cast/odete.g.js'),
  valtinhoRenegado: () => import('./cast/valtinhoRenegado.g.js'),
  valtinho: () => import('./cast/valtinho.g.js'),
  seuTiao: () => import('./cast/seuTiao.g.js'),
  corvo: () => import('./cast/corvo.g.js'),
};

/** Quem é quem: a ficha → a chave. */
const KEY_OF = new Map(Object.entries({ ...PORTRAITS, ...NPC_PORTRAITS }).map(([k, s]) => [s, k]));
export const castKeyOf = (spec) => KEY_OF.get(spec) ?? null;

const DATA = new Map();
let version = 0;
const subs = new Set();
export const castVersion = () => version;
export function subscribeCast(fn) {
  subs.add(fn);
  return () => subs.delete(fn);
}
let started = null;
let bumpTimer = null;
/** Avisa quem desenha que chegaram quadros novos (junta as chegadas de um quinto de segundo). */
function bump() {
  if (bumpTimer) return;
  bumpTimer = setTimeout(() => {
    bumpTimer = null;
    version += 1;
    for (const fn of subs) fn();
  }, 200);
}
/**
 * Versão 4.1: a carga sob demanda. Antes a abertura baixava os quadros de todos (~9,5 MB, 33
 * personagens e os emotes deles), mesmo de quem nem ia aparecer. Agora a abertura baixa só as
 * cadeiras; cada personagem chega quando alguém pede por ele (`castOf`/`castPending` na hora de
 * desenhar, ou `warmCast` antes), e os emotes dele logo depois, com o aparelho folgado.
 */
const asked = new Map();
const idle = (fn) => {
  const ric = globalThis.requestIdleCallback;
  if (typeof ric === 'function') ric(fn, { timeout: 1500 });
  else setTimeout(fn, 300);
};
function need(k) {
  if (!started || asked.has(k) || !(k in LOADERS)) return;
  const job = LOADERS[k]()
    .then((m) => {
      DATA.set(k, { ...(DATA.get(k) ?? {}), ...m.default });
      bump();
      // os emotes (o grosso) vêm depois, sem disputar com a tela
      if (MOTION[k])
        idle(() =>
          MOTION[k]()
            .then((g) => {
              if (DATA.has(k)) Object.assign(DATA.get(k), g.default);
              bump();
            })
            .catch(() => {}),
        );
    })
    .catch(() => {
      // versão 4.1.1: falhou (rede caiu, versão nova no ar): tenta de novo sozinho, e avisa quem
      // desenha para pedir outra vez (antes o personagem ficava em branco até algo redesenhar)
      asked.delete(k);
      setTimeout(() => {
        need(k);
        bump();
      }, 1500);
    });
  asked.set(k, job);
}
export function preloadCast() {
  if (started) return started;
  started = Promise.resolve();
  need('chairs');
  started = asked.get('chairs') ?? started;
  // versão 4.1.1: e o resto do elenco logo depois, aos poucos e sem disputar com a tela (como
  // antes da 4.1, todo mundo chega no começo da sessão; a mesa online nunca espera por ninguém)
  const rest = Object.keys(LOADERS).filter((k) => k !== 'chairs');
  const next = () => {
    const k = rest.shift();
    if (!k) return;
    need(k);
    Promise.resolve(asked.get(k))
      .catch(() => {})
      .then(() => idle(next));
  };
  setTimeout(() => idle(next), 1200);
  return started;
}
/** Tudo de uma vez, com os emotes (os testes e as ferramentas). */
export function loadAllCast() {
  preloadCast();
  const all = Object.keys(LOADERS).map((k) => {
    need(k);
    return asked.get(k);
  });
  return Promise.all(all).then(() =>
    Promise.all(
      Object.entries(MOTION).map(([k, load]) =>
        load()
          .then((g) => {
            if (DATA.has(k)) Object.assign(DATA.get(k), g.default);
          })
          .catch(() => {}),
      ),
    ).then(() => bump()),
  );
}
/** Versão 4.1: pede já os quadros de quem vai aparecer (a mesa que vai abrir, o rival do mapa). */
export function warmCast(keys) {
  for (const k of keys ?? []) need(k);
}
/** Para os testes (e o servidor): põe os dados de um personagem direto. */
export function setCastData(key, data) {
  DATA.set(key, data);
}
/**
 * Versão 4.0: o personagem do criador entra no elenco: a ficha dele passa a ter chave (`key`) e,
 * conforme os quadros ficam prontos (src/character/charRender.js), os dados chegam aqui e quem
 * desenha personagem repinta.
 */
const CUSTOM = new Set();
export function registerCastSpec(key, spec) {
  KEY_OF.set(spec, key);
  CUSTOM.add(key);
}
export function putCastData(key, data) {
  DATA.set(key, data);
  bump();
}
export const hasCastData = (key) => DATA.has(key);
/**
 * Versão 4.1: o personagem que tem quadros em volume mas eles ainda não chegaram. Enquanto isso o
 * jogo não pinta o desenho antigo dele (era o bug dos personagens aparecendo na mesa com as sprites
 * de antes): o lugar fica vazio por um instante e ele aparece já certo.
 */
export function castPending(spec) {
  // (sem a carga começada, como nos testes e nas ferramentas, segue valendo o desenho antigo)
  if (!started) return false;
  const k = castKeyOf(spec);
  if (!k || !(k in LOADERS || CUSTOM.has(k))) return false;
  need(k);
  return !(DATA.has('chairs') && DATA.has(k));
}
/** A carga dos quadros já começou (no jogo; nos testes, não). */
export const castLoading = () => Boolean(started);
/** Uma prancha vazia no tamanho dos quadros (176×168 de frente, 240×328 sentado). */
export const blankBoard = (W, H) => boardOf(W, H, []);

/** Os dados de `spec` (ou null, se ainda não chegaram; sem as cadeiras, também não). */
export function castOf(spec) {
  const k = castKeyOf(spec);
  if (k) need(k);
  return k && DATA.has('chairs') ? (DATA.get(k) ?? null) : null;
}
export function castSpot(spec, name) {
  return castOf(spec)?.spots?.[name] ?? null;
}

// ------------------------------------------------------------------ a decodificação
const bytesOf = (s) => {
  const bin = atob(s);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) u[i] = bin.charCodeAt(i);
  return u;
};
const RAW = new WeakMap();
/** O quadro `f` aberto: os pixels RGBA da região e quais ficam como estavam. */
function decode(f) {
  let r = RAW.get(f);
  if (r) return r;
  const n = f.w * f.h;
  const px = new Uint8ClampedArray(n * 4);
  const keep = new Uint8Array(n);
  if (n) {
    const pal = bytesOf(f.p);
    const rle = bytesOf(f.d);
    let o = 0;
    for (let i = 0; i < rle.length; ) {
      const run = rle[i];
      let idx = rle[i + 1];
      i += 2;
      if (f.i === 2) {
        idx = (idx << 8) | rle[i];
        i += 1;
      }
      const c = idx * 4;
      for (let k = 0; k < run; k += 1) {
        if (idx === 1) keep[o] = 1;
        else if (idx > 1) {
          px[o * 4] = pal[c];
          px[o * 4 + 1] = pal[c + 1];
          px[o * 4 + 2] = pal[c + 2];
          px[o * 4 + 3] = pal[c + 3];
        }
        o += 1;
      }
    }
  }
  r = { x: f.x ?? 0, y: f.y ?? 0, w: f.w, h: f.h, px, keep };
  RAW.set(f, r);
  return r;
}

/** A prancha do quadro: a base inteira com os recortes por cima, espelhada se `flip`. */
function boardOf(W, H, layers, flip = false) {
  const data = new Uint8ClampedArray(W * H * 4);
  for (const f of layers) {
    if (!f) continue;
    const r = decode(f);
    for (let y = 0; y < r.h; y += 1) {
      for (let x = 0; x < r.w; x += 1) {
        const s = y * r.w + x;
        if (r.keep[s]) continue;
        const X = r.x + x;
        const Y = r.y + y;
        if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
        const o = (Y * W + X) * 4;
        if (!r.px[s * 4 + 3] && layers.length > 1 && f === layers[0]) continue;
        data[o] = r.px[s * 4];
        data[o + 1] = r.px[s * 4 + 1];
        data[o + 2] = r.px[s * 4 + 2];
        data[o + 3] = r.px[s * 4 + 3];
      }
    }
  }
  if (flip) {
    for (let y = 0; y < H; y += 1) {
      for (let x = 0; x < W / 2; x += 1) {
        const a = (y * W + x) * 4;
        const b = (y * W + (W - 1 - x)) * 4;
        for (let c = 0; c < 4; c += 1) {
          const t = data[a + c];
          data[a + c] = data[b + c];
          data[b + c] = t;
        }
      }
    }
  }
  const put = (x, y, c, a = 1) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4;
    if (a >= 1 || !data[i + 3]) {
      data[i] = c[0];
      data[i + 1] = c[1];
      data[i + 2] = c[2];
      data[i + 3] = 255;
      return;
    }
    data[i] = Math.round(data[i] + (c[0] - data[i]) * a);
    data[i + 1] = Math.round(data[i + 1] + (c[1] - data[i + 1]) * a);
    data[i + 2] = Math.round(data[i + 2] + (c[2] - data[i + 2]) * a);
  };
  return { w: W, h: H, S: 2, data, put };
}

const FACES = new Set(['blink', 'thinking', 'smug', 'hurt']);
/** O rosto de baixo de cada emote (o recorte do emote só traz o braço; a risada traz o rosto). */
const GESTURE_BASE = { joinha: 'smug', negativo: 'smug', dedo: 'smug', palmas: 'smug' };
/** O nome do quadro do rosto: falando, piscando (e desmaiado), pensando, convencido, apanhando. */
export const faceOf = (mood, speaking) => (speaking && mood !== 'hurt' ? 'talk' : mood === 'out' ? 'blink' : FACES.has(mood) ? mood : 'idle');

/** O recorte do braço do emote: o quadro `frame` do gesto ou, com `raise` (0 ou 1), o da subida. */
function armOf(gestures, raises, gesture, frame, raise) {
  if (raise != null && raises?.[gesture]?.[raise]) return raises[gesture][raise];
  const list = gestures[gesture];
  return list[frame % list.length];
}

/**
 * O busto de frente (176×168) do `data` no humor (ou no emote `gesture`, quadro `frame`; com
 * `raise` 0 ou 1, o braço ainda subindo).
 */
export function castFront(data, mood, speaking, gesture = null, frame = 0, raise = null) {
  const f = data.front;
  if (gesture && data.frontG?.[gesture]) {
    const arm = armOf(data.frontG, data.frontR, gesture, frame, raise);
    const face = GESTURE_BASE[gesture];
    return boardOf(176, 168, face ? [f.idle, f[face], arm] : [f.idle, arm]);
  }
  const face = faceOf(mood, speaking);
  return boardOf(176, 168, face === 'idle' ? [f.idle] : [f.idle, f[face]]);
}

/** De lado, de busto (o recorte de cima do corpo sentado, 176×168), olhando para `facing`. */
export function castProfile(data, mood, speaking, facing = 'right') {
  const s = data.side;
  const face = faceOf(mood, speaking);
  const full = boardOf(240, 328, face === 'idle' ? [s.idle] : [s.idle, s[face]]);
  const out = boardOf(176, 168, []);
  for (let y = 0; y < 168; y += 1) for (let x = 0; x < 176; x += 1) {
    const i = (y * 240 + x) * 4;
    if (!full.data[i + 3]) continue;
    const X = facing === 'left' ? 175 - x : x;
    out.data.set(full.data.subarray(i, i + 4), (y * 176 + X) * 4);
  }
  return out;
}

/**
 * Versão 4.1: o pé do tronco que fica nas pernas. O corpo de cima gira no quadril (respira, se
 * inclina para a mesa, desmaia para trás) e, ao girar, abria um vão entre a barriga e a coxa, onde
 * aparecia o cenário. Aqui sai a faixa de baixo do tronco que é tronco em todos os quadros (o braço
 * apoiado na perna não entra: ele some quando o braço sobe num emote), para a camada das pernas
 * levar junto: girando, o que aparece embaixo é a roupa, não o buraco.
 */
const HIP = new WeakMap();
function hipFill(data) {
  const s = data.side;
  if (!s?.idle || !s.legs || !data.sideG) return null;
  let r = HIP.get(s.idle);
  if (r && r.g === data.sideG) return r.board;
  const W = 240;
  const H = 328;
  const legs = boardOf(W, H, [s.legs]).data;
  let top = H;
  for (let i = 0; i < W * H; i += 1)
    if (legs[i * 4 + 3]) {
      top = Math.floor(i / W);
      break;
    }
  const idle = boardOf(W, H, [s.idle]);
  const keep = new Uint8Array(W * H);
  const y0 = Math.max(0, top - 34);
  for (let i = y0 * W; i < W * H; i += 1) keep[i] = idle.data[i * 4 + 3] ? 1 : 0;
  const frames = [];
  for (const [g, list] of Object.entries(data.sideG)) {
    const face = GESTURE_BASE[g];
    for (const arm of list) frames.push(face ? [s.idle, s[face], arm] : [s.idle, arm]);
    for (const arm of data.sideR?.[g] ?? []) if (arm) frames.push(face ? [s.idle, s[face], arm] : [s.idle, arm]);
  }
  for (const layers of frames) {
    const b = boardOf(W, H, layers).data;
    for (let i = y0 * W; i < W * H; i += 1) if (keep[i] && !b[i * 4 + 3]) keep[i] = 0;
  }
  const board = boardOf(W, H, []);
  for (let i = y0 * W; i < W * H; i += 1) if (keep[i]) board.data.set(idle.data.subarray(i * 4, i * 4 + 4), i * 4);
  HIP.set(s.idle, { g: data.sideG, board });
  return board;
}
/** As pernas com o pé do tronco por cima (`flip`: espelhado). */
function legsBoard(data, flip) {
  const legs = boardOf(240, 328, [data.side.legs]);
  const hip = hipFill(data);
  if (hip) for (let i = 0; i < hip.data.length; i += 4) if (hip.data[i + 3]) legs.data.set(hip.data.subarray(i, i + 4), i);
  if (flip) {
    const d = legs.data;
    for (let y = 0; y < 328; y += 1)
      for (let x = 0; x < 120; x += 1) {
        const a = (y * 240 + x) * 4;
        const b = (y * 240 + (239 - x)) * 4;
        for (let c = 0; c < 4; c += 1) {
          const t = d[a + c];
          d[a + c] = d[b + c];
          d[b + c] = t;
        }
      }
  }
  return legs;
}

/** Sentado de lado (240×328): a camada `part` ('chair', 'legs', 'upper' ou 'all'). */
export function castSeated(data, mood, speaking, facing, chair, part, gesture = null, frame = 0, raise = null) {
  const s = data.side;
  const chairs = DATA.get('chairs');
  const chairF = chairs ? chairs[chair === 'plastico' ? 'plastico' : 'madeira'] : null;
  const face = faceOf(mood, speaking);
  const arm = gesture && data.sideG?.[gesture] ? armOf(data.sideG, data.sideR, gesture, frame, raise) : null;
  const gface = arm ? GESTURE_BASE[gesture] : null;
  const upper = arm ? (gface ? [s.idle, s[gface], arm] : [s.idle, arm]) : face === 'idle' ? [s.idle] : [s.idle, s[face]];
  const flip = facing === 'left';
  if (part === 'chair') return boardOf(240, 328, [chairF], flip);
  if (part === 'legs') return legsBoard(data, flip);
  if (part === 'upper') return boardOf(240, 328, upper, flip);
  const all = boardOf(240, 328, [chairF], flip);
  for (const layer of [legsBoard(data, flip), boardOf(240, 328, upper, flip)]) {
    for (let i = 0; i < layer.data.length; i += 4) if (layer.data[i + 3]) all.data.set(layer.data.subarray(i, i + 4), i);
  }
  return all;
}
