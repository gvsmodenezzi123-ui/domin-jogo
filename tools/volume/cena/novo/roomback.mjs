// O saguão da roda online em volume, visto de cima (LandStage: 1000 × 450 e a sobra de 48 × 88; a
// imagem tem 1096 × 626, 1 pixel = 1 unidade). As medidas da pintura (art/landRoom.js, em dobro):
// o assoalho de tábuas compridas, o tapete gasto, a mesa quadrada de feltro com a beirada de
// madeira debaixo da lâmpada (as quatro cadeiras em volta; os rostos e os nomes vêm por cima, em
// HTML), o cinzeiro e os copos, o engradado de garrafas no canto e, à direita, a mesinha de apoio
// com a folha das REGRAS DA CASA (as regras vêm por cima, na folha) e a caneta largada.
import { add, reset } from '../../kit.mjs';
import { sdCapsule, sdRoundBox, sdSphere, smax } from '../../sdf.mjs';
import { acc, group } from '../common.mjs';
import { hash2 } from '../decals.mjs';
import { bayer } from '../pixelpass.mjs';

export const PAD = { x: 48, y: 88 };
export const W = 1000 + PAD.x * 2;
export const H = 450 + PAD.y * 2;
export const CAM = [W / 2, H / 2, 1e5];

export const S = {
  FLOOR: 60, FLOOR_D: 61, RUG: 62, RUG_B: 63, RUG_G: 64, RAIL: 65, FELT: 66, SEAT: 67, CHAIR: 68, ASH: 69,
  ASH_IN: 70, GLASS: 71, BEER: 72, CRATE: 73, CAP_Y: 74, CAP_R: 75, CAP_W: 76, SIDE: 77, PAPER: 78, PEN: 79, PEN_CAP: 80,
};

const T = { x0: 190, y0: 114, x1: 410, y1: 334 };
const SIDE = { x0: 604, y0: 20, x1: 984, y1: 352 };
const TCX = (T.x0 + T.x1) / 2;
const TCY = (T.y0 + T.y1) / 2;
const st = (x, y) => [x - PAD.x, y - PAD.y];

function floor(X, Y, z) {
  // as tábuas compridas (28 de largura), as emendas desencontradas
  const col = Math.floor(X / 28);
  const lx = ((X % 28) + 28) % 28 - 14;
  add(sdRoundBox(lx, 0, z, 0, 0, -1 + hash2(col, 3) * 0.6, 13.2, 1e4, 1, 0.8), col % 4 === 1 ? S.FLOOR_D : S.FLOOR);
  add(z + 1.6, S.FLOOR_D);
}

function rug(X, Y, z) {
  const dx = Math.abs(X - TCX) / 240;
  const dy = Math.abs(Y - TCY) / 196;
  if (dx > 1 || dy > 1) return;
  const border = dx > 0.9 || dy > 0.88;
  const inner = dx > 0.82 || dy > 0.78;
  add(Math.max(z - 0.6 - (border ? 0.3 : 0), -z - 1), border ? S.RUG_B : inner ? S.RUG_G : S.RUG);
}

function chair(X, Y, z, cx, cy, side) {
  // o assento (com a almofada) e o encosto do lado de fora, mais alto
  add(sdRoundBox(X, Y, z, cx, cy, 30, 26, 26, 4, 3), S.CHAIR);
  add(sdRoundBox(X, Y, z, cx, cy, 35, 19, 19, 2.4, 4), S.SEAT);
  const off = { top: [0, -29], bottom: [0, 29], left: [-29, 0], right: [29, 0] }[side];
  const along = side === 'top' || side === 'bottom';
  add(sdRoundBox(X, Y, z, cx + off[0], cy + off[1], 46, along ? 26 : 4.5, along ? 4.5 : 26, 18, 2), S.CHAIR);
}

function table(X, Y, z) {
  // a beirada de madeira de 14 (mais alta que o feltro) e o feltro
  const outer = sdRoundBox(X, Y, z, TCX, TCY, 58, (T.x1 - T.x0) / 2 + 14, (T.y1 - T.y0) / 2 + 14, 8, 3);
  const hole = Math.max(Math.abs(X - TCX) - (T.x1 - T.x0) / 2, Math.abs(Y - TCY) - (T.y1 - T.y0) / 2);
  add(smax(outer, -hole, 1), S.RAIL);
  add(Math.max(z - 62, Math.abs(X - TCX) - (T.x1 - T.x0) / 2 - 1, Math.abs(Y - TCY) - (T.y1 - T.y0) / 2 - 1), S.FELT);
  // o cinzeiro e os dois copos de chope nos cantos
  const ax = T.x0 + 24;
  const ay = T.y0 + 24;
  const ash = Math.max(Math.hypot(X - ax, Y - ay) - 13, Math.abs(z - 66) - 4);
  const bowl = Math.max(Math.hypot(X - ax, Y - ay) - 9, z - 69);
  add(smax(ash, -bowl, 1), S.ASH);
  add(Math.max(Math.hypot(X - ax, Y - ay) - 9.5, z - 64), S.ASH_IN);
  for (const [gx, gy] of [
    [T.x1 - 24, T.y0 + 24],
    [T.x0 + 28, T.y1 - 24],
  ]) {
    const glass = Math.max(Math.hypot(X - gx, Y - gy) - 11, Math.abs(z - 76) - 14);
    const inside = Math.max(Math.hypot(X - gx, Y - gy) - 9, z - 92);
    add(smax(glass, -inside, 0.8), S.GLASS);
    add(Math.max(Math.hypot(X - gx, Y - gy) - 9.2, z - 86), S.BEER);
  }
}

function crate(X, Y, z) {
  // o engradado de cima: a grade e as tampinhas das garrafas
  const outer = sdRoundBox(X, Y, z, 60, 392, 20, 40, 28, 20, 2);
  const holes = Math.max(Math.abs(((X - 26 + 60) % 12) - 6) - 4.6, Math.abs(((Y - 370 + 60) % 12) - 6) - 4.6, Math.abs(X - 60) - 36, Math.abs(Y - 392) - 24, -(z - 30));
  add(smax(outer, -holes, 0.6), S.CRATE);
  const j = Math.round((X - 32) / 12);
  const k = Math.round((Y - 376) / 12);
  if (j >= 0 && j < 6 && k >= 0 && k < 4 && (k * 6 + j) % 7 !== 3) {
    const cap = [S.CAP_Y, S.CAP_R, S.CAP_W][(k + j) % 3];
    add(Math.max(Math.hypot(X - (32 + j * 12), Y - (376 + k * 12)) - 4.2, Math.abs(z - 34) - 1.2) - 0.3, cap);
  }
}

function side(X, Y, z) {
  // a mesinha de apoio (tábuas de 20 deitadas), a folha das regras e a caneta
  const cx = (SIDE.x0 + SIDE.x1) / 2;
  const cy = (SIDE.y0 + SIDE.y1) / 2;
  const ly = ((((Y - SIDE.y0) % 20) + 20) % 20) - 10;
  const row = Math.floor((Y - SIDE.y0) / 20);
  add(Math.max(sdRoundBox(X, ly, z, cx, 0, 52 + hash2(row, 8) * 0.6, (SIDE.x1 - SIDE.x0) / 2, 9.4, 4, 1.2), Math.abs(Y - cy) - (SIDE.y1 - SIDE.y0) / 2), S.SIDE);
  add(Math.max(z - 56.6, Math.abs(X - cx) - (SIDE.x1 - SIDE.x0) / 2 + 16, Math.abs(Y - cy + 2) - (SIDE.y1 - SIDE.y0) / 2 + 14, -z + 50), S.PAPER);
  add(sdCapsule(X, Y, z, SIDE.x1 - 60, SIDE.y1 - 8, 58.6, SIDE.x1 - 12, SIDE.y1 - 24, 58.6, 2.2), S.PEN);
  add(sdSphere(X, Y, z, SIDE.x1 - 62, SIDE.y1 - 7.4, 58.6, 2), S.PEN_CAP);
}

export function scene(x, y, z) {
  reset();
  const [X, Y] = st(x, y);
  floor(X, Y, z);
  rug(X, Y, z);
  group(X, Y, z, [TCX - 262, TCY - 262, 0, TCX + 262, TCY + 262, 70], (a, b, c) => {
    chair(a, b, c, TCX, T.y1 + 52, 'bottom');
    chair(a, b, c, TCX, T.y0 - 52, 'top');
    chair(a, b, c, T.x0 - 52, TCY, 'left');
    chair(a, b, c, T.x1 + 52, TCY, 'right');
  });
  group(X, Y, z, [T.x0 - 18, T.y0 - 18, 40, T.x1 + 18, T.y1 + 18, 94], table);
  group(X, Y, z, [16, 360, -2, 104, 424, 44], crate);
  group(X, Y, z, [SIDE.x0 - 4, SIDE.y0 - 4, 40, SIDE.x1 + 4, SIDE.y1 + 4, 64], side);
  return acc.D;
}
export const shade = scene;

const L = (x, y, zz) => [x + PAD.x, y + PAD.y, zz];
export const LIGHTS = [
  // a lâmpada em cima da mesa e a luz da janela, do lado das regras
  { p: L(TCX, TCY, 300), c: [1, 0.86, 0.6], k: 1.9, R: 700, shadow: true },
  { p: L(840, 60, 360), c: [1, 0.92, 0.76], k: 0.6, R: 1600, shadow: true },
];
export const AMB = [0.16, 0.15, 0.18];
export const EMISSIVE = new Set();
export const SHADOW_START = 1.2;

const COLORS = {
  [S.FLOOR]: ['#5a3820'], [S.FLOOR_D]: ['#4a2e1a'], [S.RUG]: ['#7a2418'], [S.RUG_B]: ['#3a1410'], [S.RUG_G]: ['#b8902a'],
  [S.RAIL]: ['#7e4c26', 'metal'], [S.FELT]: ['#2e7a46'], [S.SEAT]: ['#6a2a1c'], [S.CHAIR]: ['#7e4c26'], [S.ASH]: ['#5d6a6c', 'metal'],
  [S.ASH_IN]: ['#2a2e2c'], [S.GLASS]: ['#d9c8a0', 'metal'], [S.BEER]: ['#d9a531'], [S.CRATE]: ['#8a5a2a'], [S.CAP_Y]: ['#c9a24a', 'metal'],
  [S.CAP_R]: ['#c42a1e', 'metal'], [S.CAP_W]: ['#d8d2c4', 'metal'], [S.SIDE]: ['#7e4c26'], [S.PAPER]: ['#e8ddc2'], [S.PEN]: ['#1f4fa0', 'metal'],
  [S.PEN_CAP]: ['#d8d2c4', 'metal'],
};

function decals(ctx) {
  const { W: w, H: h, mat, tone, RAMP } = ctx;
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      const p = y * w + x;
      const m = mat[p];
      const [X, Y] = st(x, y);
      if (m === S.FLOOR || m === S.FLOOR_D) {
        // o veio em pé e as emendas das tábuas
        const col = Math.floor(X / 28);
        if ((((Y + col * 53) % 150) + 150) % 150 < 1.2) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] - 2));
        else if (Math.sin(X * 0.9 + Math.sin(Y * 0.03 + col) * 2) > 0.9) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] - 1));
      } else if (m === S.RUG) {
        // o xadrez gasto do miolo do tapete
        if ((Math.floor(X / 12) + Math.floor(Y / 12)) % 2 === 0 && bayer(x, y) < 0.6) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] - 1));
        if (hash2(Math.floor(X / 3), Math.floor(Y / 3)) > 0.93) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] - 1));
      } else if (m === S.FELT) {
        if (hash2(x, y) > 0.9) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] - 1));
      } else if (m === S.PAPER) {
        // a linha vermelha do cabeçalho da folha
        if (Y === SIDE.y0 + 24 || Y === SIDE.y0 + 25) ctx.set(p, [200, 80, 74]);
      } else if (m === S.RAIL || m === S.CHAIR || m === S.SIDE || m === S.CRATE) {
        const g = Math.sin(Y * 0.8 + Math.sin(X * 0.04) * 2 + hash2(Math.floor(Y / 4), 9) * 4);
        if (g > 0.9) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] - 1));
      }
    }
}

export const PIXEL = {
  colors: COLORS,
  dither: new Set([S.RUG, S.RUG_G, S.FLOOR, S.FLOOR_D, S.SEAT]),
  smooth: new Set([S.FELT, S.PAPER]),
  spec: new Set([S.RAIL, S.ASH, S.GLASS, S.CAP_Y, S.CAP_R, S.CAP_W, S.PEN, S.PEN_CAP]),
  flats: new Set([S.FLOOR, S.FLOOR_D, S.RUG, S.RUG_B, S.RUG_G, S.FELT, S.PAPER]),
  noEdge: new Set([S.FLOOR, S.FLOOR_D, S.RUG, S.RUG_G]),
  decals,
  vignette: { cx: TCX + PAD.x, cy: TCY + PAD.y, rx: 760, ry: 470, start: 0.4, k: 1.2, max: 0.6 },
};
