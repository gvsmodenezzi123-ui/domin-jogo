// O beco dos imprevistos ([?]) em volume, no palco das telas deitadas (LandStage: 1000 × 450 e a
// sobra de 48 × 88; a imagem tem 1096 × 626, 1 pixel = 1 unidade). As medidas da pintura
// (art/landAlley.js, paintAlleyBack 'event', em dobro): o céu de chuva com os fios, a parede de
// tijolo molhado com a cornija, a janela gradeada acesa (alguém lá dentro), os lambe-lambes, o poste
// de luz de sódio com o braço (a luz laranja cai em cone no imprevisto), o cano descendo, o saco de
// lixo e o chão de paralelepípedo molhado com as poças. A chuva e a neblina seguem do jogo, por cima.
import { add, reset } from '../../kit.mjs';
import { sdCapsule, sdEllipsoid, sdRoundBox, sdRoundCone, sdSphere, smax, smin } from '../../sdf.mjs';
import { acc, group } from '../common.mjs';
import { hash2 } from '../decals.mjs';
import { bayer, halo } from '../pixelpass.mjs';

export const PAD = { x: 48, y: 88 };
export const W = 1000 + PAD.x * 2;
export const H = 450 + PAD.y * 2;
export const CAM = [W / 2, H / 2, 1e5];

export const S = {
  SKY: 60, WIRE: 61, BRICK: 62, BRICK_D: 63, MORTAR: 64, CORNICE: 65, WIN_FRAME: 66, WIN_GLASS: 67, BAR: 68,
  FIGURE: 69, POSTER_A: 70, POSTER_B: 71, POSTER_C: 72, POLE: 73, LAMP_HEAD: 74, LAMP: 75, PIPE: 76, PIPE_D: 77,
  BAG: 78, BAG_D: 79, GROUND: 80, CURB: 81, PUDDLE: 82, MOSS: 83, SILL: 84,
};

const WALL_Z = -40;
const GROUND = 352; // onde a parede encontra o chão (unidades do palco)
const POLE_X = 400;
const HEAD = { x: 330, y: 50 };
const WIN = { x0: 40, y0: 108, x1: 120, y1: 166 };
const PIPE_X = 906;
const st = (x, y) => [x - PAD.x, y - PAD.y];

function sky(X, Y, z) {
  // o céu é um plano fundo lá atrás; os dois fios atravessam na frente
  if (Y < 20) add(z - (WALL_Z - 60), S.SKY);
  for (const [ya, yb, zz] of [
    [-60, -28, -20],
    [-40, -4, -26],
  ]) {
    const t = (X + 60) / 1120;
    const wy = ya + (yb - ya) * t + Math.sin(t * Math.PI) * 12;
    add(Math.hypot(Y - wy, z - zz) - 1.1, S.WIRE);
  }
}

function wall(X, Y, z) {
  if (Y < 14 || Y > GROUND + 2) return;
  const bw = 26;
  const bh = 12;
  const row = Math.floor(Y / bh);
  const off = row % 2 ? bw / 2 : 0;
  const col = Math.floor((X + off) / bw);
  const lx = ((((X + off) % bw) + bw) % bw) - bw / 2;
  const ly = ((Y % bh) + bh) % bh - bh / 2;
  const jut = (hash2(col, row + 50) - 0.5) * 1.2;
  add(sdRoundBox(lx, ly, z, 0, 0, WALL_Z + 1 + jut, bw / 2 - 1.2, bh / 2 - 1.2, 1.6, 1.4), (col * 7 + row * 3) % 5 === 0 ? S.BRICK_D : S.BRICK);
  add(z - (WALL_Z - 0.8), S.MORTAR);
}

function cornice(X, Y, z) {
  // a cornija de cimento no alto do muro
  add(sdRoundBox(X, Y, z, 500, 14, WALL_Z + 4, 700, 5, 5, 1.6), S.CORNICE);
  add(sdRoundBox(X, Y, z, 500, 21, WALL_Z + 2, 700, 2.4, 3, 1), S.CORNICE);
}

function windowBars(X, Y, z) {
  const { x0, y0, x1, y1 } = WIN;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  // o batente de cimento, o vidro aceso lá dentro (com a silhueta de alguém) e a grade
  const frame = sdRoundBox(X, Y, z, cx, cy, WALL_Z + 3, (x1 - x0) / 2 + 6, (y1 - y0) / 2 + 6, 3, 1.5);
  const hole = Math.max(Math.abs(X - cx) - (x1 - x0) / 2, Math.abs(Y - cy) - (y1 - y0) / 2);
  add(smax(frame, -hole, 0.6), S.WIN_FRAME);
  add(sdRoundBox(X, Y, z, cx, y1 + 7, WALL_Z + 6, (x1 - x0) / 2 + 9, 2.6, 6, 1), S.SILL);
  add(Math.max(z - (WALL_Z - 6), hole), S.WIN_GLASS);
  add(smin(sdEllipsoid(X, Y, z, x0 + 20, y0 + 22, WALL_Z - 8, 8, 9, 2), sdRoundBox(X, Y, z, x0 + 20, y0 + 46, WALL_Z - 8, 13, 16, 2, 6), 5), S.FIGURE);
  for (let k = 0; k < 6; k += 1) add(sdRoundBox(X, Y, z, x0 + 6 + k * 13.6, cy, WALL_Z + 2, 1.5, (y1 - y0) / 2 + 3, 1.5, 0.6), S.BAR);
  add(sdRoundBox(X, Y, z, cx, cy + 2, WALL_Z + 3, (x1 - x0) / 2 + 3, 1.6, 1.6, 0.6), S.BAR);
}

const POSTERS = [
  { x: 470, y: 64, w: 50, h: 66, ang: -0.05, m: S.POSTER_A },
  { x: 508, y: 118, w: 44, h: 56, ang: 0.06, m: S.POSTER_B },
  { x: 446, y: 150, w: 40, h: 46, ang: 0.02, m: S.POSTER_C },
];
function posters(X, Y, z) {
  for (const P of POSTERS) {
    const c = Math.cos(P.ang);
    const s = Math.sin(P.ang);
    const lx = (X - P.x) * c + (Y - P.y) * s;
    const ly = -(X - P.x) * s + (Y - P.y) * c;
    // o papel colado (a beirada rasgada e a dobra do grude)
    const torn = (hash2(Math.floor(lx / 3), Math.floor(ly / 4) + 9) - 0.5) * 2.4;
    const d = Math.max(Math.abs(lx) - P.w / 2 - torn, Math.abs(ly) - P.h / 2 - torn * 0.6, Math.abs(z - (WALL_Z + 2.2 + Math.sin(ly * 0.3) * 0.25)) - 0.4);
    add(d, P.m);
  }
}

function lamp(X, Y, z) {
  // o poste de ferro com a base, o braço curvo e a cabeça de sódio virada para baixo
  add(sdRoundCone(X, Y, z, POLE_X, GROUND + 8, 2, POLE_X, 60, 2, 5.4, 3.4), S.POLE);
  add(sdRoundBox(X, Y, z, POLE_X, GROUND - 8, 2, 8, 14, 8, 2), S.POLE);
  add(sdSphere(X, Y, z, POLE_X, 58, 2, 4.4), S.POLE);
  add(sdCapsule(X, Y, z, POLE_X, 62, 2, HEAD.x + 20, 40, 2, 2.2), S.POLE);
  add(sdCapsule(X, Y, z, HEAD.x + 20, 40, 2, HEAD.x + 4, 40, 2, 2.2), S.POLE);
  const head = sdRoundCone(X, Y, z, HEAD.x, 38, 2, HEAD.x, 50, 2, 6, 15);
  const hollow = sdRoundCone(X, Y, z, HEAD.x, 41, 2, HEAD.x, 54, 2, 4.4, 13.4);
  add(smax(head, -hollow, 0.6), S.LAMP_HEAD);
  add(sdEllipsoid(X, Y, z, HEAD.x, 47, 2, 8.4, 4, 8.4), S.LAMP);
}

function pipe(X, Y, z) {
  add(sdCapsule(X, Y, z, PIPE_X, 10, WALL_Z + 6, PIPE_X, GROUND + 2, WALL_Z + 6, 5), S.PIPE);
  for (const yy of [60, 150, 240, 320]) add(sdRoundBox(X, Y, z, PIPE_X, yy, WALL_Z + 6, 7.4, 2.6, 7.4, 1), S.PIPE_D);
  add(sdRoundBox(X, Y, z, PIPE_X, 14, WALL_Z + 6, 12, 4, 8, 1.4), S.PIPE_D);
  add(sdRoundCone(X, Y, z, PIPE_X, GROUND - 6, WALL_Z + 6, PIPE_X + 10, GROUND + 4, WALL_Z + 12, 5, 6.4), S.PIPE_D);
}

function bag(X, Y, z) {
  // o saco de lixo amarrado (dois montes) encostado no muro
  const body = smin(sdEllipsoid(X, Y, z, 500, GROUND - 14, WALL_Z + 22, 21, 17, 15), sdEllipsoid(X, Y, z, 520, GROUND - 8, WALL_Z + 30, 15, 12, 12), 6);
  const knot = sdRoundCone(X, Y, z, 498, GROUND - 28, WALL_Z + 22, 494, GROUND - 38, WALL_Z + 22, 4, 2.6);
  add(smin(body, knot, 3) + Math.sin(X * 0.7 + Y * 0.4) * 0.35, S.BAG);
}

function ground(X, Y, z) {
  if (Y < GROUND - 4) return;
  // o meio-fio de pedra e o chão subindo para a frente (a rampa faz o chão aparecer)
  const zz = WALL_Z + (Y - GROUND) * 0.9;
  add((z - zz) * 0.7, S.GROUND);
  add(sdRoundBox(X, Y, z, 500, GROUND + 3, WALL_Z + 3, 700, 3, 4, 1.2), S.CURB);
}

export function scene(x, y, z) {
  reset();
  const [X, Y] = st(x, y);
  sky(X, Y, z);
  wall(X, Y, z);
  group(X, Y, z, [-70, 6, WALL_Z - 1, 1070, 26, WALL_Z + 10], cornice);
  group(X, Y, z, [WIN.x0 - 14, WIN.y0 - 10, WALL_Z - 10, WIN.x1 + 14, WIN.y1 + 14, WALL_Z + 14], windowBars);
  group(X, Y, z, [410, 20, WALL_Z - 1, 560, 186, WALL_Z + 4], posters);
  group(X, Y, z, [HEAD.x - 20, 30, -12, POLE_X + 14, GROUND + 14, 14], lamp);
  group(X, Y, z, [PIPE_X - 16, 4, WALL_Z - 1, PIPE_X + 22, GROUND + 12, WALL_Z + 20], pipe);
  group(X, Y, z, [474, GROUND - 44, WALL_Z - 1, 540, GROUND + 4, WALL_Z + 46], bag);
  ground(X, Y, z);
  return acc.D;
}
export const shade = scene;

const L = (x, y, zz) => [x + PAD.x, y + PAD.y, zz];
export const LIGHTS = [
  // a lâmpada de sódio (dentro da cabeça: o cone cai no imprevisto e no chão)
  { p: L(HEAD.x, 45, 2), c: [1, 0.66, 0.32], k: 3.4, R: 360, shadow: true },
  // a janela acesa, o céu de chuva (frio, de cima) e o resto da rua à direita
  { p: L(80, 140, WALL_Z + 30), c: [1, 0.66, 0.36], k: 0.7, R: 110, shadow: true },
  { p: L(500, -400, 300), c: [0.5, 0.58, 0.85], k: 0.16, R: 1e9, shadow: false },
  { p: L(1100, 300, 160), c: [0.62, 0.66, 0.9], k: 0.2, R: 500, shadow: false },
];
export const AMB = [0.05, 0.055, 0.09];
export const EMISSIVE = new Set([S.LAMP, S.WIN_GLASS, S.SKY]);
export const SHADOW_START = 1.2;

const COLORS = {
  [S.SKY]: ['#141c2c', 'glow'], [S.WIRE]: ['#0a0a0c'], [S.BRICK]: ['#6a4030'], [S.BRICK_D]: ['#5a3426'], [S.MORTAR]: ['#2a201c'],
  [S.CORNICE]: ['#5a5650'], [S.WIN_FRAME]: ['#4a443e'], [S.WIN_GLASS]: ['#d8904a', 'glow'], [S.BAR]: ['#1e1e22', 'metal'],
  [S.FIGURE]: ['#3a2010'], [S.POSTER_A]: ['#e8d8b0'], [S.POSTER_B]: ['#f0d84a'], [S.POSTER_C]: ['#d8e0e8'],
  [S.POLE]: ['#2e3236', 'metal'], [S.LAMP_HEAD]: ['#3a3e42', 'metal'], [S.LAMP]: ['#ffd27a', 'glow'], [S.PIPE]: ['#4a4e50', 'metal'],
  [S.PIPE_D]: ['#2e3032', 'metal'], [S.BAG]: ['#24242a', 'metal'], [S.BAG_D]: ['#141418'], [S.GROUND]: ['#3e3c44'],
  [S.CURB]: ['#5a5858'], [S.PUDDLE]: ['#141418'], [S.MOSS]: ['#3a5a30'], [S.SILL]: ['#5a544c'],
};

function decals(ctx) {
  const { W: w, H: h, mat, tone, RAMP } = ctx;
  const glow = (p, c, a) => {
    const o = ctx.img;
    o[p * 4] = o[p * 4] * (1 - a) + c[0] * a;
    o[p * 4 + 1] = o[p * 4 + 1] * (1 - a) + c[1] * a;
    o[p * 4 + 2] = o[p * 4 + 2] * (1 - a) + c[2] * a;
  };
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      const p = y * w + x;
      const m = mat[p];
      const [X, Y] = st(x, y);
      if (m === S.BRICK || m === S.BRICK_D) {
        // o molhado escorrendo de cima (riscos claros) e o musgo nas juntas de baixo
        if (hash2(Math.floor(X / 2), 31) > 0.9 && bayer(x, y) < 0.3 && Y < 300) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] + 1));
        if (Y > GROUND - 50 && bayer(x, y) < (Y - (GROUND - 50)) / 110) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] - 1));
        if (Y > GROUND - 26 && hash2(x, y) > 0.93) ctx.set(p, ctx.colorOf(p, RAMP[S.MOSS], tone[p]));
      } else if (m === S.GROUND) {
        // os paralelepípedos (fiadas desencontradas que encolhem para o fundo) e o brilho molhado
        const depth = Y - GROUND;
        const rowH = 7 + depth * 0.05;
        const row = Math.floor(depth / rowH);
        const bw2 = 22 + depth * 0.1;
        const off = row % 2 ? bw2 / 2 : 0;
        if (depth % rowH < 0.9 || (X + off) % bw2 < 0.9) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] - 1));
        else if (hash2(Math.floor((X + off) / bw2), row) > 0.86) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] + 1));
        // as poças: a de baixo do poste reflete o sódio; a outra, o céu
        const pd = Math.hypot((X - 340) / 3.4, Y - (GROUND + 46));
        const pd2 = Math.hypot((X - 760) / 3, Y - (GROUND + 70));
        if (pd < 16) glow(p, [255, 184, 90], (0.75 - pd / 22) * (bayer(x, y) < 0.7 ? 1 : 0.55));
        else if (pd2 < 12) glow(p, [120, 140, 190], (0.5 - pd2 / 30) * (bayer(x, y) < 0.6 ? 1 : 0.5));
        else if (hash2(Math.floor(X / 9), Math.floor(Y / 2) + 400) > 0.93) glow(p, [150, 150, 170], 0.35);
      } else if (m === S.POSTER_A || m === S.POSTER_B || m === S.POSTER_C) {
        // as letras borradas do lambe-lambe (faixas de tinta) e o papel molhado
        const P = POSTERS.find((q) => q.m === m);
        const ly = Y - P.y;
        const ink = m === S.POSTER_A ? [184, 38, 28] : m === S.POSTER_B ? [26, 26, 26] : [26, 74, 154];
        const line = Math.floor((ly + P.h / 2 - 8) / 10);
        if (line >= 0 && line < 3 && (ly + P.h / 2 - 8) % 10 < 5 && Math.abs(X - P.x) < P.w / 2 - 6 && hash2(Math.floor(X / 3), line + 70) > 0.25) ctx.set(p, ctx.colorOf(p, [ink, ink, ink, ink, ink, ink, ink], 4));
        else if (hash2(Math.floor(X / 2), Math.floor(Y / 3) + 80) > 0.9) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] - 1));
      }
    }
}

function post(ctx) {
  halo(ctx, HEAD.x + PAD.x, 48 + PAD.y, 32, [255, 190, 90], 0.6);
  halo(ctx, 80 + PAD.x, 137 + PAD.y, 54, [255, 170, 90], 0.25);
}

export const PIXEL = {
  colors: COLORS,
  dither: new Set([S.BRICK, S.BRICK_D, S.GROUND, S.MORTAR, S.BAG, S.CORNICE]),
  spec: new Set([S.BAR, S.POLE, S.LAMP_HEAD, S.PIPE, S.PIPE_D, S.BAG]),
  flats: new Set([S.GROUND, S.MORTAR]),
  noEdge: new Set([S.MORTAR, S.GROUND, S.SKY, S.WIN_GLASS, S.FIGURE]),
  decals,
  post,
  vignette: { cx: HEAD.x + PAD.x, cy: 300, rx: 760, ry: 470, start: 0.35, k: 1.3, max: 0.72 },
};
