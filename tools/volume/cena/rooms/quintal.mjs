// Versão 4.0: o Quintal da Vó, de tarde. O chão de cimento vermelho queimado (com as rachaduras e
// o ralo), o muro chapiscado com o céu da tarde por cima, o pé de manga à esquerda (com as mangas e
// a sombra), o varal atravessado com a roupa pendurada, a casa à direita (a parede azul, a janela
// de madeira, a porta), o tanque de lavar, os vasos de samambaia e comigo-ninguém-pode, a galinha.
import { add, reset } from '../../kit.mjs';
import { sdCapsule, sdEllipsoid, sdRoundBox, sdRoundCone, sdSphere, smax, smin } from '../../sdf.mjs';
import { CAM, H, OX, W, WR, acc, group, proj, tableD } from '../common.mjs';
import { bayer } from '../pixelpass.mjs';
import { hash2, nudge } from '../decals.mjs';
import { plaster } from '../facade.mjs';

export { CAM, H, OX, W, WR };
export const FLOOR = 194;
const WALL_Z = -8;
const WALL_TOP = 62;

export const S = {
  SKY: 60, FLOOR: 61, WALL: 62, WALL_CAP: 63, TRUNK: 64, LEAF: 65, LEAF_D: 66, MANGO: 67, MANGO_R: 68, LINE: 69,
  SHIRT_A: 70, SHIRT_B: 71, TOWEL: 72, SHEET: 73, PEG: 74, HOUSE: 75, HOUSE_TRIM: 76, SHUTTER: 77, DOOR: 78, TANK: 79,
  POT: 80, FERN: 81, PLANT: 82, PLANT_W: 83, HEN: 84, HEN_R: 85, BEAK: 86, GATE: 87, DRAIN: 88, ROOF: 89, BUCKET: 90,
  STEP: 91,
};

// ------------------------------------------------------------------ o chão e o muro
function ground(x, y, z) {
  add(Math.max(FLOOR - y, WALL_Z - z), S.FLOOR);
  add(sdRoundBox(x, y, z, 260, FLOOR - 0.2, 120, 5, 0.4, 5, 0.2), S.DRAIN);
}
function wall(x, y, z) {
  add(Math.max(Math.abs(z - (WALL_Z - 6)) - 6, WALL_TOP - y), S.WALL);
  add(sdRoundBox(x, y, z, W / 2, WALL_TOP - 2, WALL_Z - 6, W + 200, 3, 8, 1), S.WALL_CAP);
  // o portãozinho de ferro no meio do muro
  const gx = 470;
  if (Math.abs(x - gx) < 46) {
    const bar = Math.abs(((x - gx + 100) % 9) - 4.5) - 0.9;
    add(Math.max(bar, Math.abs(z - WALL_Z) - 0.9, WALL_TOP + 10 - y, y - (FLOOR - 4)), S.GATE);
    add(sdRoundBox(x, y, z, gx, WALL_TOP + 10, WALL_Z, 44, 1.6, 1.2, 0.5), S.GATE);
    add(sdRoundBox(x, y, z, gx, FLOOR - 50, WALL_Z, 44, 1.4, 1.2, 0.5), S.GATE);
  }
}

// ------------------------------------------------------------------ a mangueira
const TREE = { x: 110, z: 30, top: 0 };
function tree(x, y, z) {
  // o tronco torto com dois galhos
  add(sdRoundCone(x, y, z, TREE.x, FLOOR, TREE.z, TREE.x + 14, FLOOR - 90, TREE.z - 4, 13, 9), S.TRUNK);
  add(sdRoundCone(x, y, z, TREE.x + 14, FLOOR - 90, TREE.z - 4, TREE.x - 30, FLOOR - 140, TREE.z - 10, 9, 5), S.TRUNK);
  add(sdRoundCone(x, y, z, TREE.x + 14, FLOOR - 90, TREE.z - 4, TREE.x + 70, FLOOR - 136, TREE.z, 8, 4), S.TRUNK);
  // a copa: bolas de folha juntas (com a borda recortada)
  let d = 1e9;
  for (const [dx, dy, dz, r] of [
    [-40, -150, -10, 52],
    [30, -160, -4, 56],
    [90, -140, 6, 44],
    [-80, -120, 4, 38],
    [0, -190, -14, 46],
    [130, -118, 10, 30],
  ])
    d = smin(d, sdSphere(x, y, z, TREE.x + dx, FLOOR + dy, TREE.z + dz, r), 14);
  d += (hash2(Math.floor(x / 4), Math.floor(y / 4)) - 0.5) * 3;
  add(d, hash2(Math.floor(x / 3), Math.floor(y / 3)) > 0.62 ? S.LEAF_D : S.LEAF);
  // as mangas penduradas
  for (const [mx, my, mz, ripe] of [
    [60, 120, 40, 1],
    [128, 104, 44, 0],
    [176, 128, 38, 1],
    [30, 98, 30, 0],
    [206, 96, 30, 1],
  ])
    add(sdEllipsoid(x, y, z, mx, FLOOR - (FLOOR - my), mz, 5, 7, 5), ripe ? S.MANGO_R : S.MANGO);
}

// ------------------------------------------------------------------ o varal
const LINE_Z = 18;
const POLES = [250, 700];
function clothesline(x, y, z) {
  for (const px of POLES) add(sdCapsule(x, y, z, px, FLOOR, LINE_Z, px, 64, LINE_Z, 1.8), S.TRUNK);
  const t = (x - POLES[0]) / (POLES[1] - POLES[0]);
  const sag = 66 + Math.sin(Math.max(0, Math.min(1, t)) * Math.PI) * 12;
  add(Math.max(Math.hypot(y - sag, z - LINE_Z) - 0.6, POLES[0] - x, x - POLES[1]), S.LINE);
  // a roupa: camisa, toalha, lençol, camisa (penduradas da corda, balançando de leve)
  for (const [cx, hw, len, mat] of [
    [300, 20, 40, S.SHIRT_A],
    [372, 26, 48, S.TOWEL],
    [470, 46, 64, S.SHEET],
    [574, 20, 38, S.SHIRT_B],
    [640, 22, 46, S.TOWEL],
  ]) {
    const tt = (cx - POLES[0]) / (POLES[1] - POLES[0]);
    const top = 66 + Math.sin(tt * Math.PI) * 12 + 1;
    const sway = Math.sin((y - top) * 0.06) * 2;
    let d = sdRoundBox(x, y, z - sway, cx, top + len / 2, LINE_Z, hw, len / 2, 0.8, 0.6);
    if (mat === S.SHIRT_A || mat === S.SHIRT_B) {
      // as mangas da camisa
      d = smin(d, sdRoundBox(x, y, z - sway, cx, top + 7, LINE_Z, hw + 9, 6, 0.8, 0.6), 1);
      d = smax(d, -sdRoundBox(x, y, z, cx, top - 1, LINE_Z, 5, 3, 3, 1), 0.4);
    }
    add(d, mat);
    for (const px of [cx - hw + 3, cx + hw - 3]) add(sdRoundBox(x, y, z, px, top - 1, LINE_Z + 0.6, 1.2, 3, 1.2, 0.3), S.PEG);
  }
}

// ------------------------------------------------------------------ a casa da vó (à direita)
const HOUSE_X = 760;
function house(x, y, z) {
  add(Math.max(HOUSE_X - x, Math.abs(z - (WALL_Z + 30)) - 34, 8 - y), S.HOUSE);
  add(sdRoundBox(x, y, z, HOUSE_X + 120, FLOOR - 6, WALL_Z + 66, 130, 6, 4, 0.6), S.STEP);
  add(sdRoundBox(x, y, z, HOUSE_X + 120, 6, WALL_Z + 40, 140, 6, 42, 1), S.ROOF);
  // a janela de madeira (as duas folhas abertas) e a porta
  add(sdRoundBox(x, y, z, 820, 92, WALL_Z + 64.5, 26, 26, 1.2, 0.5), S.HOUSE_TRIM);
  add(sdRoundBox(x, y, z, 820, 92, WALL_Z + 65.4, 20, 20, 0.8, 0.4), S.DOOR);
  for (const sx of [784, 856]) add(sdRoundBox(x, y, z, sx, 92, WALL_Z + 66, 10, 22, 1, 0.4), S.SHUTTER);
  add(sdRoundBox(x, y, z, 920, FLOOR - 42, WALL_Z + 64.5, 26, 42, 1.2, 0.5), S.HOUSE_TRIM);
  add(sdRoundBox(x, y, z, 920, FLOOR - 42, WALL_Z + 65.4, 21, 38, 0.8, 0.4), S.DOOR);
}
function tank(x, y, z) {
  // o tanque de lavar de cimento, com o balde
  const cx = 712;
  const cz = 64;
  let d = sdRoundBox(x, y, z, cx, FLOOR - 30, cz, 30, 30, 20, 2);
  d = smax(d, -sdRoundBox(x, y, z, cx, FLOOR - 56, cz + 2, 26, 8, 15, 2), 0.6);
  add(d, S.TANK);
  add(smax(sdRoundCone(x, y, z, 668, FLOOR, 86, 668, FLOOR - 22, 86, 10, 12), -sdSphere(x, y, z, 668, FLOOR - 30, 86, 11), 0.4), S.BUCKET);
}

// ------------------------------------------------------------------ os vasos e a galinha
function pots(x, y, z) {
  for (const [px, pz, r, kind] of [
    [30, 86, 14, 'fern'],
    [66, 104, 11, 'plant'],
    [610, 100, 12, 'fern'],
    [980, 90, 14, 'plant'],
  ]) {
    add(sdRoundCone(x, y, z, px, FLOOR, pz, px, FLOOR - r * 1.6, pz, r * 0.62, r * 0.86), S.POT);
    if (kind === 'fern') {
      // a samambaia: as folhas saem para cima e caem por cima da beirada do vaso
      for (let k = 0; k < 10; k += 1) {
        const a = (k / 10) * Math.PI * 2;
        const mid = [px + Math.cos(a) * r * 1.1, FLOOR - r * 2.6, pz + Math.sin(a) * r * 0.8];
        const tip = [px + Math.cos(a) * r * 1.9, FLOOR - r * 1.1, pz + Math.sin(a) * r * 1.3];
        add(Math.min(sdCapsule(x, y, z, px, FLOOR - r * 1.6, pz, ...mid, 2.4), sdCapsule(x, y, z, ...mid, ...tip, 1.6)), S.FERN);
      }
    } else {
      // o comigo-ninguém-pode: folhas largas de pé, rajadas de branco
      for (let k = 0; k < 6; k += 1) {
        const a = (k - 2.5) * 0.42;
        const tip = [px + Math.sin(a) * r * 1.5, FLOOR - r * 4.2 + Math.abs(a) * 12, pz + Math.cos(a * 2) * 3];
        const base = [px, FLOOR - r * 1.6, pz];
        add(sdEllipsoid(x, y, z, (base[0] + tip[0]) / 2, (base[1] + tip[1]) / 2, pz, 5, Math.abs(tip[1] - base[1]) / 2, 2), hash2(Math.floor(x / 2), Math.floor(y / 3)) > 0.7 ? S.PLANT_W : S.PLANT);
      }
    }
  }
}
function hen(x, y, z) {
  const cx = 600;
  const cz = 130;
  add(sdEllipsoid(x, y, z, cx, FLOOR - 13, cz, 13, 10, 9), S.HEN);
  add(sdEllipsoid(x, y, z, cx - 12, FLOOR - 28, cz, 6, 7, 5), S.HEN);
  add(sdEllipsoid(x, y, z, cx + 12, FLOOR - 22, cz, 4, 9, 6), S.HEN);
  add(sdEllipsoid(x, y, z, cx - 12, FLOOR - 36, cz, 3, 3, 2), S.HEN_R);
  add(sdRoundCone(x, y, z, cx - 17, FLOOR - 29, cz, cx - 22, FLOOR - 28, cz, 1.6, 0.6), S.BEAK);
  for (const lx of [cx - 3, cx + 3]) add(sdCapsule(x, y, z, lx, FLOOR - 4, cz, lx, FLOOR, cz, 0.8), S.BEAK);
}

// ------------------------------------------------------------------ a cena
export function scene(x, y, z) {
  reset();
  add(z + 200, S.SKY);
  ground(x, y, z);
  group(x, y, z, [-100, WALL_TOP - 4, WALL_Z - 14, 1000, FLOOR, WALL_Z + 2], wall);
  group(x, y, z, [-60, -20, -40, 300, FLOOR, 90], tree);
  group(x, y, z, [POLES[0] - 6, 60, LINE_Z - 6, POLES[1] + 6, FLOOR, LINE_Z + 6], clothesline);
  group(x, y, z, [HOUSE_X - 4, -4, WALL_Z - 6, 1000, FLOOR, WALL_Z + 72], house);
  group(x, y, z, [650, FLOOR - 64, 40, 744, FLOOR, 100], tank);
  group(x, y, z, [0, FLOOR - 70, 60, 1010, FLOOR, 120], pots);
  group(x, y, z, [570, FLOOR - 44, 118, 630, FLOOR, 142], hen);
  return acc.D;
}
export const shade = (x, y, z) => Math.min(scene(x, y, z), tableD(x, y, z));

// ------------------------------------------------------------------ o sol da tarde (baixo, dourado)
export const LIGHTS = [{ p: [2600, -1500, 900], c: [1, 0.84, 0.6], k: 0.86, R: 1e7, shadow: true }];
export const AMB = [0.46, 0.45, 0.52];
export const EMISSIVE = new Set([S.SKY]);

const C = {
  [S.SKY]: ['#f0c890'], [S.FLOOR]: ['#a83a2a'], [S.WALL]: ['#e8dcc0'], [S.WALL_CAP]: ['#c8b898'], [S.TRUNK]: ['#6a4a2e'],
  [S.LEAF]: ['#3a8a32'], [S.LEAF_D]: ['#2a6a26'], [S.MANGO]: ['#8ac03a'], [S.MANGO_R]: ['#f0a02a'], [S.LINE]: ['#e8e8e8'],
  [S.SHIRT_A]: ['#e84a5a'], [S.SHIRT_B]: ['#4a7ad8'], [S.TOWEL]: ['#f0c838'], [S.SHEET]: ['#f4f4f0'], [S.PEG]: ['#d8a04a'],
  [S.HOUSE]: ['#7ab8d8'], [S.HOUSE_TRIM]: ['#f4f0e0'], [S.SHUTTER]: ['#2a6a3a'], [S.DOOR]: ['#7a4a26'], [S.TANK]: ['#b8b4a8'],
  [S.POT]: ['#b8582e'], [S.FERN]: ['#4aa83a'], [S.PLANT]: ['#2a7a3a'], [S.PLANT_W]: ['#d8e8b8'], [S.HEN]: ['#f4ece0'],
  [S.HEN_R]: ['#d82a1e'], [S.BEAK]: ['#e8a82a'], [S.GATE]: ['#2a2a30', 'metal'], [S.DRAIN]: ['#3a3a3a', 'metal'],
  [S.ROOF]: ['#a8482a'], [S.BUCKET]: ['#2a8ad8'], [S.STEP]: ['#c8c0b0'],
};

function decals(ctx) {
  // versão 4.1: o reboco (manchas, umidade no pé, escorrido debaixo da moldura, trincas)
  plaster(ctx, new Set([S.HOUSE, S.WALL]), { floor: FLOOR - 4, trim: S.HOUSE_TRIM, seed: 7 });
  const { W: w, H: h, mat, RAMP, tone } = ctx;
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      const p = y * w + x;
      const m = mat[p];
      if (m === S.SKY) {
        // o céu da tarde: dourado embaixo, azul-lilás em cima
        const t = Math.min(1, y / 70);
        const c = [Math.round(140 + t * 108), Math.round(170 + t * 32), Math.round(220 - t * 80)];
        ctx.set(p, c.map((v) => Math.min(255, v + (bayer(x, y) > 0.5 ? 3 : 0))));
      } else if (m === S.FLOOR) {
        // o cimento queimado: o brilho manchado e as rachaduras finas
        const n = hash2(Math.floor(x / 23), Math.floor(y / 9)) * 0.6 + hash2(Math.floor(x / 61), Math.floor(y / 21)) * 0.4;
        if (n > 0.72 && bayer(x, y) > 0.5) nudge(ctx, p, 1);
        else if (n < 0.22 && bayer(x, y) > 0.6) nudge(ctx, p, -1);
        const crack = Math.abs(x * 0.6 + y * 1.4 - 900 + Math.sin(y * 0.3) * 4) < 0.8 || Math.abs(x * -0.4 + y * 1.2 - 60 + Math.sin(x * 0.2) * 3) < 0.7;
        if (crack && y > 250) ctx.set(p, ctx.colorOf(p, RAMP[S.FLOOR], tone[p] - 2));
      } else if (m === S.WALL) {
        // o chapisco
        if (hash2(x, y) > 0.78) nudge(ctx, p, hash2(y, x) > 0.5 ? 1 : -1);
      } else if (m === S.TOWEL) {
        if ((y % 6) < 2) nudge(ctx, p, -1);
      } else if (m === S.SHEET) {
        if (Math.floor(x / 8 + y / 8) % 2 === 0 && bayer(x, y) > 0.6) ctx.set(p, ctx.colorOf(p, ctx.RAMP[S.SHIRT_B], tone[p] + 2));
      }
    }
}

export const PIXEL = {
  colors: C,
  steps: [0.2, 0.34, 0.48, 0.62, 0.84],
  dither: new Set([S.FLOOR, S.WALL, S.HOUSE, S.LEAF, S.LEAF_D, S.TANK]),
  spec: new Set([S.MANGO, S.MANGO_R, S.GATE, S.BUCKET, S.POT]),
  flats: new Set([S.FLOOR, S.SKY, S.WALL]),
  noEdge: new Set([S.FLOOR, S.SKY, S.WALL, S.WALL_CAP]),
  decals,
  vignette: { start: 0.62, k: 1.1, max: 0.45 },
};
