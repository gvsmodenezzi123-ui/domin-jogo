// Versão 4.0: o Convés do Gaiola, no entardecer. O barco de rio: o assoalho de tábua pintada, o
// guarda-corpo branco com o rio largo atrás (a mata na outra margem e o sol se pondo), o teto do
// convés de cima com as vigas, as redes coloridas atadas de um lado e do outro, a boia salva-vidas
// no esteio, a placa com o nome do barco, o lampião, o isopor e o cacho de banana.
import { add, reset } from '../../kit.mjs';
import { sdCapsule, sdEllipsoid, sdRoundBox, sdRoundCone, sdSphere, smax } from '../../sdf.mjs';
import { CAM, H, OX, W, WR, acc, group, proj, tableD } from '../common.mjs';
import { bayer, halo } from '../pixelpass.mjs';
import { floorGrid, hash2, nudge, textAt } from '../decals.mjs';

export { CAM, H, OX, W, WR };
export const FLOOR = 194;
const RAIL_Z = 0;
const RAIL_TOP = 132;
const CEIL = 6;

export const S = {
  SKY: 60, WATER: 61, FOREST: 62, DECK: 63, RAIL: 64, RAIL_B: 65, POST: 66, CEIL: 67, BEAM: 68, NET_A: 69, NET_B: 70,
  NET_C: 71, NET_D: 72, ROPE: 73, BUOY: 74, BUOY_W: 75, PLATE: 76, PLATE_E: 77, LAMP: 78, LAMP_G: 79, COOLER: 80,
  COOLER_L: 81, BANANA: 82, STEM: 83, SUN: 84, BARREL: 85, BARREL_B: 86, HULL: 87,
};

// ------------------------------------------------------------------ o rio lá fora
function outside(x, y, z) {
  // a água (um plano deitado lá embaixo, até longe) e a mata da outra margem
  add(Math.max(FLOOR + 60 - y, z + 40), S.WATER);
  const top = 196 + Math.sin(x * 0.05) * 7 + Math.sin(x * 0.13 + 2) * 5 + (hash2(Math.floor(x / 6), 1) - 0.5) * 7;
  add(Math.max(Math.abs(z + 150) - 4, top - y, y - (FLOOR + 62)), S.FOREST);
}

// ------------------------------------------------------------------ o convés
function deck(x, y, z) {
  add(Math.max(FLOOR - y, RAIL_Z - 4 - z), S.DECK);
  // a borda do casco por fora, embaixo do guarda-corpo
  add(sdRoundBox(x, y, z, W / 2, FLOOR + 6, RAIL_Z - 6, W + 200, 10, 4, 1), S.HULL);
}
function railing(x, y, z) {
  // o corrimão, a travessa do meio e os balaústres a cada 24
  add(sdRoundBox(x, y, z, W / 2, RAIL_TOP, RAIL_Z, W + 200, 2.6, 3, 1), S.RAIL);
  add(sdRoundBox(x, y, z, W / 2, (RAIL_TOP + FLOOR) / 2, RAIL_Z, W + 200, 1.4, 1.6, 0.6), S.RAIL_B);
  const bx = Math.round(x / 24) * 24;
  add(sdRoundBox(x, y, z, bx, (RAIL_TOP + FLOOR) / 2, RAIL_Z, 1.6, (FLOOR - RAIL_TOP) / 2, 1.6, 0.5), S.RAIL_B);
}
const POSTS = [40, 300, 600, 860];
function frame(x, y, z) {
  // o teto do convés de cima e as vigas atravessadas
  add(Math.max(y - CEIL, -40 - z, z - 12), S.CEIL);
  for (const px of POSTS) add(sdRoundBox(x, y, z, px, (CEIL + FLOOR) / 2, RAIL_Z + 4, 5, (FLOOR - CEIL) / 2, 5, 1), S.POST);
  for (const bz of [RAIL_Z + 6]) add(sdRoundBox(x, y, z, W / 2, CEIL + 4, bz, W + 200, 4, 4, 1), S.BEAM);
}

// ------------------------------------------------------------------ as redes
const NETS = [
  { a: [40, 22, 8], b: [300, 22, 8], sag: 58, mat: [S.NET_A, S.NET_B] },
  { a: [-60, 30, 30], b: [40, 30, 10], sag: 40, mat: [S.NET_C, S.NET_D] },
  { a: [600, 22, 8], b: [860, 22, 8], sag: 54, mat: [S.NET_B, S.NET_C] },
  { a: [860, 30, 10], b: [960, 30, 30], sag: 40, mat: [S.NET_D, S.NET_A] },
];
function nets(x, y, z) {
  for (const N of NETS) {
    const [ax, ay, az] = N.a;
    const [bx, by, bz] = N.b;
    if (x < ax - 4 || x > bx + 4) continue;
    const t = (x - ax) / (bx - ax);
    const tt = Math.max(0, Math.min(1, t));
    // as cordas das pontas e o pano: uma rede caída (a curva de baixo) com largura
    const yLow = ay + Math.sin(tt * Math.PI) * N.sag;
    const zc = az + (bz - az) * tt;
    const width = 4 + Math.sin(tt * Math.PI) * 14;
    const cloth = Math.max(Math.abs(z - zc) - width, Math.abs(y - (yLow - Math.sin(tt * Math.PI) * 4)) - 3.2 - Math.sin(tt * Math.PI) * 2, ax + 30 - x, x - (bx - 30));
    add(cloth * 0.8, Math.floor((x - ax) / 14) % 2 ? N.mat[0] : N.mat[1]);
    // as cordas (das pontas até o pano)
    for (const [ex, ey, sx2] of [
      [ax, ay, ax + 32],
      [bx, by, bx - 32],
    ]) {
      const y2 = ay + Math.sin(((sx2 - ax) / (bx - ax)) * Math.PI) * N.sag - 4;
      add(sdCapsule(x, y, z, ex, ey, az, sx2, y2, zc, 0.6), S.ROPE);
    }
  }
}

// ------------------------------------------------------------------ as coisas do convés
function buoy(x, y, z) {
  const cx = 300;
  const cy = 88;
  const cz = RAIL_Z + 10;
  const r = Math.hypot(x - cx, y - cy);
  const d = Math.hypot(r - 13, z - cz) - 4.6;
  const seg = Math.floor(((Math.atan2(y - cy, x - cx) + Math.PI) / (Math.PI * 2)) * 8);
  add(d, seg % 2 ? S.BUOY : S.BUOY_W);
}
function plate(x, y, z) {
  add(sdRoundBox(x, y, z, 450, CEIL + 20, 6, 96, 10, 1.4, 1), S.PLATE_E);
  add(sdRoundBox(x, y, z, 450, CEIL + 20, 7.4, 92, 7.4, 0.6, 0.6), S.PLATE);
}
function lamp(x, y, z) {
  const cx = 600;
  const cz = 10;
  add(sdCapsule(x, y, z, cx, CEIL + 8, cz, cx, CEIL + 26, cz, 0.6), S.ROPE);
  add(sdRoundBox(x, y, z, cx, CEIL + 30, cz, 5, 2, 5, 1), S.LAMP);
  add(sdEllipsoid(x, y, z, cx, CEIL + 40, cz, 5, 8, 5), S.LAMP_G);
  add(sdRoundBox(x, y, z, cx, CEIL + 50, cz, 6, 2, 6, 1), S.LAMP);
}
function cargo(x, y, z) {
  // o isopor e o tambor azul de água
  add(sdRoundBox(x, y, z, 70, FLOOR - 16, 88, 28, 16, 16, 3), S.COOLER);
  add(sdRoundBox(x, y, z, 70, FLOOR - 33, 88, 29, 2.6, 17, 2), S.COOLER_L);
  const d = sdRoundBox(x, y, z, 900, FLOOR - 34, 82, 20, 34, 20, 8);
  add(d, Math.abs(y - (FLOOR - 50)) < 2.4 || Math.abs(y - (FLOOR - 18)) < 2.4 ? S.BARREL_B : S.BARREL);
}
function bananas(x, y, z) {
  // o cacho pendurado na viga (o talo e as pencas em volta)
  const cx = 120;
  const cz = 12;
  add(sdCapsule(x, y, z, cx, CEIL + 8, cz, cx, CEIL + 70, cz, 2.4), S.STEM);
  for (let k = 0; k < 24; k += 1) {
    const a = (k / 6) * Math.PI * 2 + Math.floor(k / 6) * 0.5;
    const yy = CEIL + 26 + Math.floor(k / 6) * 10;
    add(sdRoundCone(x, y, z, cx + Math.cos(a) * 4, yy, cz + Math.sin(a) * 4, cx + Math.cos(a) * 12, yy - 8, cz + Math.sin(a) * 12, 2.2, 2.8), S.BANANA);
  }
}

// ------------------------------------------------------------------ a cena
export function scene(x, y, z) {
  reset();
  add(z + 400, S.SKY);
  group(x, y, z, [-200, 170, -170, 1100, FLOOR + 80, -30], outside);
  deck(x, y, z);
  group(x, y, z, [-100, RAIL_TOP - 4, RAIL_Z - 4, 1000, FLOOR, RAIL_Z + 4], railing);
  group(x, y, z, [-100, -40, -40, 1000, FLOOR, 20], frame);
  group(x, y, z, [-70, 18, 0, 970, 100, 40], nets);
  group(x, y, z, [280, 68, RAIL_Z + 2, 320, 108, RAIL_Z + 18], buoy);
  group(x, y, z, [350, CEIL + 8, 3, 550, CEIL + 32, 10], plate);
  group(x, y, z, [590, CEIL + 6, 2, 610, CEIL + 54, 18], lamp);
  group(x, y, z, [36, FLOOR - 40, 68, 104, FLOOR, 108], (a, b, c) => cargo(a, b, c));
  group(x, y, z, [876, FLOOR - 72, 58, 924, FLOOR, 106], (a, b, c) => cargo(a, b, c));
  group(x, y, z, [100, CEIL + 4, -4, 140, CEIL + 80, 28], bananas);
  return acc.D;
}
export const shade = (x, y, z) => Math.min(scene(x, y, z), tableD(x, y, z));

// ------------------------------------------------------------------ o sol se pondo (baixo, atrás) e o lampião
export const LIGHTS = [
  { p: [600, 120, -3000], c: [1, 0.62, 0.36], k: 0.9, R: 1e7, shadow: true },
  { p: [600, CEIL + 40, 18], c: [1, 0.78, 0.46], k: 0.6, R: 160 },
];
export const AMB = [0.34, 0.3, 0.38];
export const EMISSIVE = new Set([S.SKY, S.WATER, S.FOREST, S.LAMP_G]);

const C = {
  [S.SKY]: ['#f0a060'], [S.WATER]: ['#c87a50'], [S.FOREST]: ['#24342a'], [S.DECK]: ['#3a7a6a'], [S.RAIL]: ['#f0ece0'],
  [S.RAIL_B]: ['#e0dccc'], [S.POST]: ['#e8e4d4'], [S.CEIL]: ['#d8d0bc'], [S.BEAM]: ['#c8beaa'], [S.NET_A]: ['#e83a5a'],
  [S.NET_B]: ['#f0c838'], [S.NET_C]: ['#3aa0d8'], [S.NET_D]: ['#4ac85a'], [S.ROPE]: ['#c8a46a'], [S.BUOY]: ['#e8461e'],
  [S.BUOY_W]: ['#f4f0e8'], [S.PLATE]: ['#1e4a8a'], [S.PLATE_E]: ['#f0ece0'], [S.LAMP]: ['#3a3a3e', 'metal'], [S.LAMP_G]: ['#ffd890', 'glow'],
  [S.COOLER]: ['#f0f0ec'], [S.COOLER_L]: ['#e83a2a'], [S.BANANA]: ['#9ac83a'], [S.STEM]: ['#6a5a2a'], [S.SUN]: ['#fff0b0'],
  [S.BARREL]: ['#2a5ac8'], [S.BARREL_B]: ['#1a3a8a'], [S.HULL]: ['#2a5a8a'],
};

const SUN = [700, 58];
function decals(ctx) {
  const { W: w, H: h, mat, RAMP, tone } = ctx;
  const [sx, sy] = [SUN[0] + OX - 72 + 72, SUN[1]];
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      const p = y * w + x;
      const m = mat[p];
      if (m === S.SKY) {
        // o entardecer: laranja forte embaixo, rosa e roxo em cima; o sol redondo
        const t = Math.max(0, Math.min(1, (y - 20) / 140));
        const c = [Math.round(120 + t * 135), Math.round(80 + t * 90), Math.round(150 - t * 70)];
        const r = Math.hypot(x - sx, y - sy);
        if (r < 18) ctx.set(p, [255, 236, 170]);
        else ctx.set(p, c.map((v) => Math.min(255, v + (r < 40 && bayer(x, y) > r / 40 ? 30 : 0))));
      } else if (m === S.WATER) {
        // o rio: o reflexo do sol tremendo em riscos e as marolas
        const near = Math.abs(x - sx) < 26 - (y - 200) * 0.05;
        const wave = Math.sin(x * 0.09 + y * 1.3) > 0.85;
        const base = [Math.round(150 - (y - 180) * 0.4), Math.round(90 - (y - 180) * 0.2), Math.round(86 + (y - 180) * 0.1)];
        ctx.set(p, near && wave ? [255, 220, 150] : wave ? base.map((v) => v + 26) : base);
      } else if (m === S.FOREST) {
        ctx.set(p, hash2(x, y) > 0.8 ? [40, 58, 44] : [28, 40, 32]);
      }
    }
  // o assoalho: tábuas ao comprido (para o fundo), pintadas de verde gasto
  floorGrid(
    ctx,
    new Set([S.DECK]),
    FLOOR,
    26,
    140,
    (p, seam, col, run, wx, wz, x, y) => {
      let t = tone[p];
      if (seam) t -= 2;
      else if (hash2(col, run) > 0.7 && bayer(x, y) > 0.5) t += 1;
      ctx.set(p, ctx.colorOf(p, RAMP[S.DECK], t));
    },
  );
  textAt(ctx, 'N/M ESTRELA DO RIO', 450, CEIL + 16, 8, [244, 240, 224], new Set([S.PLATE]), 2);
}
function post(ctx) {
  halo(ctx, ...proj(600, CEIL + 40, 10), 50, [255, 200, 120], 0.35);
}

export const PIXEL = {
  colors: C,
  steps: [0.2, 0.34, 0.48, 0.62, 0.84],
  dither: new Set([S.DECK, S.CEIL, S.RAIL]),
  spec: new Set([S.BUOY, S.COOLER, S.LAMP, S.BARREL]),
  flats: new Set([S.DECK, S.SKY, S.WATER, S.FOREST]),
  noEdge: new Set([S.DECK, S.SKY, S.WATER, S.FOREST, S.CEIL]),
  decals,
  post,
  vignette: { start: 0.6, k: 1.2, max: 0.5 },
};
