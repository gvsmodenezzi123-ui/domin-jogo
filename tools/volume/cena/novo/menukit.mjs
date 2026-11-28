// node tools/volume/cena/novo/menukit.mjs [pasta] — as peças dos menus em volume (1 pixel da arte
// = 1 px do palco). Versão 2.50:
//   plank-*   as tábuas dos botões (btn-pixel), nas MESMAS medidas e fatias das texturas pintadas
//             (uiPixels.js: 48 × 26, fatias de 8), para o CSS de sempre continuar valendo
//   lousa     o quadro de giz das janelas (pausa, opções, desafios, placar), com a moldura e as
//             cantoneiras de latão (9 fatias, canto de 24)
//   book, page-l, page-r, tab, tab-on, ribbonv   o livro da Coleção (o couro, as folhas, as abas)
//   goldframe, corner-*, knob, sw-on, sw-off, groove   as miudezas das telas (a moldura do item,
//             as cantoneiras, a alça do controle deslizante, as chaves e o trilho)
//   key-*, pip-*, pin   a tecla de dominó (DominoKey) em peças: o corpo em 9 fatias, os pontos e o
//             pino de latão do sulco, que o componente monta no tamanho que for
// Sai em src/components/art/menuVolumePx.js e, se pedir, em <pasta>/*.png.
import { mkdirSync, writeFileSync } from 'node:fs';
import { acc, add, reset } from '../../kit.mjs';
import { encodePNG } from '../../png.mjs';
import { sdRoundBox, sdSphere, smax } from '../../sdf.mjs';
import { renderScene } from '../render.mjs';
import { bayer, pixelPass } from '../pixelpass.mjs';
import { hash2 } from '../decals.mjs';

const DIR = process.argv[2] ? process.argv[2].replace(/\/?$/, '/') : null;
if (DIR) mkdirSync(DIR, { recursive: true });
const MODULE = new URL('../../../../src/components/art/menuVolumePx.js', import.meta.url);

const M = {
  WOOD: 60, HONEY: 61, PAINT: 62, RAW: 63, BRASS: 64, DUSTY: 65, NAIL: 66, FRAME: 67, SLATE: 68,
  LEATHER: 69, PAPER: 70, GOLD: 71, IVORY: 72, EBONY: 73, LACQ: 74, PIP: 75, PIPI: 76, CREAM: 77,
  TAB: 78, POCKET: 79, KNOB_OFF: 80, RIBBON: 81, IRON: 82,
};
const COLORS = {
  [M.WOOD]: ['#8a5428'], [M.HONEY]: ['#a86c32'], [M.PAINT]: ['#a82a1c'], [M.RAW]: ['#c8925a'],
  [M.BRASS]: ['#d8a848', 'metal'], [M.DUSTY]: ['#56483a'], [M.NAIL]: ['#a8a49a', 'metal'], [M.FRAME]: ['#7a4822'],
  [M.SLATE]: ['#252e29'], [M.LEATHER]: ['#8e2218'], [M.PAPER]: ['#f2d8a2'], [M.GOLD]: ['#f0a41e', 'metal'],
  [M.IVORY]: ['#f4e6c4'], [M.EBONY]: ['#33281e'], [M.LACQ]: ['#8a2a1c'], [M.PIP]: ['#22160c'], [M.PIPI]: ['#f2e6c8'],
  [M.CREAM]: ['#fbe8bc'], [M.TAB]: ['#6a3418'], [M.POCKET]: ['#24140a'], [M.KNOB_OFF]: ['#7a5a3a'], [M.RIBBON]: ['#a01c18'],
  [M.IRON]: ['#5a5e66', 'metal'],
};
const SPEC = new Set([M.BRASS, M.NAIL, M.GOLD, M.IVORY, M.LACQ, M.IRON, M.PIPI]);

const sprites = {};
const TOPLEFT = (W, H) => [{ p: [W / 2 - 40000, H / 2 - 60000, 70000], c: [1, 0.96, 0.88], k: 0.95, R: 1e9, shadow: true }];
const TOP = (W, H) => [{ p: [W / 2 - 8000, H / 2 - 60000, 70000], c: [1, 0.96, 0.88], k: 0.95, R: 1e9, shadow: true }];

/** Renderiza a peça `name` (W × H) de frente; `shadow`: [dx, dy, alfa] a sombra nos pixels vazios. */
function sprite(name, W, H, scene, o = {}) {
  const cam = o.cam ?? [W / 2, H / 2, 1e5];
  const lights = o.lights ?? TOPLEFT(W, H);
  const emissive = new Set(o.emissive ?? []);
  const R = renderScene({ W, H, scene, cam, lights, amb: o.amb ?? [0.44, 0.42, 0.42], emissive, shadowStart: 0.25, normalOffset: 0.25 }, o.ss ?? 4);
  const ctx = pixelPass(R, {
    W,
    H,
    colors: COLORS,
    emissive,
    dither: new Set(o.dither ?? []),
    smooth: new Set(o.smooth ?? []),
    spec: SPEC,
    flats: new Set(o.flats ?? [M.WOOD, M.HONEY, M.PAINT, M.DUSTY, M.FRAME, M.SLATE, M.LEATHER, M.PAPER, M.CREAM, M.TAB, M.POCKET, M.IVORY, M.EBONY, M.LACQ, M.RIBBON]),
    noEdge: new Set(o.noEdge ?? [M.WOOD, M.HONEY, M.PAINT, M.RAW, M.DUSTY, M.FRAME, M.SLATE, M.LEATHER, M.PAPER, M.CREAM, M.TAB, M.POCKET, M.RIBBON]),
    skyEdge: o.edge ?? true,
    vignette: false,
    decals: o.decals,
    post: o.post,
    ink: o.ink,
  });
  if (o.shadow) {
    const [dx, dy, a] = o.shadow;
    const { img } = ctx;
    const solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && img[(y * W + x) * 4 + 3] === 255;
    const out = [];
    for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) if (!solid(x, y) && solid(x - dx, y - dy)) out.push(y * W + x);
    for (const p of out) {
      img[p * 4] = 14;
      img[p * 4 + 1] = 6;
      img[p * 4 + 2] = 2;
      img[p * 4 + 3] = Math.round(a * 255);
    }
  }
  if (DIR) writeFileSync(DIR + name + '.png', encodePNG(W, H, ctx.img));
  sprites[name] = { w: W, h: H, png: encodePNG(W, H, ctx.img) };
  return ctx;
}

/** Percorre os pixels de `mats` (fn recebe x, y, p, m). */
const each = (c, mats, fn) => {
  const { W, H, mat } = c;
  for (let y = 0; y < H; y += 1)
    for (let x = 0; x < W; x += 1) {
      const p = y * W + x;
      if (mats.includes(mat[p])) fn(x, y, p, mat[p]);
    }
};
const darker = (c, p, k = 1) => c.set(p, c.colorOf(p, c.RAMP[c.mat[p]], c.tone[p] - k));
const lighter = (c, p, k = 1) => c.set(p, c.colorOf(p, c.RAMP[c.mat[p]], c.tone[p] + k));
// a coordenada periódica do miolo de uma 9 fatias (o miolo de `n` px começa em `o`)
const per = (v, o, n) => (((v - o) % n) + n) % n;

// ------------------------------------------------------------------ as tábuas dos botões (48 × 26, fatias de 8)
// o miolo (32 × 10) repete: o veio é periódico de 32 no comprido e de 10 de través
const plankGrain = (mats, amt = 1) => (c) =>
  each(c, mats, (x, y, p) => {
    const u = (per(x, 8, 32) * 2 * Math.PI) / 32;
    const v = (per(y, 8, 10) * 2 * Math.PI) / 10;
    const g = Math.sin(v + Math.sin(u) * 1.3 + Math.sin(2 * u + 1) * 0.5);
    const g2 = Math.sin(2 * v + Math.sin(u + 2) * 0.9 + 0.7);
    if (g > 0.84) darker(c, p, amt);
    else if (g2 > 0.9 && (x + y) % 2 === 0) lighter(c, p);
  });

function plankScene(mat, head = M.NAIL) {
  return (x, y, z) => {
    reset();
    add(sdRoundBox(x, y, z, 24, 11.5, 0, 23.5, 11, 3, 2.6), mat);
    for (const [nx, ny] of [
      [5, 5],
      [43, 5],
      [5, 18],
      [43, 18],
    ])
      add(sdSphere(x, y, z, nx, ny, 3.1, 1.35), head);
    return acc.D;
  };
}
sprite('plank-pinho', 48, 26, plankScene(M.WOOD), { decals: plankGrain([M.WOOD]), shadow: [0, 3, 0.85] });
sprite('plank-play', 48, 26, plankScene(M.HONEY, M.BRASS), { decals: plankGrain([M.HONEY]), shadow: [0, 3, 0.85] });
// a de vermelho: a tinta descascando mostra a madeira crua (as lascas também repetem com o miolo)
sprite('plank-blood', 48, 26, plankScene(M.PAINT), {
  shadow: [0, 3, 0.85],
  decals: (c) => {
    each(c, [M.PAINT], (x, y, p) => {
      const px = per(x, 8, 32);
      const py = per(y, 8, 10);
      const chip = hash2(Math.floor(px / 3) + 7, py + 3) > 0.955 || (y < 4 && hash2(Math.floor(px / 4), 11) > 0.8);
      if (chip) {
        c.set(p, c.colorOf(p, c.RAMP[M.RAW], c.tone[p]));
        const q = p + c.W;
        if (y + 1 < c.H && c.mat[q] === M.PAINT) darker(c, q, 1);
      }
    });
  },
});
// a de latão: a chapa com o filete gravado por dentro e os parafusos
sprite('plank-brass', 48, 26, (x, y, z) => {
  reset();
  const plate = sdRoundBox(x, y, z, 24, 11.5, 0, 23.5, 11, 3, 2.2);
  const ring = Math.max(Math.abs(Math.max(Math.abs(x - 24) - 19.5, Math.abs(y - 11.5) - 7.5)) - 0.55, -(z - 2.5));
  add(smax(plate, -ring, 0.3), M.BRASS);
  for (const [nx, ny] of [
    [4.5, 4.5],
    [43.5, 4.5],
    [4.5, 18.5],
    [43.5, 18.5],
  ])
    add(sdSphere(x, y, z, nx, ny, 2.6, 1.25), M.NAIL);
  return acc.D;
}, { shadow: [0, 3, 0.85], ink: [58, 36, 8] });
// a apagada: a madeira escura e empoeirada
sprite('plank-off', 48, 26, plankScene(M.DUSTY), {
  shadow: [0, 2, 0.7],
  decals: (c) => {
    plankGrain([M.DUSTY])(c);
    each(c, [M.DUSTY], (x, y, p) => {
      if (hash2(per(x, 8, 32), per(y, 8, 10) + 40) > 0.88) lighter(c, p, 2);
    });
  },
});

// ------------------------------------------------------------------ a lousa (72 × 72, fatias de 24)
// a moldura de 12 com as quinas em meia-esquadria, a ardósia 4 abaixo (a moldura faz sombra nela)
// e as cantoneiras de latão; o miolo (24 × 24) repete
sprite('lousa', 72, 72, (x, y, z) => {
  reset();
  const outer = sdRoundBox(x, y, z, 36, 36, 0, 35.5, 35.5, 3.2, 2);
  const hole = Math.max(Math.abs(x - 36) - 24, Math.abs(y - 36) - 24);
  add(smax(outer, -hole, 0.8), M.FRAME);
  add(Math.max(z + 1.2, Math.abs(x - 36) - 26, Math.abs(y - 36) - 26), M.SLATE);
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      const cx = 36 + sx * 33.6;
      const cy = 36 + sy * 33.6;
      const armA = sdRoundBox(x, y, z, cx - sx * 6.6, cy, 3.6, 6.6, 1.7, 0.6, 0.5);
      const armB = sdRoundBox(x, y, z, cx, cy - sy * 6.6, 3.6, 1.7, 6.6, 0.6, 0.5);
      add(Math.min(armA, armB), M.BRASS);
      add(sdSphere(x, y, z, cx - sx * 9.5, cy, 4.1, 0.95), M.NAIL);
      add(sdSphere(x, y, z, cx, cy - sy * 9.5, 4.1, 0.95), M.NAIL);
    }
  return acc.D;
}, {
  lights: [{ p: [36 - 40000, 36 - 60000, 70000], c: [1, 0.95, 0.86], k: 0.62, R: 1e9, shadow: true }],
  amb: [0.3, 0.3, 0.3],
  shadow: [0, 3, 0.7],
  noEdge: [M.FRAME, M.SLATE],
  decals: (c) => {
    each(c, [M.FRAME], (x, y, p) => {
      const dx = Math.min(x, 71 - x);
      const dy = Math.min(y, 71 - y);
      if (Math.abs(dx - dy) < 0.6 && dx < 13) {
        darker(c, p, 2);
        return;
      }
      // o veio corre no comprido de cada sarrafo (periódico de 24 no miolo)
      const along = dy < dx ? per(x, 24, 24) : per(y, 24, 24);
      const across = dy < dx ? y : x;
      const g = Math.sin((across * 2 * Math.PI) / 6 + Math.sin((along * 2 * Math.PI) / 24) * 1.4 + Math.sin((along * 4 * Math.PI) / 24 + 1) * 0.4);
      if (g > 0.82) darker(c, p);
      else if (g < -0.93 && (x + y) % 2 === 0) lighter(c, p);
    });
    // o pó de giz na ardósia (periódico de 24, esparso: o miolo repete sem desenhar xadrez)
    each(c, [M.SLATE], (x, y, p) => {
      const h = hash2(per(x, 24, 24), per(y, 24, 24) + 90);
      if (h > 0.965) lighter(c, p, 2);
      else if (h > 0.9) lighter(c, p, 1);
    });
  },
});

// ------------------------------------------------------------------ o livro da Coleção
// a capa de couro vermelho (64 × 64, fatias de 20): o pesponto a 5 da beirada, as quinas de latão
sprite('book', 64, 64, (x, y, z) => {
  reset();
  add(sdRoundBox(x, y, z, 32, 30.5, 0, 31.5, 30, 3, 3.5), M.LEATHER);
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      const cx = 32 + sx * 31.5;
      const cy = 30.5 + sy * 30;
      const u = sx * (x - cx);
      const v = sy * (y - cy);
      const tri = Math.max(u, v, (-12 - u - v) / Math.SQRT2);
      add(Math.max(tri, Math.abs(z - 3.2) - 0.7) - 0.35, M.GOLD);
      add(sdSphere(x, y, z, cx - sx * 3.6, cy - sy * 3.6, 4, 0.9), M.NAIL);
    }
  return acc.D;
}, {
  shadow: [0, 3, 0.85],
  dither: [M.LEATHER],
  ink: [40, 6, 4],
  decals: (c) => {
    each(c, [M.LEATHER], (x, y, p) => {
      // o pesponto (traços de 2, período de 4: o miolo tem 24)
      const ex = Math.min(x, 63 - x);
      const ey = Math.min(y, 60 - y);
      const onX = ex === 5 && ey >= 5;
      const onY = ey === 5 && ex >= 5;
      if ((onX && per(y, 20, 4) < 2) || (onY && per(x, 20, 4) < 2)) {
        c.set(p, [226, 186, 126]);
        return;
      }
      if (onX || onY) {
        darker(c, p, 1);
        return;
      }
      // o grão do couro
      if (hash2(per(x, 20, 24), per(y, 20, 24) + 7) > 0.86) darker(c, p, 1);
    });
  },
});

// as folhas (48 × 54: fatias de 16, o miolo de 16 × 22 com uma pauta): a esquerda desce para a
// lombada à direita; a direita, à esquerda; na beirada de fora, os fios das folhas empilhadas
function pageScene(side) {
  return (x, y, z) => {
    reset();
    const g = side === 'l' ? x - 30 : 18 - x;
    const h = g > 0 ? -((g / 18) ** 2) * 7 : 0;
    add(Math.max((z - h) * 0.75, -z - 9, Math.abs(x - 24) - 24, Math.abs(y - 27) - 27), M.PAPER);
    return acc.D;
  };
}
const pageDecals = (side) => (c) =>
  each(c, [M.PAPER], (x, y, p) => {
    // a sombra da lombada (pontilhada) e a pauta: uma linha azulada a cada 22, só no miolo
    const g = side === 'l' ? x - 30 : 17 - x;
    const k = g > 13 ? 2 : g > 9 ? (bayer(x, y) < (g - 9) / 4 ? 2 : 1) : g > 4 ? (bayer(x, y) < (g - 4) / 5 ? 1 : 0) : 0;
    let t = c.colorOf(p, c.RAMP[M.PAPER], c.tone[p] - k);
    if (y >= 16 && y < 38 && per(y, 16, 22) === 21) t = [t[0] * 0.82, t[1] * 0.86, t[2] * 0.95];
    c.set(p, t);
    // os fios das folhas na beirada de fora
    const out = side === 'l' ? x : 47 - x;
    if (out === 1 || out === 3) darker(c, p, 1);
  });
sprite('page-l', 48, 54, pageScene('l'), { lights: TOP(48, 54), edge: false, decals: pageDecals('l') });
sprite('page-r', 48, 54, pageScene('r'), { lights: TOP(48, 54), edge: false, decals: pageDecals('r') });

// a fita de marcar (10 de largura, repete para baixo)
sprite('ribbonv', 10, 16, (x, y, z) => {
  reset();
  add(Math.max(Math.hypot(x - 5, (z + 2) * 1.6) - 4.6, Math.abs(y - 8) - 9), M.RIBBON);
  return acc.D;
}, { edge: false, smooth: [M.RIBBON] });

// as abas do livro (32 × 30, fatias de 10): a de couro e a escolhida, de papel
function tabScene(mat) {
  return (x, y, z) => {
    reset();
    const body = sdRoundBox(x, y, z, 16, 17, 0, 15.5, 16.5, 2.4, 3.2);
    // o friso em baixo-relevo a 3 da beirada (no couro, o vinco; no papel, a dobra)
    const ring = Math.max(Math.abs(Math.max(Math.abs(x - 16) - 12.5, Math.abs(y - 17) - 14)) - 0.5, -(z - 1.2));
    add(smax(body, -ring, 0.3), mat);
    return acc.D;
  };
}
sprite('tab', 32, 30, tabScene(M.TAB), {
  decals: (c) =>
    each(c, [M.TAB], (x, y, p) => {
      // o pesponto por dentro do vinco
      const ex = Math.min(x, 31 - x);
      const ey = y;
      if ((ex === 5 && ey >= 5 && per(y, 10, 4) < 2) || (ey === 5 && ex >= 5 && per(x, 10, 4) < 2)) c.set(p, [214, 170, 110]);
    }),
});
sprite('tab-on', 32, 30, tabScene(M.CREAM), { ink: [106, 68, 16] });

// o lambe-lambe do imprevisto (64 × 64, fatias de 20): o papel colado no tijolo, a beirada
// rasgada (periódica, para repetir), o grude enrugando e o pingo de cola nos cantos
sprite('poster', 64, 64, (x, y, z) => {
  reset();
  add(sdRoundBox(x, y, z, 32, 30.5, 0, 31, 30, 0.6, 0.6), M.PAPER);
  return acc.D;
}, {
  shadow: [1, 3, 0.55],
  edge: false,
  decals: (c) => {
    each(c, [M.PAPER], (x, y, p) => {
      const ex = Math.min(x, 63 - x);
      const ey = Math.min(y, 60 - y);
      // a beirada rasgada: o papel falta aos pedaços (periódico no miolo de 24)
      const bitX = hash2(Math.floor(per(y, 20, 24) / 2), x < 32 ? 3 : 4);
      const bitY = hash2(Math.floor(per(x, 20, 24) / 2), y < 30 ? 5 : 6);
      if ((ex < 3 && ex < bitX * 4) || (ey < 3 && ey < bitY * 4)) {
        c.set(p, [0, 0, 0], 0);
        c.mat[p] = 0;
        return;
      }
      // a beirada do papel (um tom abaixo) e o papel manchado de cola e de chuva
      if (ex < 4 || ey < 4) darker(c, p, 1);
      const u = per(x, 20, 24);
      const v = per(y, 20, 24);
      if (hash2(Math.floor(u / 3), Math.floor(v / 3) + 13) > 0.8 && (x + y) % 2 === 0) darker(c, p, 1);
    });
  },
});

// ------------------------------------------------------------------ as miudezas das telas
// a moldura de ouro do item escolhido (24 × 24, fatias de 8; o meio fica vazio)
sprite('goldframe', 24, 24, (x, y, z) => {
  reset();
  const outer = sdRoundBox(x, y, z, 12, 12, 0, 11.6, 11.6, 2.4, 1.4);
  const hole = Math.max(Math.abs(x - 12) - 6.4, Math.abs(y - 12) - 6.4);
  add(smax(outer, -hole, 1.2), M.GOLD);
  return acc.D;
}, { ink: [58, 30, 6] });

// as cantoneiras de latão (18 × 18), cada uma com a luz certa
for (const [name, sx, sy] of [
  ['corner-tl', 1, 1],
  ['corner-tr', -1, 1],
  ['corner-bl', 1, -1],
  ['corner-br', -1, -1],
]) {
  sprite(name, 18, 18, (x, y, z) => {
    reset();
    const ox = sx > 0 ? 2 : 16;
    const oy = sy > 0 ? 2 : 16;
    const armA = sdRoundBox(x, y, z, ox + sx * 7, oy + sy * 1.7, 0, 7, 1.8, 0.8, 0.5);
    const armB = sdRoundBox(x, y, z, ox + sx * 1.7, oy + sy * 7, 0, 1.8, 7, 0.8, 0.5);
    add(Math.min(armA, armB), M.BRASS);
    add(sdSphere(x, y, z, ox + sx * 10, oy + sy * 1.7, 0.6, 1), M.NAIL);
    add(sdSphere(x, y, z, ox + sx * 1.7, oy + sy * 10, 0.6, 1), M.NAIL);
    return acc.D;
  }, { shadow: [1, 1, 0.6], ink: [58, 30, 6] });
}

// a alça do controle deslizante (14 × 22) e as chaves de ligar (24 × 26)
sprite('knob', 14, 22, (x, y, z) => {
  reset();
  const body = sdRoundBox(x, y, z, 7, 10, 0, 6, 9, 2.6, 2);
  let grip = 1e9;
  for (const gy of [6.5, 10, 13.5]) grip = Math.min(grip, sdRoundBox(x, y, z, 7, gy, 2.8, 3.6, 0.45, 0.6, 0.3));
  add(smax(body, -grip, 0.3), M.GOLD);
  return acc.D;
}, { shadow: [0, 2, 0.8], ink: [58, 30, 6] });
function switchKnob(mat) {
  return (x, y, z) => {
    reset();
    const body = sdRoundBox(x, y, z, 12, 12, 0, 11, 11, 3, 2.4);
    const dent = sdSphere(x, y, z, 12, 12, 9.4, 7.2);
    add(smax(body, -dent, 0.8), mat);
    return acc.D;
  };
}
sprite('sw-on', 24, 26, switchKnob(M.GOLD), { shadow: [0, 2, 0.8], ink: [58, 30, 6] });
sprite('sw-off', 24, 26, switchKnob(M.KNOB_OFF), { shadow: [0, 2, 0.8], dither: [M.KNOB_OFF] });
// o trilho fundo (16 × 12, fatias de 5)
sprite('groove', 16, 12, (x, y, z) => {
  reset();
  const plate = sdRoundBox(x, y, z, 8, 6, -1, 7.8, 5.8, 1.4, 1);
  const hole = sdRoundBox(x, y, z, 8, 6, 0.8, 6.2, 4.2, 2.6, 1.4);
  add(smax(plate, -hole, 1), M.TAB);
  add(sdRoundBox(x, y, z, 8, 6, -2.6, 7, 5, 0.4, 1), M.POCKET);
  return acc.D;
}, { edge: false });

// ------------------------------------------------------------------ a tecla de dominó em peças
// o corpo (48 × 36, fatias: 8 dos lados, 8 em cima, 12 embaixo): a pedra deitada vista um pouco de
// cima (o tampo e a espessura na frente) e a sombra no pano; o miolo é liso (estica na altura)
function keyScene(mat) {
  return (x, y, z) => {
    reset();
    add(sdRoundBox(x, y, z, 24, 16.5, 0, 23.4, 15, 3.4, 4), mat);
    return acc.D;
  };
}
const KEY_CAM = (W, H) => [W / 2, H / 2 + 34000, 1e5];
for (const [tone, mat] of [
  ['ebony', M.EBONY],
  ['ivory', M.IVORY],
  ['blood', M.LACQ],
])
  sprite(`key-${tone}`, 48, 36, keyScene(mat), { cam: KEY_CAM(48, 36), shadow: [1, 3, 0.55], ink: tone === 'ivory' ? [62, 46, 26] : [6, 4, 3] });

// os pontos (6 e 8 de lado): o marfim tem o ponto fundo e escuro; o ébano e a laca, o ponto de
// marfim embutido. A peça leva um pouco do tampo em volta (mesma luz: emenda sem costura).
function pipScene(face, pipMat, s) {
  const c = (s + 4) / 2;
  return (x, y, z) => {
    reset();
    const slab = Math.max(z - 3.4, -z - 3.4);
    const hole = Math.hypot(x - c, y - c) - s / 2;
    if (pipMat === M.PIP) {
      add(smax(slab, -Math.max(hole, -(z - 2.2)), 0.5), face);
      add(Math.max(hole + 0.3, z - 2.4), M.PIP);
    } else {
      add(smax(slab, -Math.max(hole + 0.2, -(z - 2.6)), 0.3), face);
      add(Math.max(Math.hypot(x - c, y - c, (z - 2.2) * 1.8) - s / 2, -(z - 1)), M.PIPI);
    }
    return acc.D;
  };
}
for (const s of [6, 8]) {
  sprite(`pip-ivory-${s}`, s + 4, s + 4, pipScene(M.IVORY, M.PIP, s), { cam: KEY_CAM(s + 4, s + 4), edge: false });
  sprite(`pip-ebony-${s}`, s + 4, s + 4, pipScene(M.EBONY, M.PIPI, s), { cam: KEY_CAM(s + 4, s + 4), edge: false });
  sprite(`pip-blood-${s}`, s + 4, s + 4, pipScene(M.LACQ, M.PIPI, s), { cam: KEY_CAM(s + 4, s + 4), edge: false });
}
// o pino de latão do sulco (8 × 8)
sprite('pin', 8, 8, (x, y, z) => {
  reset();
  add(sdSphere(x, y, z, 4, 3.8, 0, 3.2), M.BRASS);
  return acc.D;
}, { shadow: [0, 1, 0.6], ink: [58, 30, 6] });

// ------------------------------------------------------------------ o pacote para o jogo
let js = '// gerado por tools/volume/cena/novo/menukit.mjs: as peças dos menus em volume (PNG em data URL)\nexport const MENU_PX = {\n';
for (const [name, s] of Object.entries(sprites)) js += `  '${name}': { w: ${s.w}, h: ${s.h}, url: 'data:image/png;base64,${Buffer.from(s.png).toString('base64')}' },\n`;
js += '};\n';
writeFileSync(MODULE, js);
console.log('sprites', Object.keys(sprites).length, 'js', js.length);
