// node tools/volume/cena/novo/casekit.mjs [pasta] — as maletas do Balcão em volume, nas MESMAS
// medidas e no mesmo enquadramento das pintadas (art/casePixels.js: 128 × 128, a dobradiça em
// y = 50, a quina da frente em 90 e o pé em 118), para o carrossel e a tampa que gira (CSS)
// continuarem valendo. Cada maleta é uma caixa de verdade vista do alto e da frente (a câmera em
// perspectiva, o tampo fugindo para o fundo):
//   case-<id>   fechada: a casca com a textura (marfim, crocodilo, borracha de pneu, veludo,
//               couro cru), o friso da tampa, os fechos, a alça de couro, as cantoneiras e o emblema
//   lid-<id>    a tampa aberta, de pé (128 × 52): a moldura da casca, o forro, a tira de
//               elástico das fichas, as dobradiças e o que vem preso nela
//   tray-<id>   a base aberta: o forro com o que vem dentro e os fechos soltos
//   chains, lock, lock-open   as correntes e o cadeado das trancadas
//   token-<modo>[-on|-locked] as fichas de dificuldade presas na tampa (26 × 30)
// Sai em src/components/art/caseVolumePx.js (o jogo traz quando o balcão abre) e, se pedir, em
// <pasta>/*.png.
import { mkdirSync, writeFileSync } from 'node:fs';
import { acc, add, reset } from '../../kit.mjs';
import { encodePNG } from '../../png.mjs';
import { sdCapsule, sdEllipsoid, sdRoundBox, sdSphere, smax, smin } from '../../sdf.mjs';
import { renderScene } from '../render.mjs';
import { bayer, pixelPass } from '../pixelpass.mjs';
import { hash2 } from '../decals.mjs';

const DIR = process.argv[2] ? process.argv[2].replace(/\/?$/, '/') : null;
if (DIR) mkdirSync(DIR, { recursive: true });
const MODULE = new URL('../../../../src/components/art/caseVolumePx.js', import.meta.url);

const M = {
  SHELL: 60, TRIM: 61, LINING: 62, HANDLE: 63, BONE: 64, PIP: 65, NOTE: 66, BAND: 67, DIE: 68, BOOK: 69,
  LEAD: 70, STEEL: 71, PATCH: 72, SCREW: 73, CARD: 74, CHIP_R: 75, CHIP_B: 76, CHIP_Y: 77, CHIP_K: 78,
  CANTEEN: 79, JERKY: 80, SAND: 81, PAPER: 82, RED: 83, CHAIN: 84, BRASS: 85, TOKEN: 86, TFRAME: 87, STRAP: 88,
};

const CASES = {
  classica: { shell: '#e8d8b0', trim: ['#d9a531', 'metal'], lining: '#7a1828' },
  bicheiro: { shell: '#36743a', trim: ['#d9a531', 'metal'], lining: '#2a5a2c' },
  borracharia: { shell: '#36393c', trim: ['#a8642e', 'metal'], lining: '#56564c' },
  trapaceiro: { shell: '#6a3296', trim: ['#d9a531', 'metal'], lining: '#22222c' },
  seca: { shell: '#bc8a50', trim: ['#a8a094', 'metal'], lining: '#9a8660' },
};
const BASE_COLORS = {
  [M.HANDLE]: ['#6a3a1a'], [M.BONE]: ['#efe4c4'], [M.PIP]: ['#1a1008'], [M.NOTE]: ['#a8c088'], [M.BAND]: ['#f0e8d0'],
  [M.DIE]: ['#f6f0e0'], [M.BOOK]: ['#8a1e12'], [M.LEAD]: ['#8a9096', 'metal'], [M.STEEL]: ['#9aa2a8', 'metal'],
  [M.PATCH]: ['#c86a2a'], [M.SCREW]: ['#c8a040', 'metal'], [M.CARD]: ['#f6f0e0'], [M.CHIP_R]: ['#b8261c'],
  [M.CHIP_B]: ['#2f5f9a'], [M.CHIP_Y]: ['#e6c34a'], [M.CHIP_K]: ['#2a2a2a'], [M.CANTEEN]: ['#9aa2a8', 'metal'],
  [M.JERKY]: ['#8a2a1a'], [M.SAND]: ['#e8c890'], [M.PAPER]: ['#e8dcb8'], [M.RED]: ['#b8261c'],
  [M.CHAIN]: ['#8a949c', 'metal'], [M.BRASS]: ['#c9962e', 'metal'], [M.STRAP]: ['#2a1a14'],
};
const SPEC = new Set([M.TRIM, M.LEAD, M.STEEL, M.SCREW, M.CANTEEN, M.CHAIN, M.BRASS, M.DIE, M.BONE, M.CARD]);

const sprites = {};

// ------------------------------------------------------------------ a câmera e a caixa
// a maleta deitada no balcão, vista de cima e da frente (40°): u de lado, v da dobradiça para a
// frente, w para cima. A dobradiça (o fundo do tampo) cai em y = 50, a quina da frente em 90 e o
// pé em 118, como na pintada.
const PHI = (40 * Math.PI) / 180;
const CO = Math.cos(PHI);
const SI = Math.sin(PHI);
const D = 62; // a fundura (da dobradiça até a frente)
const HC = 36.5; // a altura da maleta fechada
const HALF_W = 55.5;
const Y0 = 50 + HC * CO + (D / 2) * SI;
const CAM = [64, 76, 900];
/** O ponto da tela (x, y, z) nas coordenadas da maleta (u, v, w). */
const local = (x, y, z) => {
  const dy = y - Y0;
  return [x - 64, dy * SI + z * CO, -dy * CO + z * SI];
};

/** Renderiza `name` (W × H) com a câmera da maleta; `shadow` faz a sombra dura nos pixels vazios. */
function sprite(name, W, H, colors, scene, o = {}) {
  const lights = o.lights ?? [
    { p: [20, -260, 300], c: [1, 0.94, 0.84], k: 1.05, R: 1e9, shadow: true },
    { p: [180, 40, 220], c: [0.9, 0.86, 0.95], k: 0.25, R: 1e9, shadow: false },
  ];
  const R = renderScene({ W, H, scene, cam: o.cam ?? CAM, lights, amb: o.amb ?? [0.36, 0.34, 0.36], emissive: new Set(), shadowStart: 0.4, normalOffset: 0.3 }, o.ss ?? 4);
  const ctx = pixelPass(R, {
    W,
    H,
    colors,
    dither: new Set(o.dither ?? []),
    smooth: new Set(o.smooth ?? [M.SHELL, M.LINING]),
    spec: SPEC,
    flats: new Set(o.flats ?? [M.SHELL, M.LINING]),
    noEdge: new Set(o.noEdge ?? [M.LINING]),
    skyEdge: true,
    vignette: false,
    decals: o.decals,
    ink: o.ink ?? [11, 7, 5],
  });
  if (o.shadow) {
    const { img } = ctx;
    for (let y = 0; y < H; y += 1)
      for (let x = 0; x < W; x += 1) {
        const p = y * W + x;
        if (img[p * 4 + 3]) continue;
        const a = o.shadow(x, y);
        if (a > 0) {
          img[p * 4] = 10;
          img[p * 4 + 1] = 6;
          img[p * 4 + 2] = 4;
          img[p * 4 + 3] = Math.round(a * 255);
        }
      }
  }
  if (DIR) writeFileSync(DIR + name + '.png', encodePNG(W, H, ctx.img));
  sprites[name] = { w: W, h: H, png: encodePNG(W, H, ctx.img) };
  return ctx;
}

const each = (c, mats, fn) => {
  const { W, H, mat } = c;
  for (let y = 0; y < H; y += 1)
    for (let x = 0; x < W; x += 1) {
      const p = y * W + x;
      if (mats.includes(mat[p])) fn(x, y, p);
    }
};
const darker = (c, p, k = 1) => c.set(p, c.colorOf(p, c.RAMP[c.mat[p]], c.tone[p] - k));
const lighter = (c, p, k = 1) => c.set(p, c.colorOf(p, c.RAMP[c.mat[p]], c.tone[p] + k));
const shadowEllipse = (x, y) => {
  const d = Math.hypot((x - 64) / 62, (y - 121) / 7);
  return d < 1 ? 0.5 * (bayer(x, y) < 0.85 - d * 0.5 ? 1 : 0.6) : 0;
};

// a textura de cada casca (em px da tela, como a pintada)
const TEXTURE = {
  classica: (c, x, y, p) => {
    if (Math.sin(y * 0.9 + Math.sin(x * 0.08) * 2) > 0.86) darker(c, p, 1);
  },
  bicheiro: (c, x, y, p) => {
    const row = Math.floor(y / 5);
    const u = ((x + (row % 2) * 3) % 6) - 2.5;
    const v = (y % 5) - 2;
    const d = (u * u) / 7 + (v * v) / 5;
    if (d > 1) darker(c, p, 2);
    else if (v < 0 && Math.abs(u) < 1.5) lighter(c, p, 1);
  },
  borracharia: (c, x, y, p) => {
    const v = (x + Math.abs((y % 10) - 5) * 2) % 12;
    if (v < 2) darker(c, p, 2);
    else if (v === 2) lighter(c, p, 1);
  },
  trapaceiro: (c, x, y, p) => {
    if (Math.sin((x + y) * 0.21) > 0.7 && bayer(x, y) < 0.6) lighter(c, p, 1);
  },
  seca: (c, x, y, p) => {
    const crack = Math.abs(Math.sin(x * 0.37 + Math.sin(y * 0.21) * 3)) < 0.06 || Math.abs(Math.sin(y * 0.43 + x * 0.05)) < 0.05;
    if (crack) darker(c, p, 2);
    else if (hash2(x, y + 7) > 0.9) darker(c, p, 1);
  },
};

// ------------------------------------------------------------------ as peças da caixa
function shellBox(u, v, w, hTop = HC) {
  return sdRoundBox(u, v, w, 0, 0, hTop / 2, HALF_W, D / 2, hTop / 2, 4.5);
}

/** Os fechos (na frente) e a alça de couro com as presilhas. */
function hardware(u, v, w, open) {
  for (const lx of [-32, 32]) {
    // a chapa da base e a lingueta (fechada por cima do friso, ou caída)
    add(sdRoundBox(u, v, w, lx, D / 2 + 0.6, 14, 5.4, 1.2, 5, 1), M.TRIM);
    if (open) add(sdRoundBox(u, v, w, lx, D / 2 + 1.6, 6, 3.6, 1.4, 3.4, 1), M.TRIM);
    else add(sdRoundBox(u, v, w, lx, D / 2 + 1.4, 25, 3.6, 1.4, 6, 1), M.TRIM);
  }
  // a alça: meio aro de couro na frente, preso nas duas presilhas
  for (const lx of [-15, 15]) add(sdRoundBox(u, v, w, lx, D / 2 + 1, 22, 2.6, 1.6, 3, 0.8), M.TRIM);
  const ring = Math.hypot(Math.hypot(u, 22 - w) - 13, v - (D / 2 + 3.4)) - 1.8;
  add(Math.max(ring, w - 22), M.HANDLE);
}

/** As cantoneiras de metal nos quatro cantos de cima. */
function corners(u, v, w, hTop = HC) {
  for (const su of [-1, 1])
    for (const sv of [-1, 1]) {
      const cu = su * (HALF_W - 0.5);
      const cv = sv * (D / 2 - 0.5);
      const d = sdRoundBox(u, v, w, cu - su * 3, cv - sv * 3, hTop - 3, 4.2, 4.2, 4.2, 2.2);
      add(d - 0.4, M.TRIM);
    }
}

// os emblemas no meio do tampo (e o desenho por cima, nos decals)
const EMBLEM = {
  classica: (u, v, w) => {
    add(sdRoundBox(u, v, w, 0, 0, HC + 0.6, 15, 9, 1, 0.8), M.TRIM);
    add(sdRoundBox(u, v, w, 0, 0, HC + 1.4, 11, 5.6, 0.8, 0.8), M.BONE);
  },
  bicheiro: (u, v, w) => add(sdRoundBox(u, v, w, 0, 0, HC + 0.6, 10.5, 10, 1, 0.8), M.TRIM),
  borracharia: (u, v, w) => {
    const r = Math.hypot(u, v * 1);
    add(Math.max(Math.abs(r - 9) - 3.4, Math.abs(w - HC - 1.5) - 1.6) - 0.3, M.CHIP_K);
    add(Math.max(r - 5, Math.abs(w - HC - 1.6) - 1.4) - 0.3, M.TRIM);
  },
  trapaceiro: (u, v, w) => add(sdRoundBox(u, v, w, 0, 0, HC + 0.5, 8.5, 12, 0.6, 0.6), M.CARD),
  seca: () => {},
};

const EMBLEM_DECAL = {
  classica: (c) =>
    each(c, [M.BONE], (x, y, p) => {
      // a plaquinha com a pedra [2|3]
      if (x === 64) darker(c, p, 2);
      for (const [px, py] of [
        [58, 67],
        [62, 71],
        [67, 67],
        [69, 69],
        [71, 71],
      ])
        if (Math.abs(x - px) < 1 && Math.abs(y - py) < 1) c.set(p, [26, 16, 8]);
    }),
  bicheiro: (c) =>
    each(c, [M.TRIM], (x, y, p) => {
      // o "$" em relevo
      const dx = x - 64;
      const dy = y - 69;
      if (Math.abs(dx) > 6 || Math.abs(dy) > 8) return;
      const s = (Math.abs(dy + 5) < 1 && Math.abs(dx) < 4) || (Math.abs(dy) < 1 && Math.abs(dx) < 4) || (Math.abs(dy - 5) < 1 && Math.abs(dx) < 4) || (dx === -4 && dy > -5 && dy < 0) || (dx === 3 && dy > 0 && dy < 5) || (dx === 0 && Math.abs(dy) < 7);
      if (s) c.set(p, [90, 58, 8]);
    }),
  borracharia: () => {},
  trapaceiro: (c) =>
    each(c, [M.CARD], (x, y, p) => {
      // o ás de espadas
      const dx = x - 64;
      const dy = y - 70;
      const spade = (dy >= -4 && dy <= 1 && Math.abs(dx) <= 1 + (dy + 4) * 0.7) || (dy > 1 && dy <= 4 && Math.abs(dx) <= 1);
      if (spade) c.set(p, [16, 16, 24]);
      if ((x === 59 && y === 62) || (x === 69 && y === 78)) c.set(p, [16, 16, 24]);
    }),
  seca: (c) =>
    each(c, [M.SHELL], (x, y, p) => {
      // o sol queimado a ferro
      const r = Math.hypot((x - 64) / 1.35, y - 70);
      const a = Math.atan2(y - 70, (x - 64) / 1.35);
      if (r < 4.2) c.set(p, c.colorOf(p, [[60, 26, 6], [60, 26, 6], [74, 34, 8], [90, 42, 12], [122, 58, 16], [140, 70, 20], [160, 84, 28]], c.tone[p] - 1));
      else if (r < 8.5 && r > 5.5 && Math.abs(Math.sin(a * 6)) > 0.7) c.set(p, [74, 34, 8]);
    }),
};

// ------------------------------------------------------------------ fechada
function closedScene(id) {
  return (x, y, z) => {
    reset();
    const [u, v, w] = local(x, y, z);
    const shell = shellBox(u, v, w);
    // o friso entre a tampa e a base, em volta
    const seam = Math.max(Math.abs(w - 27.4) - 0.7, -(Math.max(Math.abs(u) - HALF_W + 1.2, Math.abs(v) - D / 2 + 1.2)));
    add(smax(shell, -seam, 0.4), M.SHELL);
    corners(u, v, w);
    hardware(u, v, w, false);
    EMBLEM[id](u, v, w);
    return acc.D;
  };
}

// ------------------------------------------------------------------ a bandeja (a base aberta)
function trayContents(id, u, v, w) {
  const fl = HC - 7; // o fundo do forro
  if (id === 'classica') {
    // 14 pedras de osso em pé, em duas fileiras
    for (let r = 0; r < 2; r += 1)
      for (let i = 0; i < 7; i += 1) add(sdRoundBox(u, v, w, -41 + i * 13.6, -12 + r * 22, fl + 5, 5, 2, 5.4, 1.2), M.BONE);
    add(sdRoundBox(u, v, w, 0, 0, fl + 2, 50, 0.8, 2, 0.4), M.LINING);
  } else if (id === 'bicheiro') {
    for (const [cu, cv] of [
      [-34, -12],
      [-10, -14],
      [14, -12],
      [-32, 10],
      [-8, 12],
      [18, 10],
    ]) {
      add(sdRoundBox(u, v, w, cu, cv, fl + 3, 11, 7, 3, 1), M.NOTE);
      add(sdRoundBox(u, v, w, cu, cv, fl + 3.3, 2.2, 7.3, 3.3, 0.5), M.BAND);
    }
    add(sdRoundBox(u, v, w, 38, -12, fl + 4, 4.5, 4.5, 4.5, 1.2), M.DIE);
    add(sdRoundBox(u, v, w, 40, 10, fl + 2, 6.5, 8, 2, 1), M.BOOK);
  } else if (id === 'borracharia') {
    for (let i = 0; i < 4; i += 1) add(sdRoundBox(u, v, w, -40 + (i % 2) * 13, -12 + Math.floor(i / 2) * 18, fl + 4, 5, 3, 4.6, 1.2), M.LEAD);
    add(sdRoundBox(u, v, w, -16, 0, fl + 2, 0.8, 24, 2.4, 0.4), M.LINING);
    // a chave de boca, o remendo e os parafusos
    add(sdCapsule(u, v, w, -6, 14, fl + 1.6, 30, -12, fl + 1.6, 1.8), M.STEEL);
    add(Math.max(Math.abs(Math.hypot(u - 32, v + 14) - 3.6) - 1.4, Math.abs(w - fl - 1.6) - 1.2), M.STEEL);
    add(sdEllipsoid(u, v, w, 18, 10, fl + 1, 7, 5, 1.4), M.CHIP_K);
    add(sdEllipsoid(u, v, w, 18, 9.6, fl + 1.8, 5, 3.4, 1), M.PATCH);
    for (const [cu, cv] of [
      [-2, -12],
      [4, -6],
      [10, -14],
      [40, 12],
    ])
      add(sdCapsule(u, v, w, cu, cv, fl + 1, cu + 2.6, cv, fl + 1, 1), M.SCREW);
  } else if (id === 'trapaceiro') {
    // as cartas em leque (uma de cada cor de verso, para o contorno separar) e o ás por cima
    for (let i = 0; i < 5; i += 1) {
      const a = (i - 2) * 0.22;
      const cu = -26 + i * 7;
      const cv = -2 + Math.abs(i - 2) * 1.5;
      const ru = (u - cu) * Math.cos(a) + (v - cv) * Math.sin(a);
      const rv = -(u - cu) * Math.sin(a) + (v - cv) * Math.cos(a);
      add(sdRoundBox(ru, rv, w, 0, 0, fl + 1 + i * 1.4, 6.5, 10, 0.5, 0.8), i % 2 ? M.CARD : M.PAPER);
    }
    add(sdRoundBox(u, v, w, 6, 2, fl + 9, 6.5, 10, 0.5, 0.8), M.CARD);
    for (const [cu, cv, m] of [
      [24, -12, M.CHIP_R],
      [34, -6, M.CHIP_B],
      [26, 6, M.CHIP_Y],
      [38, 12, M.CHIP_K],
    ])
      add(Math.max(Math.hypot(u - cu, v - cv) - 6, Math.abs(w - fl - 1.6) - 1.4) - 0.2, m);
  } else if (id === 'seca') {
    add(sdEllipsoid(u, v, w, -28, 0, fl + 4, 13, 11, 4.5), M.CANTEEN);
    add(sdRoundBox(u, v, w, -28, -12, fl + 6, 2.4, 2, 2, 0.6), M.CHIP_K);
    add(sdCapsule(u, v, w, -42, -8, fl + 7, -14, -8, fl + 7, 0.9), M.HANDLE);
    add(sdRoundBox(u, v, w, 6, -12, fl + 2, 11, 5, 2, 1), M.JERKY);
    for (let i = 0; i < 3; i += 1) add(sdRoundBox(u, v, w, -2 + i * 13, 8, fl + 4, 5, 2, 5.4, 1.2), M.BONE);
    // a areia no fundo: montinhos espalhados
    for (const [cu, cv, r] of [
      [-40, 18, 5],
      [-14, 20, 4],
      [10, 21, 6],
      [34, 18, 4],
      [44, 4, 3],
    ])
      add(sdEllipsoid(u, v, w, cu, cv, fl, r * 1.6, r, 1.4), M.SAND);
  }
}

function trayScene(id) {
  return (x, y, z) => {
    reset();
    const [u, v, w] = local(x, y, z);
    const shell = shellBox(u, v, w);
    // o oco da base (as paredes de 4 e o fundo forrado)
    const hollow = sdRoundBox(u, v, w, 0, 0, HC, HALF_W - 4, D / 2 - 4, 7, 2);
    add(smax(shell, -hollow, 0.8), M.SHELL);
    add(Math.max(w - (HC - 6.4), Math.abs(u) - (HALF_W - 3), Math.abs(v) - (D / 2 - 3), 4 - w), M.LINING);
    hardware(u, v, w, true);
    trayContents(id, u, v, w);
    return acc.D;
  };
}

const TRAY_DECAL = {
  classica: (c) =>
    each(c, [M.BONE], (x, y, p) => {
      // os pontos das pedrinhas (um padrão que repete: cada pedra mostra dois números)
      const col = Math.round((x - 23) / 13);
      const cx = 23 + col * 13;
      const rowTop = y < 70 ? 55 : 72;
      const dy = y - rowTop;
      const n = (((col * 3 + (y < 70 ? 1 : 2)) % 4) + 4) % 4;
      const m2 = (((col + (y < 70 ? 2 : 3)) % 4) + 4) % 4;
      const hit = (px, py) => Math.abs(x - px) < 1 && Math.abs(y - py) < 1;
      const dots = { 0: [], 1: [[0, 0]], 2: [[-2, -2], [2, 2]], 3: [[-2, -2], [0, 0], [2, 2]] };
      for (const [ox, oy] of dots[n]) if (hit(cx + ox, rowTop + 3 + oy)) c.set(p, [26, 16, 8]);
      for (const [ox, oy] of dots[m2]) if (hit(cx + ox, rowTop + 10 + oy)) c.set(p, [26, 16, 8]);
      if (Math.abs(dy - 6.5) < 0.5 && Math.abs(x - cx) < 4) darker(c, p, 2);
    }),
  bicheiro: (c) =>
    each(c, [M.DIE], (x, y, p) => {
      if (hash2(x, y) > 0.82) c.set(p, [184, 38, 28]);
    }),
};

// ------------------------------------------------------------------ a tampa aberta (de pé)
function lidExtra(id, u, v, w, face) {
  // o que vem preso no forro (no plano da tampa: s de lado, t de baixo para cima)
  const s = u;
  const t = w - HC;
  if (id === 'bicheiro') add(Math.max(Math.abs(s + 23) - 13, Math.abs(t - 22) - 8, Math.abs(v - face) - 0.5) - 0.2, M.PAPER);
  if (id === 'trapaceiro') {
    add(Math.max(Math.abs(s - 23) - 13, Math.abs(t - 22) - 7, Math.abs(v - face) - 0.6) - 0.2, M.CHIP_K);
    add(Math.max(Math.abs(s - 19) - 3.5, Math.abs(t - 24) - 5.5, Math.abs(v - face - 0.8) - 0.4), M.CARD);
  }
  if (id === 'borracharia') add(Math.max(Math.abs(s - 22) - 10, Math.abs(t - 22) - 8, Math.abs(v - face) - 0.5) - 0.2, M.PAPER);
  if (id === 'seca') add(Math.max(Math.abs(s + 22) - 7, Math.abs(t - 24) - 5, Math.abs(v - face) - 0.5) - 0.3, M.SAND);
}

function lidScene(id) {
  return (x, y, z) => {
    reset();
    const [u, v, w] = local(x, y, z);
    // a tampa de pé em cima da dobradiça: a casca (8 de espessura), o forro rebaixado na frente
    const back = -D / 2;
    const slab = sdRoundBox(u, v, w, 0, back - 4, HC + D / 2, HALF_W - 1, 4, D / 2, 3.5);
    const well = sdRoundBox(u, v, w, 0, back + 1, HC + D / 2, HALF_W - 6, 3, D / 2 - 5, 2);
    add(smax(slab, -well, 0.8), M.SHELL);
    const face = back - 1.6;
    add(Math.max(v - face, face - 5 - v, Math.abs(u) - (HALF_W - 5), Math.abs(w - HC - D / 2) - (D / 2 - 4)), M.LINING);
    // a tira de elástico das fichas, atravessada, e as dobradiças embaixo
    add(Math.max(Math.abs(u) - (HALF_W - 9), Math.abs(w - (HC + D - 22)) - 2, Math.abs(v - face - 0.4) - 0.8), M.STRAP);
    for (const hx of [-28, 28]) add(sdRoundBox(u, v, w, hx, back - 0.5, HC + 1, 5, 2, 3, 1), M.TRIM);
    lidExtra(id, u, v, w, face);
    return acc.D;
  };
}

const LID_DECAL = {
  bicheiro: (c) =>
    each(c, [M.PAPER], (x, y, p) => {
      if (y % 3 === 0) darker(c, p, 2);
    }),
  borracharia: (c) =>
    each(c, [M.PAPER], (x, y, p) => {
      if (y < 30) c.set(p, c.colorOf(p, c.RAMP[M.RED], c.tone[p]));
      else if (y % 3 === 0 && x % 4 < 2) darker(c, p, 2);
    }),
};

// ------------------------------------------------------------------ as cinco maletas
for (const [id, P] of Object.entries(CASES)) {
  const colors = { ...BASE_COLORS, [M.SHELL]: [P.shell], [M.TRIM]: P.trim, [M.LINING]: [P.lining] };
  const tex = (c) => each(c, [M.SHELL], (x, y, p) => TEXTURE[id](c, x, y, p));
  sprite(`case-${id}`, 128, 128, colors, closedScene(id), {
    shadow: shadowEllipse,
    decals: (c) => {
      tex(c);
      EMBLEM_DECAL[id](c);
    },
  });
  sprite(`tray-${id}`, 128, 128, colors, trayScene(id), {
    shadow: shadowEllipse,
    decals: (c) => {
      tex(c);
      TRAY_DECAL[id]?.(c);
    },
  });
  sprite(`lid-${id}`, 128, 52, colors, lidScene(id), {
    decals: (c) => {
      tex(c);
      LID_DECAL[id]?.(c);
    },
  });
}

// ------------------------------------------------------------------ as correntes e o cadeado
const PLAIN = { ...BASE_COLORS, [M.SHELL]: ['#808080'], [M.TRIM]: ['#d9a531', 'metal'], [M.LINING]: ['#404040'] };
sprite('chains', 128, 128, PLAIN, (x, y, z) => {
  reset();
  for (const [x0, y0, x1, y1] of [
    [6, 46, 122, 116],
    [122, 46, 6, 116],
  ]) {
    const n = 22;
    // o elo mais perto do ponto (os elos alternam: um deitado, um de pé)
    const t0 = ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2);
    const k = Math.round(Math.max(0, Math.min(1, t0)) * n);
    for (let i = Math.max(0, k - 1); i <= Math.min(n, k + 1); i += 1) {
      const t = i / n;
      const lx = x0 + (x1 - x0) * t;
      const ly = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * 6;
      const lz = 60 + Math.sin(t * Math.PI) * 4;
      const ang = Math.atan2(y1 - y0, x1 - x0);
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const ax = (x - lx) * ca + (y - ly) * sa;
      const ay = -(x - lx) * sa + (y - ly) * ca;
      // o elo: um aro alongado (no plano da tela ou de lado)
      const flat = i % 2 === 0;
      const q = flat ? [ax, ay, z - lz] : [ax, z - lz, ay];
      const ring = Math.hypot(Math.hypot(Math.max(Math.abs(q[0]) - 1.6, 0), q[1]) - 2.2, q[2]) - 0.9;
      add(ring, M.CHAIN);
    }
  }
  return acc.D;
}, { ink: [20, 22, 26] });

function lockScene(open) {
  return (x, y, z) => {
    reset();
    const cx = 64;
    const cy = 86;
    const lift = open ? 7 : 0;
    // a argola de aço e o corpo de latão com o buraco da chave
    const sx = cx + (open ? 3 : 0);
    const arch = Math.hypot(Math.hypot(x - sx, Math.min(0, y - (cy - 4 - lift)) * 1.1) - 8, z - 70) - 1.6;
    add(Math.max(arch, y - (cy + 2)), M.CHAIN);
    const body = sdRoundBox(x, y, z, cx + 0.5, cy + 9, 70, 12, 10.5, 5, 2.4);
    const hole = Math.min(sdCapsule(x, y, z, cx + 0.5, cy + 6, 76, cx + 0.5, cy + 12, 76, 1.4), sdSphere(x, y, z, cx + 0.5, cy + 6, 76, 2.4));
    add(smax(body, -hole, 0.4), M.BRASS);
    for (const [rx, ry] of [
      [cx - 8, cy + 2],
      [cx + 9, cy + 2],
      [cx - 8, cy + 16],
      [cx + 9, cy + 16],
    ])
      add(sdSphere(x, y, z, rx, ry, 75, 1.1), M.BRASS);
    return acc.D;
  };
}
sprite('lock', 128, 128, PLAIN, lockScene(false), { ink: [40, 26, 6] });
sprite('lock-open', 128, 128, PLAIN, lockScene(true), { ink: [40, 26, 6] });

// ------------------------------------------------------------------ as fichas de dificuldade
const TOKENS = {
  normal: { face: '#ece0bc', frame: ['#d9a531', 'metal'], pip: [26, 16, 8] },
  hard: { face: '#33261c', frame: ['#d9a531', 'metal'], pip: [232, 220, 184] },
  inferno: { face: '#c8d0d6', frame: ['#c0302a', 'metal'], pip: [122, 16, 16] },
};
const FRONT_CAM = (W, H) => [W / 2, H / 2, 1e5];
for (const [mode, T] of Object.entries(TOKENS)) {
  const colors = { ...BASE_COLORS, [M.TOKEN]: [T.face, mode === 'inferno' ? 'metal' : 'cloth'], [M.TFRAME]: T.frame };
  for (const state of ['', 'on', 'locked']) {
    sprite(`token-${mode}${state ? `-${state}` : ''}`, 26, 30, colors, (x, y, z) => {
      reset();
      const plate = sdRoundBox(x, y, z, 12, 13.5, 0, 11.4, 13, 2, 2);
      const well = sdRoundBox(x, y, z, 12, 13.5, 2.2, 8.4, 10, 1.2, 1.4);
      add(smax(plate, -well, 0.4), M.TFRAME);
      add(sdRoundBox(x, y, z, 12, 13.5, 0.4, 8.6, 10.2, 1.2, 1.4), M.TOKEN);
      for (const [sx, sy] of [
        [4, 4],
        [20, 4],
        [4, 23],
        [20, 23],
      ])
        add(sdSphere(x, y, z, sx, sy, 2, 0.9), M.TFRAME);
      if (state === 'locked') {
        add(Math.max(Math.abs(Math.hypot(x - 12, Math.min(0, y - 15)) - 3) - 0.7, Math.abs(z - 4) - 0.7), M.CHAIN);
        add(sdRoundBox(x, y, z, 12, 18, 4, 4.4, 3.6, 1.4, 1), M.BRASS);
      }
      return acc.D;
    }, {
      cam: FRONT_CAM(26, 30),
      lights: [{ p: [13 - 40000, 15 - 60000, 70000], c: [1, 0.96, 0.88], k: 0.95, R: 1e9, shadow: true }],
      amb: [0.44, 0.42, 0.42],
      smooth: [],
      flats: [M.TOKEN],
      noEdge: [M.TOKEN],
      shadow: (x, y) => (x >= 2 && y >= 3 && x < 26 && y < 30 ? 0.45 : 0),
      decals: (c) => {
        // a pedrinha [5|3] gravada no meio
        each(c, [M.TOKEN], (x, y, p) => {
          if (y === 13 && x > 7 && x < 17) darker(c, p, 2);
          for (const [px, py] of [
            [9, 7],
            [15, 7],
            [12, 9],
            [9, 11],
            [15, 11],
            [9, 16],
            [12, 18],
            [15, 20],
          ])
            if (x === px && y === py) c.set(p, T.pip);
        });
        if (state === 'locked') for (let p = 0; p < c.W * c.H; p += 1) if (c.mat[p] === M.TOKEN || c.mat[p] === M.TFRAME) c.set(p, c.colorOf(p, c.RAMP[c.mat[p]], c.tone[p] - 2));
        if (state === 'on') {
          // escolhida: o fio de ouro aceso em volta
          for (let y = 0; y < 28; y += 1)
            for (let x = 0; x < 24; x += 1) {
              const p = y * c.W + x;
              if (!c.mat[p]) continue;
              const edge = x === 0 || y === 0 || x === 23 || y === 27 || !c.mat[p - 1] || !c.mat[p + 1] || !c.mat[p - c.W] || !c.mat[p + c.W];
              if (edge) c.set(p, [255, 229, 138]);
            }
        }
      },
    });
  }
}

// ------------------------------------------------------------------ o pacote para o jogo
let js = '// gerado por tools/volume/cena/novo/casekit.mjs: as maletas em volume (PNG em data URL)\nexport const CASE_PX_VOL = {\n';
for (const [name, s] of Object.entries(sprites)) js += `  '${name}': { w: ${s.w}, h: ${s.h}, url: 'data:image/png;base64,${Buffer.from(s.png).toString('base64')}' },\n`;
js += '};\n';
writeFileSync(MODULE, js);
console.log('sprites', Object.keys(sprites).length, 'js', js.length);
