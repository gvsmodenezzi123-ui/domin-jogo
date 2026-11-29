// Versão 4.0: o Arraial, de noite. O terreiro de terra batida, o céu de noite com estrelas, a
// capelinha branca lá no fundo, os varais de bandeirinha atravessados em cima, a fogueira acesa à
// esquerda (as toras, as chamas e o brilho no chão), a barraca do QUENTÃO à direita (o caldeirão,
// as canecas e os cachos de milho), os fardos de feno de banco e o pau de sebo com a bandeira.
import { add, reset } from '../../kit.mjs';
import { sdCapsule, sdEllipsoid, sdRoundBox, sdRoundCone, sdSphere, smax, smin } from '../../sdf.mjs';
import { CAM, H, OX, W, WR, acc, group, proj, tableD } from '../common.mjs';
import { bayer, halo } from '../pixelpass.mjs';
import { hash2, nudge, textAt } from '../decals.mjs';

export { CAM, H, OX, W, WR };
export const FLOOR = 194;

export const S = {
  NIGHT: 60, DIRT: 61, CHAPEL: 62, CHAPEL_D: 63, CHAPEL_R: 64, CROSS: 65, LOG: 66, FLAME: 67, FLAME_C: 68, EMBER: 69,
  STRING: 70, FLAG_A: 71, FLAG_B: 72, FLAG_C: 73, FLAG_D: 74, FLAG_E: 75, POLE: 76, STALL: 77, STALL_ROOF: 78, POT: 79,
  MUG: 80, CORN: 81, CORN_H: 82, HAY: 83, HAY_D: 84, SIGN: 85, SIGN_E: 86, STONE: 87, BULB: 88, HILL: 89, PENNANT: 90,
};
const FIRE = { x: 70, z: 70 };

// ------------------------------------------------------------------ o fundo: o morro e a capelinha
function back(x, y, z) {
  add(Math.max(FLOOR - y, -90 - z), S.DIRT);
  const hill = FLOOR - 26 - Math.sin(x * 0.006 + 0.4) * 20 - Math.sin(x * 0.02) * 6;
  add(Math.max(Math.abs(z + 150) - 4, hill - y), S.HILL);
  // a capelinha: o corpo, o telhado de duas águas, a torre com a cruz e a porta
  const cx = 470;
  const cz = -110;
  add(sdRoundBox(x, y, z, cx, FLOOR - 34, cz, 46, 34, 20, 1), S.CHAPEL);
  const roof = Math.max(y - (FLOOR - 68) + Math.abs(x - cx) * 0.62 - 30, FLOOR - 70 - y - 0, Math.abs(z - cz) - 22, Math.abs(x - cx) - 52);
  add(roof, S.CHAPEL_R);
  add(sdRoundBox(x, y, z, cx, FLOOR - 112, cz + 4, 14, 28, 14, 1), S.CHAPEL);
  add(Math.max(y - (FLOOR - 140) + Math.abs(x - cx) * 1.4 - 14, FLOOR - 140 - y, Math.abs(z - (cz + 4)) - 15), S.CHAPEL_R);
  add(sdRoundBox(x, y, z, cx, FLOOR - 162, cz + 4, 1.2, 8, 1.2, 0.3), S.CROSS);
  add(sdRoundBox(x, y, z, cx, FLOOR - 166, cz + 4, 5, 1.2, 1.2, 0.3), S.CROSS);
  add(sdRoundBox(x, y, z, cx, FLOOR - 18, cz + 20.5, 10, 18, 0.8, 4), S.CHAPEL_D);
  add(sdRoundBox(x, y, z, cx, FLOOR - 118, cz + 18.5, 5, 7, 0.8, 4), S.CHAPEL_D);
}

// ------------------------------------------------------------------ as bandeirinhas
const STRINGS = [
  { a: [-80, 20, 20], b: [980, 30, 20] },
  { a: [-80, 44, -30], b: [980, 36, -30] },
  { a: [200, 10, 60], b: [700, 10, 60] },
];
const FLAGS = [S.FLAG_A, S.FLAG_B, S.FLAG_C, S.FLAG_D, S.FLAG_E];
function flags(x, y, z) {
  STRINGS.forEach((L, i) => {
    const [ax, ay, az] = L.a;
    const [bx, by, bz] = L.b;
    if (x < ax || x > bx) {
      add(Math.max(ax - x, x - bx), 0);
      return;
    }
    const t = (x - ax) / (bx - ax);
    const sy = ay + (by - ay) * t + Math.sin(t * Math.PI * 3) * 6 + 8;
    const sz = az + (bz - az) * t;
    if (Math.abs(z - sz) > 6) {
      add(Math.abs(z - sz) - 5, 0);
      return;
    }
    add(Math.hypot(y - sy, z - sz) - 0.5, S.STRING);
    // a bandeirinha: o retângulo com o recorte em V embaixo
    const k = Math.floor((x - ax) / 16);
    const fx = ax + k * 16 + 8;
    const fy = ay + (by - ay) * ((fx - ax) / (bx - ax)) + Math.sin(((fx - ax) / (bx - ax)) * Math.PI * 3) * 6 + 8;
    const lx = Math.abs(x - fx);
    const ly = y - fy;
    const d = Math.max(lx - 6, -ly, ly - 14 + (6 - lx) * 0.8, Math.abs(z - sz) - 0.4);
    add(d, FLAGS[(k + i * 2) % FLAGS.length]);
  });
}
// os paus que seguram os varais
function poles(x, y, z) {
  for (const [px, pz] of [
    [-60, 20],
    [960, 20],
    [190, 60],
    [710, 60],
  ])
    add(sdCapsule(x, y, z, px, FLOOR, pz, px, 0, pz, 2.4), S.POLE);
  // o pau de sebo com a bandeirinha no alto, lá atrás
  add(sdCapsule(x, y, z, 760, FLOOR, -60, 760, 30, -60, 2.2), S.POLE);
  add(Math.max(Math.abs(z + 60) - 0.4, 762 - x, x - 790, 32 - y, y - 48 + (x - 762) * 0.3), S.PENNANT);
}

// ------------------------------------------------------------------ a fogueira
function fire(x, y, z) {
  // as pedras em volta, as toras em pirâmide e as chamas
  for (let k = 0; k < 9; k += 1) {
    const a = (k / 9) * Math.PI * 2;
    add(sdEllipsoid(x, y, z, FIRE.x + Math.cos(a) * 28, FLOOR - 4, FIRE.z + Math.sin(a) * 16, 8, 6, 6), S.STONE);
  }
  for (let k = 0; k < 6; k += 1) {
    const a = (k / 6) * Math.PI * 2;
    add(sdCapsule(x, y, z, FIRE.x + Math.cos(a) * 26, FLOOR - 3, FIRE.z + Math.sin(a) * 15, FIRE.x + Math.cos(a) * 3, FLOOR - 62, FIRE.z + Math.sin(a) * 2, 3.8), S.LOG);
  }
  // as línguas de fogo: cones finos e tortos, cada um com a sua altura
  let f = 1e9;
  for (const [dx, dz, h, r, bend] of [
    [0, 6, 78, 9, 6],
    [-14, 8, 54, 7, -8],
    [14, 6, 62, 7, 9],
    [-6, 14, 44, 6, -4],
    [8, 14, 40, 6, 5],
    [-20, 4, 34, 5, -10],
    [21, 2, 38, 5, 10],
  ]) {
    const mid = [FIRE.x + dx + bend * 0.3, FLOOR - 8 - h * 0.5, FIRE.z + dz];
    const tip = [FIRE.x + dx * 0.4 + bend, FLOOR - 8 - h, FIRE.z + dz * 0.6];
    f = smin(f, Math.min(sdRoundCone(x, y, z, FIRE.x + dx, FLOOR - 8, FIRE.z + dz, ...mid, r, r * 0.7), sdRoundCone(x, y, z, ...mid, ...tip, r * 0.7, 0.6)), 3);
  }
  const hgt = FLOOR - y;
  add(f, hgt < 26 ? S.FLAME_C : hgt < 56 ? S.FLAME : S.EMBER);
}

// ------------------------------------------------------------------ a barraca do quentão
function stall(x, y, z) {
  const x0 = 720;
  const x1 = 980;
  for (const px of [x0 + 6, x1 - 6]) for (const pz of [10, 60]) add(sdCapsule(x, y, z, px, FLOOR, pz, px, 60, pz, 2.4), S.POLE);
  // o telhadinho de palha e o balcão de tábua
  add(Math.max(Math.abs(y - (56 - (z - 10) * 0.2)) - 3, x0 - 8 - x, x - x1 - 8, 2 - z, z - 68), S.STALL_ROOF);
  add(sdRoundBox(x, y, z, (x0 + x1) / 2, FLOOR - 36, 56, (x1 - x0) / 2 - 8, 36, 4, 1), S.STALL);
  add(sdRoundBox(x, y, z, (x0 + x1) / 2, FLOOR - 74, 50, (x1 - x0) / 2 - 2, 2.4, 12, 1), S.STALL);
  // o caldeirão e as canecas de barro
  add(smax(sdSphere(x, y, z, 800, FLOOR - 92, 48, 18), -sdSphere(x, y, z, 800, FLOOR - 104, 48, 16), 0.5), S.POT);
  for (let k = 0; k < 4; k += 1) add(sdRoundCone(x, y, z, 860 + k * 18, FLOOR - 77, 54, 860 + k * 18, FLOOR - 90, 54, 5, 5.6), S.MUG);
  // os cachos de milho pendurados no telhado
  for (const cx of [760, 820, 880, 940]) {
    for (let k = 0; k < 3; k += 1) {
      const dx = (k - 1) * 5;
      add(sdEllipsoid(x, y, z, cx + dx, 80, 62, 3, 9, 3), S.CORN);
      add(sdRoundCone(x, y, z, cx + dx, 72, 62, cx + dx * 1.6, 64, 62, 2.4, 1), S.CORN_H);
    }
  }
  // a placa
  add(sdRoundBox(x, y, z, 850, 40, 70, 64, 11, 1.2, 1), S.SIGN_E);
  add(sdRoundBox(x, y, z, 850, 40, 71.2, 60, 8, 0.6, 0.6), S.SIGN);
}
function hay(x, y, z) {
  for (const [cx, cz, top] of [
    [210, 92, 0],
    [258, 96, 0],
    [234, 94, 1],
  ]) {
    const cy = FLOOR - 13 - top * 26;
    add(sdRoundBox(x, y, z, cx, cy, cz, 24, 13, 15, 3), Math.abs(x - cx) > 16 ? S.HAY_D : S.HAY);
  }
}

// ------------------------------------------------------------------ a cena
export function scene(x, y, z) {
  reset();
  add(z + 400, S.NIGHT);
  back(x, y, z);
  group(x, y, z, [-90, 0, -40, 990, 70, 70], flags);
  group(x, y, z, [-70, -4, -70, 970, FLOOR, 70], poles);
  group(x, y, z, [FIRE.x - 40, FLOOR - 90, FIRE.z - 24, FIRE.x + 40, FLOOR, FIRE.z + 24], fire);
  group(x, y, z, [700, 24, 0, 1000, FLOOR, 76], stall);
  group(x, y, z, [180, FLOOR - 56, 74, 290, FLOOR, 114], hay);
  return acc.D;
}
export const shade = (x, y, z) => Math.min(scene(x, y, z), tableD(x, y, z));

// ------------------------------------------------------------------ a luz da fogueira (e um tanto da lua)
export const LIGHTS = [
  { p: [FIRE.x, FLOOR - 40, FIRE.z], c: [1, 0.6, 0.26], k: 2.2, R: 420, shadow: true },
  { p: [850, 50, 60], c: [1, 0.8, 0.5], k: 0.7, R: 200 },
  { p: [450, -2000, -900], c: [0.5, 0.6, 1], k: 0.22, R: 1e7 },
];
export const AMB = [0.08, 0.08, 0.14];
export const EMISSIVE = new Set([S.NIGHT, S.FLAME, S.FLAME_C, S.EMBER, S.CHAPEL_D, S.SIGN]);

const C = {
  [S.NIGHT]: ['#0c1030'], [S.DIRT]: ['#8a5a32'], [S.CHAPEL]: ['#e8e4d8'], [S.CHAPEL_D]: ['#ffc860', 'glow'], [S.CHAPEL_R]: ['#9a3a22'],
  [S.CROSS]: ['#e8e4d8'], [S.LOG]: ['#5a3a1e'], [S.FLAME]: ['#ff8a1e', 'glow'], [S.FLAME_C]: ['#ffd860', 'glow'], [S.EMBER]: ['#ff5a1e', 'glow'],
  [S.STRING]: ['#e8e0c8'], [S.FLAG_A]: ['#e83a3a'], [S.FLAG_B]: ['#f0c828'], [S.FLAG_C]: ['#3a8ae8'], [S.FLAG_D]: ['#3ab85a'],
  [S.FLAG_E]: ['#e85ab8'], [S.POLE]: ['#7a5a3a'], [S.STALL]: ['#9a6a3a'], [S.STALL_ROOF]: ['#c8a050'], [S.POT]: ['#2a2a2e', 'metal'],
  [S.MUG]: ['#b8582e'], [S.CORN]: ['#f0c838'], [S.CORN_H]: ['#c8b880'], [S.HAY]: ['#e0b850'], [S.HAY_D]: ['#b88a30'],
  [S.SIGN]: ['#f4e0b0', 'glow'], [S.SIGN_E]: ['#6a3a1a'], [S.STONE]: ['#6a6a70'], [S.BULB]: ['#fff0b0', 'glow'], [S.HILL]: ['#141c2a'],
  [S.PENNANT]: ['#e83a3a'],
};

function decals(ctx) {
  const { W: w, H: h, mat, RAMP, tone } = ctx;
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      const p = y * w + x;
      const m = mat[p];
      if (m === S.NIGHT) {
        const star = hash2(x, y) > 0.993;
        ctx.set(p, star ? [240, 236, 255] : [12 + Math.round(y * 0.08), 16 + Math.round(y * 0.08), 44 + Math.round(y * 0.12)]);
      } else if (m === S.DIRT) {
        if (hash2(x, y) > 0.8) nudge(ctx, p, hash2(y, x) > 0.5 ? 1 : -1);
        if (hash2(Math.floor(x / 3), Math.floor(y / 2)) > 0.996) ctx.set(p, ctx.colorOf(p, RAMP[S.HAY], tone[p]));
      } else if (m === S.HAY || m === S.HAY_D || m === S.STALL_ROOF) {
        if (hash2(x, 9) > 0.6) nudge(ctx, p, -1);
      }
    }
  textAt(ctx, 'QUENTAO', 850, 35, 72, [168, 40, 24], new Set([S.SIGN]), 2);
}
function post(ctx) {
  halo(ctx, ...proj(FIRE.x, FLOOR - 40, FIRE.z), 120, [255, 150, 60], 0.45);
  halo(ctx, ...proj(470, FLOOR - 18, -90), 24, [255, 200, 110], 0.4);
  // as fagulhas subindo da fogueira
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const [fx, fy] = proj(FIRE.x, FLOOR - 80, FIRE.z);
  for (let i = 0; i < 26; i += 1) {
    const x = Math.round(fx + (rnd() - 0.5) * 60);
    const y = Math.round(fy - rnd() * 70);
    if (x >= 0 && y >= 0 && x < ctx.W && y < ctx.H) ctx.set(y * ctx.W + x, rnd() > 0.5 ? [255, 210, 90] : [255, 120, 40]);
  }
}

export const PIXEL = {
  colors: C,
  dither: new Set([S.DIRT, S.CHAPEL, S.HAY, S.STALL]),
  spec: new Set([S.POT, S.MUG, S.STONE]),
  flats: new Set([S.DIRT, S.NIGHT, S.HILL]),
  noEdge: new Set([S.DIRT, S.NIGHT, S.HILL, S.FLAME, S.FLAME_C]),
  decals,
  post,
};
