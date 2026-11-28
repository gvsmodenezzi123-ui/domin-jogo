// O fim da run em volume, no palco das telas deitadas (LandStage: 1000 × 450 e a sobra de 48 × 88;
// a imagem tem 1096 × 626, 1 pixel = 1 unidade). As medidas da pintura (art/landEnd.js, em dobro):
// o forro, a parede de reboco, o lambri e o chão de tábua; no meio, a lousa grande da tentativa (o
// HTML escreve nela) com a luminária; à direita, o quadro de letras da Conta do Boteco pendurado na
// corrente, com as canaletas do feltro e as letras que sobraram; à esquerda, o balcãozinho de quem
// acabou com a run (sai também numa faixa à parte, FRONT, que o jogo põe por cima do busto). A
// luz de quem perdeu é fria, com o vermelho do letreiro da rua entrando pela esquerda; a de quem
// ganhou esquenta por cima, no CSS.
import { add, reset } from '../../kit.mjs';
import { sdCapsule, sdRoundBox, sdRoundCone, sdSphere, smax } from '../../sdf.mjs';
import { acc, group } from '../common.mjs';
import { hash2 } from '../decals.mjs';
import { bayer, halo } from '../pixelpass.mjs';

export const PAD = { x: 48, y: 88 };
export const W = 1000 + PAD.x * 2;
export const H = 450 + PAD.y * 2;
export const CAM = [W / 2, H / 2, 1e5];

export const S = {
  CEIL: 60, CEIL_D: 61, PLASTER: 62, BEAM: 63, WAINSCOT: 64, RAIL: 65, FLOOR: 66, FRAME: 67, SLATE: 68,
  CHALK: 69, CHALK_R: 70, LAMP: 71, BULB: 72, FELT: 73, LETTER: 74, LETTER_R: 75, CHAIN: 76, NAIL: 77,
  TOP: 78, FRONT: 79, PANEL: 80, BRASS: 81, TILE: 82, PIP: 83, SPOT: 84, SPOT_L: 85,
};

const WALL_Z = -40;
const RAIL = 262; // o tampo do balcãozinho
const SLATE = { x0: 312, y0: 20, x1: 660, y1: 428 };
const LETTERS = { x0: 680, y0: 28, x1: 984, y1: 428 };
const st = (x, y) => [x - PAD.x, y - PAD.y];

function room(X, Y, z) {
  if (Y < 0) {
    const row = Math.floor((Y + 120) / 12);
    const ly = ((Y + 120) % 12) - 6;
    add(sdRoundBox(0, ly, z, 0, 0, WALL_Z - 1 + hash2(row, 4) * 0.8, 1e4, 5.2, 2, 1.2), row % 3 === 1 ? S.CEIL_D : S.CEIL);
    add(z - (WALL_Z - 2.6), S.CEIL_D);
  } else if (Y < 296) add(z - WALL_Z, S.PLASTER);
  else if (Y < 394) {
    // o lambri: tábuas em pé de 24
    const lx = ((X % 24) + 24) % 24 - 12;
    add(sdRoundBox(lx, Y, z, 0, 345, WALL_Z + 2, 11.2, 50, 2, 1), S.WAINSCOT);
    add(z - (WALL_Z + 0.5), S.WAINSCOT);
  }
  if (Y > -6 && Y < 16) add(sdRoundBox(X, Y, z, 500, 5, WALL_Z + 3, 700, 5, 5, 1.6), S.BEAM);
  if (Y > 286 && Y < 304) add(sdRoundBox(X, Y, z, 500, 295, WALL_Z + 6, 700, 4, 6, 1.4), S.RAIL);
  if (Y >= 390) {
    const zz = WALL_Z + (Y - 392) * 1.1;
    add((z - zz) * 0.6, S.FLOOR);
  }
}

function slate(X, Y, z) {
  const { x0, y0, x1, y1 } = SLATE;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const hw = (x1 - x0) / 2;
  const hh = (y1 - y0) / 2;
  const frame = sdRoundBox(X, Y, z, cx, cy, WALL_Z + 20, hw, hh, 4, 1.6);
  const hole = Math.max(Math.abs(X - cx) - (hw - 8), Math.abs(Y - cy) - (hh - 8));
  add(smax(frame, -hole, 0.6), S.FRAME);
  add(Math.max(z - (WALL_Z + 18), Math.abs(X - cx) - (hw - 6), Math.abs(Y - cy) - (hh - 6), WALL_Z + 14 - z), S.SLATE);
  add(sdRoundBox(X, Y, z, cx, y1 - 11, WALL_Z + 22, hw - 9, 2.2, 5, 1), S.FRAME);
  add(sdCapsule(X, Y, z, x1 - 62, y1 - 14.6, WALL_Z + 24, x1 - 50, y1 - 14.6, WALL_Z + 24, 2), S.CHALK);
  add(sdCapsule(X, Y, z, x0 + 40, y1 - 14.6, WALL_Z + 23, x0 + 48, y1 - 14.6, WALL_Z + 23, 2), S.CHALK_R);
  // a luminária de quadro
  add(sdCapsule(X, Y, z, cx, y0 - 4, WALL_Z + 20, cx, y0 + 4, WALL_Z + 34, 1.6), S.LAMP);
  const shade = sdRoundBox(X, Y, z, cx, y0 + 8, WALL_Z + 36, 36, 4, 6, 3);
  const mouth = sdRoundBox(X, Y, z, cx, y0 + 12, WALL_Z + 36, 33, 3, 4, 2);
  add(smax(shade, -mouth, 0.6), S.LAMP);
  add(sdCapsule(X, Y, z, cx - 30, y0 + 10, WALL_Z + 36, cx + 30, y0 + 10, WALL_Z + 36, 1.6), S.BULB);
}

function letters(X, Y, z) {
  const { x0, y0, x1, y1 } = LETTERS;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const hw = (x1 - x0) / 2;
  const hh = (y1 - y0) / 2;
  // a moldura de 10, o feltro com as canaletas (8 em 8) e as letras que sobraram no pé
  const frame = sdRoundBox(X, Y, z, cx, cy, WALL_Z + 20, hw, hh, 4, 1.6);
  const hole = Math.max(Math.abs(X - cx) - (hw - 10), Math.abs(Y - cy) - (hh - 10));
  add(smax(frame, -hole, 0.6), S.FRAME);
  const ly = (((Y - y0) % 8) + 8) % 8;
  add(Math.max(z - (WALL_Z + 18) + (ly > 5 ? 1.2 : 0), Math.abs(X - cx) - (hw - 8), Math.abs(Y - cy) - (hh - 8), WALL_Z + 14 - z), S.FELT);
  for (let i = 0; i < 3; i += 1) add(sdRoundBox(X, Y, z, x1 - 54 + i * 14, y1 - 22, WALL_Z + 20, 4, 5, 1.2, 0.6), i === 2 ? S.LETTER_R : S.LETTER);
  // a corrente até o prego e a lampadinha de latão
  for (const [ax, bx] of [
    [x0 + 36, cx],
    [x1 - 36, cx],
  ]) {
    const n = 14;
    for (let k = 0; k < n; k += 1) {
      const t = (k + 0.5) / n;
      const lx = ax + (bx - ax) * t;
      const lyy = y0 - 24 * t;
      add(sdRoundBox(X, Y, z, lx, lyy, WALL_Z + 6 + 14 * (1 - t), k % 2 ? 2.6 : 1.2, k % 2 ? 1.2 : 2.6, 0.9, 0.8), S.CHAIN);
    }
  }
  add(sdSphere(X, Y, z, cx, y0 - 26, WALL_Z + 3, 2.6), S.NAIL);
  add(sdCapsule(X, Y, z, cx, y0 - 6, WALL_Z + 20, cx, y0 + 4, WALL_Z + 34, 1.4), S.LAMP);
  const shade = sdRoundBox(X, Y, z, cx, y0 + 6, WALL_Z + 36, 28, 3.4, 5, 2.6);
  const mouth = sdRoundBox(X, Y, z, cx, y0 + 9.4, WALL_Z + 36, 25, 2.6, 3.4, 1.6);
  add(smax(shade, -mouth, 0.6), S.LAMP);
  add(sdCapsule(X, Y, z, cx - 22, y0 + 8, WALL_Z + 36, cx + 22, y0 + 8, WALL_Z + 36, 1.4), S.BULB);
}

function spot(X, Y, z) {
  // o canhão em cima de quem acabou com a run
  const can = sdRoundCone(X, Y, z, 150, -6, WALL_Z + 30, 150, 12, WALL_Z + 30, 8, 12);
  const hollow = sdRoundCone(X, Y, z, 150, -4, WALL_Z + 30, 150, 16, WALL_Z + 30, 6.4, 10.6);
  add(smax(can, -hollow, 0.6), S.SPOT);
  add(sdSphere(X, Y, z, 150, 4, WALL_Z + 30, 5.4), S.SPOT_L);
}

function counter(X, Y, z) {
  // o balcãozinho: o tampo com a quina de latão, as pedras soltas e a frente de almofadas
  add(sdRoundBox(X, Y, z, 120, RAIL + 9, 40, 180, 9, 30, 5), S.TOP);
  add(sdCapsule(X, Y, z, -80, RAIL + 20, 68, 300, RAIL + 20, 68, 2.2), S.BRASS);
  add(sdRoundBox(X, Y, z, 120, (RAIL + 22 + 560) / 2, 32, 180, (560 - RAIL - 22) / 2, 26, 1), S.FRONT);
  for (const px of [12, 80, 148, 216]) {
    const panel = sdRoundBox(X, Y, z, px, RAIL + 80, 59, 28, 56, 2, 2);
    const inner = sdRoundBox(X, Y, z, px, RAIL + 80, 61.6, 22, 50, 1.4, 1.4);
    add(smax(panel, -inner, 0.8), S.PANEL);
  }
  // as pedras soltas no tampo ([6|6] deitada e [1|4] de pé)
  add(sdRoundBox(X, Y, z, 40, RAIL + 4, 52, 13, 4, 7, 1.6), S.TILE);
  add(sdRoundBox(X, Y, z, 78, RAIL + 2, 58, 7, 6, 3, 1.6), S.TILE);
}

export function scene(x, y, z) {
  reset();
  const [X, Y] = st(x, y);
  room(X, Y, z);
  group(X, Y, z, [SLATE.x0 - 4, SLATE.y0 - 10, WALL_Z - 1, SLATE.x1 + 4, SLATE.y1 + 4, WALL_Z + 46], slate);
  group(X, Y, z, [LETTERS.x0 - 4, LETTERS.y0 - 34, WALL_Z - 1, LETTERS.x1 + 4, LETTERS.y1 + 4, WALL_Z + 46], letters);
  group(X, Y, z, [134, -12, WALL_Z + 16, 166, 20, WALL_Z + 44], spot);
  group(X, Y, z, [-80, RAIL - 4, 0, 304, 560, 72], counter);
  return acc.D;
}
export const shade = scene;

const L = (x, y, zz) => [x + PAD.x, y + PAD.y, zz];
export const LIGHTS = [
  // o canhão em cima do rival, as luminárias da lousa e do quadro, e o vermelho da rua à esquerda
  { p: L(150, 8, WALL_Z + 30), c: [1, 0.82, 0.6], k: 2.4, R: 620, shadow: true },
  { p: L((SLATE.x0 + SLATE.x1) / 2, SLATE.y0 + 14, WALL_Z + 38), c: [1, 0.92, 0.76], k: 1.2, R: 460, shadow: true },
  { p: L((LETTERS.x0 + LETTERS.x1) / 2, LETTERS.y0 + 12, WALL_Z + 38), c: [1, 0.9, 0.72], k: 1.05, R: 440, shadow: true },
  { p: L(-80, 80, 60), c: [1, 0.26, 0.26], k: 0.5, R: 700, shadow: false },
];
export const AMB = [0.08, 0.09, 0.13];
export const EMISSIVE = new Set([S.BULB, S.SPOT_L]);
export const SHADOW_START = 1.2;

const COLORS = {
  [S.CEIL]: ['#3a2410'], [S.CEIL_D]: ['#24150a'], [S.PLASTER]: ['#4e6458'], [S.BEAM]: ['#6a3e1e'], [S.WAINSCOT]: ['#603c20'],
  [S.RAIL]: ['#86562f'], [S.FLOOR]: ['#2c1b0d'], [S.FRAME]: ['#7a4a24'], [S.SLATE]: ['#26302b'], [S.CHALK]: ['#efe9da'],
  [S.CHALK_R]: ['#e8a0a0'], [S.LAMP]: ['#c09a3a', 'metal'], [S.BULB]: ['#fff2cc', 'glow'], [S.FELT]: ['#1c1a1c'],
  [S.LETTER]: ['#e8e4da'], [S.LETTER_R]: ['#d84a3a'], [S.CHAIN]: ['#a8a89c', 'metal'], [S.NAIL]: ['#a8a49a', 'metal'],
  [S.TOP]: ['#9a6436', 'metal'], [S.FRONT]: ['#40240f'], [S.PANEL]: ['#6a3e1e'], [S.BRASS]: ['#d9a83a', 'metal'],
  [S.TILE]: ['#f2e8d0'], [S.PIP]: ['#1a1208'], [S.SPOT]: ['#2a2a2a', 'metal'], [S.SPOT_L]: ['#fff4d0', 'glow'],
};

function decals(ctx) {
  const { W: w, H: h, mat, tone, RAMP } = ctx;
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      const p = y * w + x;
      const m = mat[p];
      const [X, Y] = st(x, y);
      if (m === S.PLASTER) {
        if (hash2(Math.floor(X / 3), Math.floor(Y / 3)) > 0.975) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] + 1));
      } else if (m === S.CEIL || m === S.CEIL_D || m === S.BEAM || m === S.FRONT || m === S.PANEL || m === S.RAIL) {
        const g = Math.sin(Y * 0.8 + Math.sin(X * 0.03 + Y * 0.2) * 1.8 + hash2(Math.floor(Y / 5), 3) * 5);
        if (g > 0.9) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] - 1));
      } else if (m === S.WAINSCOT || m === S.FRAME) {
        const g = Math.sin(X * 0.9 + Math.sin(Y * 0.04) * 1.6 + hash2(Math.floor(X / 3), 5) * 4);
        if (g > 0.88) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] - 1));
      } else if (m === S.FLOOR) {
        // as tábuas do chão fugindo para a frente
        // as tábuas do chão, de comprido para o fundo (as emendas desencontradas)
        const row = Math.floor((Y - 392) / 20);
        const seam = (X + (row % 3) * 61) % 150;
        if ((Y - 392) % 20 < 1 || seam < 1) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] - 1));
        else if (Math.sin(X * 0.21 + Math.sin(X * 0.013 + row) * 3 + row * 2.1) > 0.94) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] - 1));
      } else if (m === S.SLATE) {
        const sw = Math.sin(X * 0.035 + Y * 0.012) * Math.sin(Y * 0.05 - X * 0.008);
        if (hash2(Math.floor(X / 2), Math.floor(Y / 2) + 300) > 0.94) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] + 1));
        else if (sw > 0.55 && bayer(x, y) < 0.35) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] + 1));
      } else if (m === S.FELT) {
        if (hash2(Math.floor(X / 2), Math.floor(Y / 2) + 500) > 0.95) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] + 1));
      } else if (m === S.TILE) {
        // os pontos: a [6|6] deitada e a [1|4] de pé
        const pips = [
          [32, RAIL + 2], [36, RAIL + 2], [32, RAIL + 6], [36, RAIL + 6], [44, RAIL + 2], [48, RAIL + 2], [44, RAIL + 6], [48, RAIL + 6],
          [78, RAIL - 1], [76, RAIL + 4], [80, RAIL + 4], [76, RAIL + 7], [80, RAIL + 7],
        ];
        if (pips.some(([px, py]) => Math.hypot(X - px, Y - py) < 1.1)) ctx.set(p, [26, 18, 8]);
        else if (Math.abs(X - 40) < 0.6 && Math.abs(Y - RAIL - 4) < 3.5) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] - 2));
      }
    }
}

function post(ctx) {
  halo(ctx, 150 + PAD.x, 10 + PAD.y, 30, [255, 222, 170], 0.55);
  halo(ctx, (SLATE.x0 + SLATE.x1) / 2 + PAD.x, SLATE.y0 + 12 + PAD.y, 70, [255, 236, 190], 0.28);
  halo(ctx, (LETTERS.x0 + LETTERS.x1) / 2 + PAD.x, LETTERS.y0 + 10 + PAD.y, 60, [255, 236, 190], 0.26);
}

export const PIXEL = {
  colors: COLORS,
  dither: new Set([S.CEIL, S.CEIL_D, S.FRONT, S.SLATE, S.PANEL, S.FLOOR]),
  smooth: new Set([S.PLASTER]),
  spec: new Set([S.LAMP, S.CHAIN, S.NAIL, S.TOP, S.BRASS, S.SPOT, S.TILE, S.LETTER, S.LETTER_R]),
  flats: new Set([S.PLASTER, S.SLATE, S.FRONT, S.FLOOR, S.CEIL, S.CEIL_D, S.FELT]),
  noEdge: new Set([S.PLASTER, S.FLOOR, S.CEIL, S.CEIL_D, S.FELT]),
  decals,
  post,
  vignette: { cx: 480 + PAD.x, cy: 260 + PAD.y, rx: 760, ry: 470, start: 0.42, k: 1.3, max: 0.65 },
};

/** O balcãozinho (por cima do busto de quem acabou com a run). */
export const FRONT = { mats: [S.TOP, S.BRASS, S.FRONT, S.PANEL, S.TILE], y0: RAIL - 16 + PAD.y, y1: H };
