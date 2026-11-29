// Versão 4.0: a Rodoviária, de madrugada. O saguão: o piso de granilite encerado (o brilho das
// luminárias nele), a parede de vidro com a plataforma e o ônibus parado lá fora no escuro (os
// faróis acesos), o painel de horários com as letras âmbar, o relógio redondo, as cadeiras de
// longarina azuis dos dois lados, a lanchonete à direita (o balcão de fórmica, a estufa de
// salgado, a máquina de café, a placa LANCHES), a lixeira e as luminárias de tubo no teto.
import { add, reset } from '../../kit.mjs';
import { sdCapsule, sdEllipsoid, sdRoundBox, sdRoundCone, sdSphere, smax } from '../../sdf.mjs';
import { CAM, H, OX, W, WR, acc, group, proj, tableD } from '../common.mjs';
import { bayer, halo } from '../pixelpass.mjs';
import { floorGrid, hash2, nudge, textAt } from '../decals.mjs';

export { CAM, H, OX, W, WR };
export const FLOOR = 194;
const WALL_Z = 0;

export const S = {
  NIGHT: 60, FLOOR: 61, WALL: 62, WALL_LOW: 63, GLASS_F: 64, BUS: 65, BUS_W: 66, BUS_L: 67, BUS_S: 68, PLATFORM: 69,
  BOARD: 70, BOARD_F: 71, CLOCK: 72, CLOCK_R: 73, SEAT: 74, SEAT_LEG: 75, COUNTER: 76, COUNTER_T: 77, CASE: 78, CASE_G: 79,
  SNACK: 80, MACHINE: 81, MACHINE_R: 82, SIGN: 83, SIGN_E: 84, BIN: 85, TUBE: 86, TUBE_H: 87, CEIL: 88, BAG: 89, TICKET: 90,
  LAMPPOST: 91, POST_L: 92, WHEEL: 93,
};

// ------------------------------------------------------------------ lá fora: a noite, a plataforma, o ônibus
function outside(x, y, z) {
  add(Math.max(FLOOR + 12 - y, z + 30), S.PLATFORM);
  // o ônibus de lado: a lataria, as janelas escuras, a faixa e os faróis
  const bx0 = 180;
  const bx1 = 720;
  const bz = -110;
  if (x > bx0 - 20 && x < bx1 + 20) {
    add(sdRoundBox(x, y, z, (bx0 + bx1) / 2, 166, bz, (bx1 - bx0) / 2, 32, 18, 7), S.BUS);
    add(sdRoundBox(x, y, z, (bx0 + bx1) / 2 + 20, 152, bz + 17, (bx1 - bx0) / 2 - 40, 9, 2, 2), S.BUS_W);
    add(sdRoundBox(x, y, z, (bx0 + bx1) / 2, 176, bz + 17.6, (bx1 - bx0) / 2 - 4, 2.6, 1.4, 1), S.BUS_S);
    add(sdSphere(x, y, z, bx1 - 6, 186, bz + 16, 4.4), S.BUS_L);
    for (const wx of [bx0 + 70, bx1 - 80]) add(smax(sdSphere(x, y, z, wx, 198, bz + 14, 10), Math.abs(z - (bz + 14)) - 6, 0.5), S.WHEEL);
  }
  // o poste da plataforma
  add(sdCapsule(x, y, z, 700, FLOOR + 12, -60, 700, 110, -60, 2.4), S.LAMPPOST);
  add(sdEllipsoid(x, y, z, 700, 108, -60, 8, 4, 6), S.POST_L);
}

// ------------------------------------------------------------------ o saguão
function hall(x, y, z) {
  add(Math.max(FLOOR - y, WALL_Z - z), S.FLOOR);
  // a parede: em cima o painel de reboco, embaixo a faixa de azulejo; no meio o vidro (vão)
  const glass = x > 140 && x < 760 && y > 42 && y < FLOOR - 34;
  const wall = Math.max(Math.abs(z - (WALL_Z - 3)) - 3, -y - 60);
  add(glass ? Math.max(wall, Math.min(x - 140, 760 - x, y - 42, FLOOR - 34 - y)) : wall, y > FLOOR - 34 ? S.WALL_LOW : S.WALL);
  // o caixilho da vidraça: as colunas de alumínio a cada 124
  if (x > 132 && x < 768 && y > 34 && y < FLOOR - 26) {
    const mx = 140 + Math.round((x - 140) / 124) * 124;
    add(sdRoundBox(x, y, z, mx, (42 + FLOOR - 34) / 2, WALL_Z, 3, (FLOOR - 76) / 2 + 4, 3, 0.6), S.GLASS_F);
    add(sdRoundBox(x, y, z, 450, 40, WALL_Z, 312, 3, 3, 0.6), S.GLASS_F);
    add(sdRoundBox(x, y, z, 450, FLOOR - 32, WALL_Z, 312, 3, 3, 0.6), S.GLASS_F);
  }
}
function board(x, y, z) {
  // o painel de horários pendurado no alto, no meio
  add(sdRoundBox(x, y, z, 450, 18, 14, 150, 13, 3, 1), S.BOARD_F);
  add(sdRoundBox(x, y, z, 450, 18, 17.2, 145, 10, 0.4, 0.4), S.BOARD);
  for (const cx of [330, 570]) add(sdCapsule(x, y, z, cx, -40, 14, cx, 6, 14, 0.8), S.SEAT_LEG);
}
function clock(x, y, z) {
  const cx = 70;
  const cy = 70;
  add(Math.max(Math.hypot(x - cx, y - cy) - 18, Math.abs(z - 3) - 2), S.CLOCK_R);
  add(Math.max(Math.hypot(x - cx, y - cy) - 15, Math.abs(z - 4.6) - 1), S.CLOCK);
}
function tubes(x, y, z) {
  // as luminárias de tubo, compridas, penduradas de lado
  for (const [cx, cz] of [
    [200, 40],
    [700, 40],
  ]) {
    add(sdRoundBox(x, y, z, cx, -4, cz, 70, 3, 6, 1), S.TUBE_H);
    add(sdCapsule(x, y, z, cx - 64, 0, cz, cx + 64, 0, cz, 2.2), S.TUBE);
  }
}

// ------------------------------------------------------------------ as cadeiras de longarina
function seats(x, y, z, x0, n, cz) {
  const sw = 26;
  for (let k = 0; k < n; k += 1) {
    const cx = x0 + k * (sw + 2);
    add(sdRoundBox(x, y, z, cx, FLOOR - 40, cz, sw / 2, 2.4, 13, 2), S.SEAT);
    add(sdRoundBox(x, y, z, cx, FLOOR - 58, cz - 13, sw / 2, 15, 2.2, 3), S.SEAT);
  }
  const xa = x0 - sw / 2;
  const xb = x0 + (n - 1) * (sw + 2) + sw / 2;
  add(sdRoundBox(x, y, z, (xa + xb) / 2, FLOOR - 35, cz, (xb - xa) / 2, 2, 3, 0.8), S.SEAT_LEG);
  for (const lx of [xa + 8, xb - 8]) add(sdRoundBox(x, y, z, lx, FLOOR - 18, cz, 2, 18, 10, 0.8), S.SEAT_LEG);
}
function waiting(x, y, z) {
  seats(x, y, z, 30, 4, 54);
  // a mala e a sacola de quem cochila
  add(sdRoundBox(x, y, z, 150, FLOOR - 18, 74, 16, 18, 8, 3), S.BAG);
  add(sdCapsule(x, y, z, 142, FLOOR - 40, 74, 158, FLOOR - 40, 74, 1.4), S.SEAT_LEG);
}

// ------------------------------------------------------------------ a lanchonete
function snackBar(x, y, z) {
  const x0 = 760;
  const x1 = 1000;
  add(sdRoundBox(x, y, z, (x0 + x1) / 2, FLOOR - 28, 46, (x1 - x0) / 2, 28, 16, 1.5), S.COUNTER);
  add(sdRoundBox(x, y, z, (x0 + x1) / 2, FLOOR - 57, 44, (x1 - x0) / 2 + 3, 2.4, 19, 1), S.COUNTER_T);
  // a estufa de salgado (vidro curvo) com as coxinhas e os pastéis
  add(sdRoundBox(x, y, z, 820, FLOOR - 72, 44, 40, 14, 14, 4), S.CASE);
  add(sdRoundBox(x, y, z, 820, FLOOR - 72, 44, 37, 11.5, 11.5, 3), S.CASE_G);
  for (let k = 0; k < 5; k += 1) {
    const sx = 792 + k * 14;
    add(k % 2 ? sdRoundBox(x, y, z, sx, FLOOR - 64, 46, 5, 2.4, 4, 2) : sdRoundCone(x, y, z, sx, FLOOR - 62, 46, sx, FLOOR - 72, 46, 4.4, 2), S.SNACK);
  }
  // a máquina de café
  add(sdRoundBox(x, y, z, 920, FLOOR - 82, 40, 20, 24, 12, 2), S.MACHINE);
  add(sdRoundBox(x, y, z, 920, FLOOR - 90, 52.4, 14, 8, 0.6, 0.4), S.MACHINE_R);
  // a placa LANCHES
  add(sdRoundBox(x, y, z, 880, 58, 8, 80, 14, 2, 1), S.SIGN_E);
  add(sdRoundBox(x, y, z, 880, 58, 10.2, 76, 11, 0.6, 0.6), S.SIGN);
}
function bin(x, y, z) {
  add(smax(sdRoundCone(x, y, z, 720, FLOOR, 96, 720, FLOOR - 40, 96, 11, 13), -sdSphere(x, y, z, 720, FLOOR - 46, 96, 12), 0.4), S.BIN);
}

// ------------------------------------------------------------------ a cena
export function scene(x, y, z) {
  reset();
  add(z + 300, S.NIGHT);
  group(x, y, z, [100, 20, -140, 900, FLOOR + 30, -26], outside);
  hall(x, y, z);
  group(x, y, z, [290, -44, 8, 610, 34, 22], board);
  group(x, y, z, [48, 48, 0, 92, 92, 8], clock);
  group(x, y, z, [120, -10, 30, 780, 10, 50], tubes);
  group(x, y, z, [0, FLOOR - 80, 36, 172, FLOOR, 86], waiting);
  group(x, y, z, [756, 40, 4, 1004, FLOOR, 66], snackBar);
  group(x, y, z, [704, FLOOR - 44, 80, 736, FLOOR, 112], bin);
  return acc.D;
}
export const shade = (x, y, z) => Math.min(scene(x, y, z), tableD(x, y, z));

// ------------------------------------------------------------------ a luz fria das luminárias
export const LIGHTS = [
  { p: [200, 4, 30], c: [0.86, 0.96, 1], k: 0.5, R: 480 },
  { p: [700, 4, 30], c: [0.86, 0.96, 1], k: 0.5, R: 480 },
  { p: [450, 160, -100], c: [1, 0.86, 0.6], k: 0.5, R: 260 },
];
export const AMB = [0.17, 0.18, 0.24];
export const EMISSIVE = new Set([S.NIGHT, S.BOARD, S.TUBE, S.BUS_L, S.POST_L, S.CLOCK, S.SIGN, S.MACHINE_R]);

const C = {
  [S.NIGHT]: ['#0e1430'], [S.FLOOR]: ['#a8a49a'], [S.WALL]: ['#d8d4c4'], [S.WALL_LOW]: ['#5a8a7a'], [S.GLASS_F]: ['#b8bcc4', 'metal'],
  [S.BUS]: ['#e8e4dc'], [S.BUS_W]: ['#1a2a3a'], [S.BUS_L]: ['#fff4c0', 'glow'], [S.BUS_S]: ['#d82a2a'], [S.PLATFORM]: ['#3a3a44'],
  [S.BOARD]: ['#140c06', 'glow'], [S.BOARD_F]: ['#2a2a2e', 'metal'], [S.CLOCK]: ['#f4f0e0', 'glow'], [S.CLOCK_R]: ['#2a2a2e', 'metal'],
  [S.SEAT]: ['#2a5ac8'], [S.SEAT_LEG]: ['#8a8e96', 'metal'], [S.COUNTER]: ['#c83a2a'], [S.COUNTER_T]: ['#e8e0c8'], [S.CASE]: ['#c8ccd0', 'metal'],
  [S.CASE_G]: ['#a8d0d8', 'metal'], [S.SNACK]: ['#e0902a'], [S.MACHINE]: ['#2a2a2e', 'metal'], [S.MACHINE_R]: ['#e83a2a', 'glow'],
  [S.SIGN]: ['#fff0c0', 'glow'], [S.SIGN_E]: ['#c82a1e'], [S.BIN]: ['#3a6a3a'], [S.TUBE]: ['#f4fcff', 'glow'], [S.TUBE_H]: ['#c8ccd0', 'metal'],
  [S.CEIL]: ['#e8e4d8'], [S.BAG]: ['#7a3a2a'], [S.TICKET]: ['#f4f0e0'], [S.LAMPPOST]: ['#3a3a44', 'metal'], [S.POST_L]: ['#ffd890', 'glow'], [S.WHEEL]: ['#141418'],
};

function decals(ctx) {
  const { W: w, H: h, mat, RAMP, tone } = ctx;
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      const p = y * w + x;
      if (mat[p] === S.NIGHT) {
        // a noite: azul-marinho com umas estrelas
        const star = hash2(x, y) > 0.996;
        ctx.set(p, star ? [220, 224, 255] : [14 + Math.round(y * 0.05), 20 + Math.round(y * 0.06), 48 + Math.round(y * 0.08)]);
      }
    }
  // o granilite: placas grandes, as juntas de latão e os pontinhos
  floorGrid(
    ctx,
    new Set([S.FLOOR]),
    FLOOR,
    60,
    60,
    (p, seam, col, run, wx, wz, x, y) => {
      let t = tone[p];
      if (seam) t -= 1;
      else if (hash2(x, y) > 0.86) t += hash2(y, x) > 0.5 ? 1 : -1;
      ctx.set(p, ctx.colorOf(p, RAMP[S.FLOOR], t));
    },
    () => 0,
  );
  // o painel: SAIDAS e as linhas de destino em âmbar
  const amber = [255, 176, 40];
  textAt(ctx, 'SAIDAS   HORA  PLAT', 450, 9, 17.6, [255, 220, 120], new Set([S.BOARD]), 1);
  textAt(ctx, 'SALVADOR  23:40  03', 450, 17, 17.6, amber, new Set([S.BOARD]), 1);
  textAt(ctx, 'RECIFE    00:15  05', 450, 24, 17.6, amber, new Set([S.BOARD]), 1);
  textAt(ctx, 'LANCHES', 880, 52, 10.8, [200, 42, 30], new Set([S.SIGN]), 2);
  textAt(ctx, 'EXPRESSO DO SOL', 450, 162, -92, [216, 42, 42], new Set([S.BUS]), 2);
  // o relógio: os ponteiros (quase 3 da manhã)
  const [cx, cy] = proj(70, 70, 5.6);
  for (const [len, ang] of [
    [9, Math.PI / 2 - 0.1],
    [12, 5.6],
  ])
    for (let s = 0; s <= len; s += 0.5) {
      const q = Math.round(cy - Math.cos(ang) * s) * w + Math.round(cx + Math.sin(ang) * s);
      if (mat[q] === S.CLOCK) ctx.set(q, [26, 22, 20]);
    }
}
function post(ctx) {
  for (const cx of [200, 700]) halo(ctx, ...proj(cx, 2, 40), 60, [210, 236, 255], 0.18);
  halo(ctx, ...proj(450, 18, 18), 70, [255, 180, 60], 0.2);
  halo(ctx, ...proj(714, 186, -94), 26, [255, 240, 190], 0.5);
  halo(ctx, ...proj(700, 108, -60), 36, [255, 210, 140], 0.35);
}

export const PIXEL = {
  colors: C,
  dither: new Set([S.WALL, S.WALL_LOW, S.FLOOR, S.SEAT, S.COUNTER]),
  spec: new Set([S.SEAT, S.SEAT_LEG, S.GLASS_F, S.CASE, S.CASE_G, S.BUS, S.MACHINE, S.COUNTER_T, S.BIN]),
  flats: new Set([S.FLOOR, S.WALL, S.NIGHT]),
  noEdge: new Set([S.FLOOR, S.WALL, S.WALL_LOW, S.NIGHT, S.PLATFORM]),
  decals,
  post,
};
