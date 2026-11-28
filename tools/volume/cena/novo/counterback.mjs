// O Balcão de Maletas em volume, no palco das telas deitadas (LandStage: 1000 × 450 unidades e a
// sobra de 48 × 88 de cada lado; a imagem tem 1096 × 626 e 1 pixel = 1 unidade). As mesmas
// medidas da pintura (art/landCounter.js, em dobro): o forro de tábua, a parede de reboco verde, o
// azulejo de metrô atrás do balcão, as prateleiras de garrafa e caneca à esquerda, o canhão de luz
// no teto em cima da maleta do meio (o facho é de verdade: a lata faz a sombra), o quadro-negro
// grande da ficha com a luminária de latão e o balcão comprido de ponta a ponta. A dificuldade
// (Peças Pretas, Prateadas) muda a luz por cima, no CSS.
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
  CEIL: 60, CEIL_D: 61, PLASTER: 62, FRISO: 63, TILE: 64, GROUT: 65, BEAM: 66, SHELF: 67, BRACKET: 68,
  GLASS_G: 69, GLASS_A: 70, GLASS_B: 71, GLASS_C: 72, LABEL_R: 73, LABEL_Y: 74, CAP: 75, MUG: 76, FOAM: 77,
  CAN: 78, CAN_RIM: 79, BULB: 80, FRAME: 81, SLATE: 82, CHALK: 83, CHALK_R: 84, LAMP: 85, BULB2: 86,
  TOP: 87, FRONT: 88, PANEL: 89, BRASS: 90, FLOOR: 91, NAIL: 92, WIRE: 93, SCONCE: 94,
};

const WALL_Z = -40;
const TOP_Y = 316; // o tampo do balcão (onde a maleta se apoia)
const SPOT_X = 320; // o canhão, em cima da maleta do meio
const BOARD = { x0: 628, y0: 12, x1: 984, y1: 308 };
const SHELVES = [148, 212];
const st = (x, y) => [x - PAD.x, y - PAD.y];

function ceiling(X, Y, z) {
  // o forro de tábua (fiadas de 12) e a viga escura de 10 em cima da parede
  if (Y < 0) {
    const row = Math.floor((Y + 120) / 12);
    const ly = ((Y + 120) % 12) - 6;
    add(sdRoundBox(0, ly, z, 0, 0, WALL_Z - 1 + hash2(row, 4) * 0.8, 1e4, 5.2, 2, 1.2), row % 3 === 1 ? S.CEIL_D : S.CEIL);
    add(z - (WALL_Z - 2.6), S.CEIL_D);
  }
  if (Y > -6 && Y < 16) add(sdRoundBox(X, Y, z, 500, 5, WALL_Z + 3, 700, 5, 5, 1.6), S.BEAM);
}

function wall(X, Y, z) {
  if (Y < 4) return;
  if (Y < 133) {
    add(z - WALL_Z, S.PLASTER);
    return;
  }
  if (Y < 139) {
    add(sdRoundBox(X, Y, z, 500, 135.5, WALL_Z + 1, 700, 2.6, 2, 1), S.FRISO);
    add(z - WALL_Z, S.GROUT);
    return;
  }
  // o azulejo de metrô (28 × 14, fiadas desencontradas)
  const tw = 28;
  const th = 14;
  const row = Math.floor((Y - 139) / th);
  const off = row % 2 ? tw / 2 : 0;
  const lx = ((((X + off) % tw) + tw) % tw) - tw / 2;
  const ly = ((Y - 139) % th) - th / 2;
  add(sdRoundBox(lx, ly, z, 0, 0, WALL_Z + 1.2, tw / 2 - 1.1, th / 2 - 1.1, 1.6, 1.6), S.TILE);
  add(z - (WALL_Z - 0.6), S.GROUT);
}

function shelves(X, Y, z) {
  for (const sy of SHELVES) {
    add(sdRoundBox(X, Y, z, 120, sy + 3, WALL_Z + 9, 106, 3, 9, 1.2), S.SHELF);
    for (const bx of [26, 214]) add(sdRoundBox(X, Y, z, bx, sy + 10, WALL_Z + 3, 2.4, 7, 3, 0.8), S.BRACKET);
  }
}

const GLASS = [S.GLASS_G, S.GLASS_A, S.GLASS_B, S.GLASS_C];
function bottles(X, Y, z) {
  for (let r = 0; r < SHELVES.length; r += 1) {
    const sy = SHELVES[r];
    if (Y > sy + 1 || Y < sy - 50) continue;
    const k = Math.round((X - 28) / 22);
    for (let i = k - 1; i <= k + 1; i += 1) {
      if (i < 0 || i > 8) continue;
      const bx = 28 + i * 22 + (hash2(i, r) - 0.5) * 4;
      const bz = WALL_Z + 10;
      const kind = hash2(i, r + 9);
      if (kind > 0.78) {
        // a caneca de chope (o vidro, a espuma, a asa)
        add(sdRoundBox(X, Y, z, bx, sy - 9, bz, 6.5, 9, 6.5, 2.4), S.MUG);
        add(sdEllipsoid(X, Y, z, bx, sy - 18.5, bz, 6.8, 2.6, 6.8), S.FOAM);
        add(Math.max(Math.abs(Math.hypot(X - bx - 8, Y - (sy - 9)) - 4.2) - 1.2, Math.abs(z - bz) - 1.2), S.MUG);
        continue;
      }
      const tall = 30 + Math.floor(hash2(i, r + 7) * 3) * 6;
      const g = GLASS[Math.floor(hash2(i, r + 3) * 4)];
      const body = sdRoundBox(X, Y, z, bx, sy - tall / 3, bz, 5.4, tall / 3, 5.4, 4.4);
      const neck = sdRoundCone(X, Y, z, bx, sy - tall * 0.62, bz, bx, sy - tall, bz, 3.4, 1.7);
      add(smin(body, neck, 2), g);
      add(sdRoundBox(X, Y, z, bx, sy - tall / 3, bz + 4.8, 4.2, tall / 6, 0.7, 0.6), hash2(i, r + 11) > 0.5 ? S.LABEL_R : S.LABEL_Y);
      add(sdSphere(X, Y, z, bx, sy - tall - 0.8, bz, 2.1), S.CAP);
    }
  }
}

function sconce(X, Y, z) {
  // a arandela da parede, em cima das prateleiras (o braço de latão e a tulipa de vidro leitoso)
  add(sdRoundBox(X, Y, z, 120, 58, WALL_Z + 1.5, 5, 6, 1.5, 2), S.BRASS);
  add(sdCapsule(X, Y, z, 120, 60, WALL_Z + 2, 120, 66, WALL_Z + 12, 1.3), S.BRASS);
  add(smax(sdEllipsoid(X, Y, z, 120, 74, WALL_Z + 13, 9, 8, 9), 67 - Y, 0.8), S.SCONCE);
}

function spot(X, Y, z) {
  // o canhão: a lata preta presa na viga, virada para baixo, com a boca acesa por dentro
  add(sdRoundBox(X, Y, z, SPOT_X, 12, WALL_Z + 30, 3, 6, 3, 1), S.CAN_RIM);
  const can = sdRoundCone(X, Y, z, SPOT_X, 22, WALL_Z + 30, SPOT_X, 40, WALL_Z + 30, 9, 13);
  const hollow = sdRoundCone(X, Y, z, SPOT_X, 24, WALL_Z + 30, SPOT_X, 44, WALL_Z + 30, 7.4, 11.6);
  add(smax(can, -hollow, 0.6), S.CAN);
  add(Math.max(Math.abs(Math.hypot(X - SPOT_X, z - WALL_Z - 30) - 12.4) - 1.1, Math.abs(Y - 39.5) - 1.2), S.CAN_RIM);
  add(sdSphere(X, Y, z, SPOT_X, 31, WALL_Z + 30, 6), S.BULB);
}

function board(X, Y, z) {
  const { x0, y0, x1, y1 } = BOARD;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const hw = (x1 - x0) / 2;
  const hh = (y1 - y0) / 2;
  // a moldura de 8 (meia-esquadria no veio), a ardósia funda e a calha do giz embaixo
  const frame = sdRoundBox(X, Y, z, cx, cy, WALL_Z + 6, hw, hh, 4, 1.6);
  const hole = Math.max(Math.abs(X - cx) - (hw - 8), Math.abs(Y - cy) - (hh - 8));
  add(smax(frame, -hole, 0.6), S.FRAME);
  add(Math.max(z - (WALL_Z + 4), Math.abs(X - cx) - (hw - 6), Math.abs(Y - cy) - (hh - 6)), S.SLATE);
  add(sdRoundBox(X, Y, z, cx, y1 - 11, WALL_Z + 8, hw - 9, 2.2, 5, 1), S.FRAME);
  // os tocos de giz na calha (branco e rosa)
  add(sdCapsule(X, Y, z, x1 - 62, y1 - 14.6, WALL_Z + 10, x1 - 50, y1 - 14.6, WALL_Z + 10, 2), S.CHALK);
  add(sdCapsule(X, Y, z, x1 - 84, y1 - 14.6, WALL_Z + 9, x1 - 76, y1 - 14.6, WALL_Z + 9, 2), S.CHALK_R);
  // a luminária de quadro: o braço de latão e a cúpula comprida, acesa por baixo
  add(sdCapsule(X, Y, z, cx, y0 - 4, WALL_Z + 6, cx, y0 + 4, WALL_Z + 20, 1.6), S.LAMP);
  const shade = sdRoundBox(X, Y, z, cx, y0 + 8, WALL_Z + 22, 36, 4, 6, 3);
  const mouth = sdRoundBox(X, Y, z, cx, y0 + 12, WALL_Z + 22, 33, 3, 4, 2);
  add(smax(shade, -mouth, 0.6), S.LAMP);
  add(sdCapsule(X, Y, z, cx - 30, y0 + 10, WALL_Z + 22, cx + 30, y0 + 10, WALL_Z + 22, 1.6), S.BULB2);
}

function counter(X, Y, z) {
  // o tampo envernizado (a beirada boleada) com a quina de latão e a frente de almofadas
  add(sdRoundBox(X, Y, z, 500, TOP_Y + 8, 30, 640, 8, 30, 5), S.TOP);
  add(sdCapsule(X, Y, z, -150, TOP_Y + 18, 58, 1150, TOP_Y + 18, 58, 2.2), S.BRASS);
  add(sdRoundBox(X, Y, z, 500, (TOP_Y + 20 + 560) / 2, 22, 640, (560 - TOP_Y - 20) / 2, 26, 1), S.FRONT);
  const k = Math.round((X - 46) / 68);
  for (let i = k - 1; i <= k + 1; i += 1) {
    const px = 46 + i * 68;
    const panel = sdRoundBox(X, Y, z, px, TOP_Y + 70, 49, 28, 38, 2, 2);
    const inner = sdRoundBox(X, Y, z, px, TOP_Y + 70, 51.6, 22, 32, 1.4, 1.4);
    add(smax(panel, -inner, 0.8), S.PANEL);
  }
  // o varão de latão do pé, com os suportes
  add(sdCapsule(X, Y, z, -150, 438, 66, 1150, 438, 66, 2.6), S.BRASS);
  const kk = Math.round((X - 40) / 128);
  for (let i = kk - 1; i <= kk + 1; i += 1) add(sdCapsule(X, Y, z, 40 + i * 128, 438, 66, 40 + i * 128, 446, 49, 1.6), S.BRASS);
}

function floor(X, Y, z) {
  if (Y < 440) return;
  const zz = 48 + (Y - 440) * 1.2;
  add((z - zz) * 0.6, S.FLOOR);
}

export function scene(x, y, z) {
  reset();
  const [X, Y] = st(x, y);
  ceiling(X, Y, z);
  wall(X, Y, z);
  group(X, Y, z, [-20, 90, WALL_Z - 1, 250, 220, WALL_Z + 24], shelves);
  group(X, Y, z, [-20, 90, WALL_Z - 1, 250, 216, WALL_Z + 22], bottles);
  group(X, Y, z, [104, 48, WALL_Z - 1, 136, 86, WALL_Z + 26], sconce);
  group(X, Y, z, [SPOT_X - 18, 2, WALL_Z + 14, SPOT_X + 18, 46, WALL_Z + 46], spot);
  group(X, Y, z, [BOARD.x0 - 4, BOARD.y0 - 10, WALL_Z - 1, BOARD.x1 + 4, BOARD.y1 + 4, WALL_Z + 32], board);
  group(X, Y, z, [-200, TOP_Y - 2, -10, 1200, 470, 72], counter);
  floor(X, Y, z);
  return acc.D;
}
export const shade = scene;

const L = (x, y, zz) => [x + PAD.x, y + PAD.y, zz];
export const LIGHTS = [
  // o canhão (dentro da lata: a boca faz o facho) e a mancha dele no tampo
  { p: L(SPOT_X, 33, WALL_Z + 30), c: [1, 0.86, 0.62], k: 3, R: 340, shadow: true },
  // a luminária do quadro, a arandela das prateleiras, o neon do letreiro e o resto do salão
  { p: L((BOARD.x0 + BOARD.x1) / 2, BOARD.y0 + 14, WALL_Z + 24), c: [1, 0.92, 0.76], k: 1.25, R: 250, shadow: true },
  { p: L(120, 80, WALL_Z + 16), c: [1, 0.82, 0.56], k: 0.95, R: 150, shadow: true },
  { p: L(300, 40, 40), c: [1, 0.36, 0.6], k: 0.32, R: 260, shadow: false },
  { p: L(1080, 380, 200), c: [1, 0.84, 0.6], k: 0.3, R: 600, shadow: false },
];
export const AMB = [0.1, 0.1, 0.13];
export const EMISSIVE = new Set([S.BULB, S.BULB2]);
export const SHADOW_START = 1.2;

const COLORS = {
  [S.CEIL]: ['#3a2410'], [S.CEIL_D]: ['#24150a'], [S.PLASTER]: ['#56705e'], [S.FRISO]: ['#2f5560'], [S.TILE]: ['#ada388'],
  [S.GROUT]: ['#3e3a30'], [S.BEAM]: ['#6a3e1e'], [S.SHELF]: ['#6a3e1e'], [S.BRACKET]: ['#4a4a4e', 'metal'],
  [S.GLASS_G]: ['#2a7a3a', 'metal'], [S.GLASS_A]: ['#b8701c', 'metal'], [S.GLASS_B]: ['#5a2e14', 'metal'], [S.GLASS_C]: ['#a8c8bc', 'metal'],
  [S.LABEL_R]: ['#c8302a'], [S.LABEL_Y]: ['#e8c040'], [S.CAP]: ['#d0a040', 'metal'], [S.MUG]: ['#d8a040', 'metal'], [S.FOAM]: ['#f6f0e0'],
  [S.CAN]: ['#2a2a2a', 'metal'], [S.CAN_RIM]: ['#5a5a56', 'metal'], [S.BULB]: ['#fff4d0', 'glow'], [S.FRAME]: ['#7a4a24'],
  [S.SLATE]: ['#26302b'], [S.CHALK]: ['#efe9da'], [S.CHALK_R]: ['#e8a0a0'], [S.LAMP]: ['#c09a3a', 'metal'], [S.BULB2]: ['#fff2cc', 'glow'],
  [S.TOP]: ['#9a6436', 'metal'], [S.FRONT]: ['#40240f'], [S.PANEL]: ['#6a3e1e'], [S.BRASS]: ['#d9a83a', 'metal'],
  [S.FLOOR]: ['#2a170a'], [S.NAIL]: ['#a8a49a', 'metal'], [S.WIRE]: ['#1a1a1a'], [S.SCONCE]: ['#f0e2c0', 'glow'],
};

function decals(ctx) {
  const { W: w, H: h, mat, tone, RAMP } = ctx;
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      const p = y * w + x;
      const m = mat[p];
      const [X, Y] = st(x, y);
      if (m === S.PLASTER) {
        // o reboco manchado (umidade escorrendo da viga)
        const n = Math.sin(X * 0.045 + Math.sin(Y * 0.06) * 2) + Math.sin(Y * 0.09 + X * 0.017);
        if (n > 1.5 && bayer(x, y) > 0.72) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] - 1));
        else if (hash2(Math.floor(X / 3), Math.floor(Y / 3)) > 0.97) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] + 1));
      } else if (m === S.TILE) {
        // o azulejo encardindo para baixo e os escorridos de gordura
        const dirt = (Y - 139) / (TOP_Y - 139);
        if (bayer(x, y) < dirt * 0.55) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] - 1));
        const drip = hash2(Math.floor(X / 2), 77);
        const len = 14 + drip * 70;
        if (drip > 0.93 && Y - 139 < len && bayer(x, y) < 0.7 * (1 - (Y - 139) / len)) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] - 2));
      } else if (m === S.CEIL || m === S.CEIL_D || m === S.BEAM || m === S.SHELF || m === S.FRONT || m === S.PANEL) {
        // o veio deitado
        const g = Math.sin(Y * 0.8 + Math.sin(X * 0.03 + Y * 0.2) * 1.8 + hash2(Math.floor(Y / 5), 3) * 5);
        if (g > 0.9) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] - 1));
      } else if (m === S.FRAME) {
        const { x0, y0, x1, y1 } = BOARD;
        const dx = Math.min(X - x0, x1 - X);
        const dy = Math.min(Y - y0, y1 - Y);
        if (Math.abs(dx - dy) < 0.6 && dx < 9) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] - 2));
        else {
          const along = dy < dx ? X : Y;
          const across = dy < dx ? Y : X;
          const g = Math.sin(across * 1.1 + Math.sin(along * 0.05) * 1.6 + hash2(Math.floor(across / 3), 5) * 4);
          if (g > 0.86) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] - 1));
        }
      } else if (m === S.SLATE) {
        // o pó de giz e as passadas do apagador
        const sw = Math.sin(X * 0.035 + Y * 0.012) * Math.sin(Y * 0.05 - X * 0.008);
        if (hash2(Math.floor(X / 2), Math.floor(Y / 2) + 300) > 0.94) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] + 1));
        else if (sw > 0.55 && bayer(x, y) < 0.35) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] + 1));
      } else if (m === S.TOP) {
        // o verniz gasto: riscos claros no comprido
        if (hash2(Math.floor(X / 14), Math.floor(Y / 2)) > 0.9 && (X + Y) % 2 === 0) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] + 1));
      } else if (m === S.FLOOR) {
        if ((Y - 440) % 18 < 1.2) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] - 1));
      }
    }
}

function post(ctx) {
  halo(ctx, SPOT_X + PAD.x, 41 + PAD.y, 34, [255, 230, 170], 0.6);
  halo(ctx, (BOARD.x0 + BOARD.x1) / 2 + PAD.x, BOARD.y0 + 12 + PAD.y, 80, [255, 236, 190], 0.3);
  halo(ctx, 120 + PAD.x, 76 + PAD.y, 40, [255, 214, 150], 0.35);
}

export const PIXEL = {
  colors: COLORS,
  dither: new Set([S.PLASTER, S.CEIL, S.CEIL_D, S.FRONT, S.SLATE, S.FLOOR, S.PANEL, S.GROUT]),
  spec: new Set([S.TILE, S.GLASS_G, S.GLASS_A, S.GLASS_B, S.GLASS_C, S.CAP, S.MUG, S.BRACKET, S.CAN, S.CAN_RIM, S.LAMP, S.TOP, S.BRASS, S.NAIL]),
  flats: new Set([S.PLASTER, S.SLATE, S.FRONT, S.FLOOR, S.CEIL, S.CEIL_D]),
  noEdge: new Set([S.PLASTER, S.GROUT, S.FLOOR, S.CEIL, S.CEIL_D]),
  decals,
  post,
  vignette: { cx: 380 + PAD.x, cy: 260 + PAD.y, rx: 760, ry: 470, start: 0.4, k: 1.3, max: 0.7 },
};
