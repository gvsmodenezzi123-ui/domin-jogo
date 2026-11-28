// A tela inicial em volume, no palco deitado (LandStage: 1000 × 450 unidades, a sobra de 48 × 88 de
// cada lado; a imagem tem 1096 × 626, 1 pixel = 1 unidade). Meia-noite no boteco: a parede verde
// com o relógio e a tábua do FIADO SÓ AMANHÃ, a estante de garrafas acesa por trás (o rival senta
// na frente dela), o neon do BOTECO, a TV no futebol, a janela com chuva, o chão de tábua e, na
// frente, a mesa de feltro em perspectiva (a câmera senta do seu lado) com as pedras de pé do rival,
// o jogo correndo, os copos, a garrafa, as moedas e o cinzeiro. A mesa sai também numa camada à
// parte (FRONT), por cima do busto do rival. A lâmpada pendurada é do jogo (LampRig): aqui só a luz
// dela.
import { add, reset } from '../../kit.mjs';
import { sdCapsule, sdEllipsoid, sdRoundBox, sdRoundCone, sdSphere, smax, smin } from '../../sdf.mjs';
import { acc, group } from '../common.mjs';
import { hash2, neonText } from '../decals.mjs';
import { bayer, halo } from '../pixelpass.mjs';
import { textFlat } from './stage.mjs';

export const PAD = { x: 48, y: 88 };
export const W = 1000 + PAD.x * 2;
export const H = 450 + PAD.y * 2;
// a câmera: no seu lugar à mesa, olhando um pouco de cima (a beirada de lá da mesa cai em y = 300 do palco)
const EYE = { x: 720, y: -150, d: 900 };
export const CAM = [EYE.x + PAD.x, EYE.y + PAD.y, EYE.d];

export const S = {
  PLASTER: 60, WAINSCOT: 61, TRIM: 62, FLOOR: 63, SHELF: 64, SHELF_BACK: 65, GLASS_G: 66, GLASS_A: 67,
  GLASS_B: 68, GLASS_C: 69, LABEL_R: 70, LABEL_Y: 71, CAP: 72, CLOCK_RIM: 73, CLOCK_FACE: 74, HAND: 75,
  PLANK: 76, NEON_BACK: 77, TV: 78, TV_SCREEN: 79, BRACKET: 80, WIN_FRAME: 81, WIN_GLASS: 82, FELT: 83,
  RAIL: 84, TILE: 85, PIP: 86, BEER: 87, FOAM: 88, MUG: 89, BOTTLE: 90, BOTTLE_LABEL: 91, COIN: 92,
  ASHTRAY: 93, CIG: 94, EMBER: 95, CRATE: 96, BEAM: 97, CRATE_D: 98, TILE_BACK: 99,
};

const TABLE = { y: 150, z0: 300, z1: 640, x0: 510, x1: 930 };

// ------------------------------------------------------------------ a parede
function wall(X, Y, z) {
  // o reboco verde em cima, o lambri embaixo (só aparece à esquerda, debaixo do menu), o friso
  add(z, Y < 236 ? S.PLASTER : S.WAINSCOT);
  if (Math.abs(Y - 236) < 4) add(sdRoundBox(X, Y, z, 500, 236, 1.5, 560, 2.4, 2, 1), S.TRIM);
  // a viga do teto
  add(sdRoundBox(X, Y, z, 500, 4, 8, 600, 9, 8, 2), S.BEAM);
}

function floor(X, Y, z) {
  // o chão de tábua (o plano y = 420 do mundo, vindo para a frente)
  add(420 - Y, S.FLOOR);
}

function clock(X, Y, z) {
  add(Math.max(Math.hypot(X - 456, Y - 88) - 21, Math.abs(z - 3) - 3) - 0.4, S.CLOCK_RIM);
  add(Math.max(Math.hypot(X - 456, Y - 88) - 17, Math.abs(z - 4.2) - 2.2), S.CLOCK_FACE);
}

function fiado(X, Y, z) {
  // a tábua pendurada no prego, um pouco torta
  const a = -0.05;
  const lx = (X - 420) * Math.cos(a) + (Y - 182) * Math.sin(a);
  const ly = -(X - 420) * Math.sin(a) + (Y - 182) * Math.cos(a);
  add(sdRoundBox(lx, ly, z, 0, 0, 3, 40, 15, 2.6, 1.6), S.PLANK);
}

const SH = { x0: 512, x1: 906, y0: 56, y1: 300, rows: [104, 156, 208, 260] };
function shelf(X, Y, z) {
  // a estante: o fundo aceso, as laterais, as tábuas e as garrafas em fila
  add(sdRoundBox(X, Y, z, (SH.x0 + SH.x1) / 2, (SH.y0 + SH.y1) / 2, 1, (SH.x1 - SH.x0) / 2, (SH.y1 - SH.y0) / 2, 1, 0.5), S.SHELF_BACK);
  for (const sx of [SH.x0, SH.x1]) add(sdRoundBox(X, Y, z, sx, (SH.y0 + SH.y1) / 2, 10, 5, (SH.y1 - SH.y0) / 2 + 4, 10, 1.4), S.SHELF);
  add(sdRoundBox(X, Y, z, (SH.x0 + SH.x1) / 2, SH.y0 - 2, 10, (SH.x1 - SH.x0) / 2 + 6, 5, 10, 1.4), S.SHELF);
  for (const ry of SH.rows) add(sdRoundBox(X, Y, z, (SH.x0 + SH.x1) / 2, ry + 3, 10, (SH.x1 - SH.x0) / 2, 3, 10, 1.2), S.SHELF);
}

const GLASS = [S.GLASS_G, S.GLASS_A, S.GLASS_B, S.GLASS_C];
function bottles(X, Y, z) {
  for (let r = 0; r < SH.rows.length; r += 1) {
    const sy = SH.rows[r];
    if (Y > sy + 1 || Y < sy - 46) continue;
    const k = Math.round((X - SH.x0 - 12) / 15);
    for (let i = k - 1; i <= k + 1; i += 1) {
      if (i < 0 || i > 25) continue;
      const bx = SH.x0 + 12 + i * 15 + (hash2(i, r + 20) - 0.5) * 3;
      const tall = 26 + Math.floor(hash2(i, r + 27) * 4) * 4;
      const bz = 10;
      const g = GLASS[Math.floor(hash2(i, r + 23) * 4)];
      add(smin(sdRoundBox(X, Y, z, bx, sy - tall / 3, bz, 4.6, tall / 3, 4.6, 4), sdRoundCone(X, Y, z, bx, sy - tall * 0.62, bz, bx, sy - tall, bz, 2.8, 1.4), 1.6), g);
      add(sdRoundBox(X, Y, z, bx, sy - tall / 3, bz + 4.2, 3.6, tall / 6, 0.6, 0.5), hash2(i, r + 31) > 0.5 ? S.LABEL_R : S.LABEL_Y);
      add(sdSphere(X, Y, z, bx, sy - tall - 0.6, bz, 1.8), S.CAP);
    }
  }
}

function neonSign(X, Y, z) {
  add(sdRoundBox(X, Y, z, 590, 36, 3, 72, 17, 2, 3), S.NEON_BACK);
}

function tv(X, Y, z) {
  // a TV de tubo no suporte de parede
  add(sdRoundBox(X, Y, z, 852, 50, 16, 48, 34, 14, 4), S.TV);
  add(sdRoundBox(X, Y, z, 846, 50, 30.6, 36, 26, 0.8, 3), S.TV_SCREEN);
  add(sdRoundBox(X, Y, z, 852, 92, 6, 10, 8, 6, 1.4), S.BRACKET);
  add(sdCapsule(X, Y, z, 892, 30, 22, 892, 70, 22, 2), S.BRACKET);
}

function windowRain(X, Y, z) {
  // a janela da direita: o caixilho e o vidro escuro
  const frame = smax(sdRoundBox(X, Y, z, 976, 146, 4, 46, 108, 4, 1.2), -sdRoundBox(X, Y, z, 976, 146, 6, 40, 102, 6, 0.5), 0.5);
  add(frame, S.WIN_FRAME);
  add(sdRoundBox(X, Y, z, 976, 146, 1, 40, 102, 1, 0.5), S.WIN_GLASS);
  add(sdRoundBox(X, Y, z, 976, 146, 6, 2, 102, 2, 0.5), S.WIN_FRAME);
  add(sdRoundBox(X, Y, z, 976, 110, 6, 40, 2, 2, 0.5), S.WIN_FRAME);
}

function crates(X, Y, z) {
  // os engradados de cerveja no canto de baixo, à esquerda: as ripas e as tampinhas das garrafas
  for (const [cx, cy, cz, hx, hy] of [
    [44, 394, 24, 44, 26],
    [140, 400, 20, 38, 20],
  ]) {
    add(smax(sdRoundBox(X, Y, z, cx, cy, cz, hx, hy, 20, 2), -sdRoundBox(X, Y, z, cx, cy - hy, cz, hx - 4, 6, 16, 1), 1), S.CRATE);
    for (let k = -1; k <= 1; k += 2) add(sdRoundBox(X, Y, z, cx, cy + k * hy * 0.4, cz + 20.4, hx - 3, 1, 0.8, 0.5), S.CRATE_D);
    const n = Math.floor(hx / 9);
    for (let i = -n; i <= n; i += 1) add(sdSphere(X, Y, z, cx + i * 9, cy - hy + 2, cz + 6, 2.6), S.CAP);
  }
}

// ------------------------------------------------------------------ a mesa (em perspectiva)
function table(X, Y, z) {
  const cx = (TABLE.x0 + TABLE.x1) / 2;
  const hw = (TABLE.x1 - TABLE.x0) / 2;
  const cz = (TABLE.z0 + TABLE.z1) / 2;
  const hd = (TABLE.z1 - TABLE.z0) / 2;
  // o tampo (o feltro um tiquinho mais baixo que o aro de madeira em volta)
  add(sdRoundBox(X, Y, z, cx, TABLE.y + 6, cz, hw - 12, 6, hd - 12, 1), S.FELT);
  const rim = smax(sdRoundBox(X, Y, z, cx, TABLE.y + 4, cz, hw, 8, hd, 4), -sdRoundBox(X, Y, z, cx, TABLE.y - 2, cz, hw - 13, 10, hd - 13, 2), 1.2);
  add(rim, S.RAIL);
}

/** Uma pedra de dominó deitada no feltro (a face para cima), centrada em (x, z), girada de `a`. */
function tileFlat(X, Y, z, x, zz, a, hl = FLAT.hl, hw = FLAT.hw) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const lx = (X - x) * c + (z - zz) * s;
  const lz = -(X - x) * s + (z - zz) * c;
  return sdRoundBox(lx, Y, lz, 0, TABLE.y - 2.4, 0, hl, 2.4, hw, 1.2);
}

/**
 * Versão 2.51.1: a serpente do jogo, com pedras de verdade (cada ponta encaixa na vizinha; as
 * buchas atravessadas): 2|5 · 5|1 · 1|4 · 4|6 · [6|6] · 6|3 · 3|0 · 0|2 · [2|2]. `a` é o giro da
 * pedra (0: comprida no eixo x) e `v`, os dois lados (o primeiro do lado de -x local).
 */
const CHAIN = [
  { x: 610, z: 362, a: 0, v: [2, 5] },
  { x: 634, z: 362, a: 0, v: [5, 1] },
  { x: 658, z: 362, a: 0, v: [1, 4] },
  { x: 682, z: 362, a: 0, v: [4, 6] },
  { x: 700, z: 362, a: Math.PI / 2, v: [6, 6] },
  { x: 718, z: 362, a: 0, v: [6, 3] },
  { x: 742, z: 362, a: 0, v: [3, 0] },
  { x: 766, z: 362, a: 0, v: [0, 2] },
  { x: 784, z: 362, a: Math.PI / 2, v: [2, 2] },
];
// a pedra deitada: meia-comprimento e meia-largura (maiores que as de pé, para as pintas caberem)
const FLAT = { hl: 11, hw: 5.6 };
const PIPS = {
  0: [],
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [0, -1], [1, -1], [-1, 1], [0, 1], [1, 1]],
};

/** O ponto (x, z do mundo) do plano horizontal y = `yw` visto no pixel (x, y) da imagem, ou null. */
function onPlane(px, py, yw) {
  const dx = px + 0.5 - CAM[0];
  const dy = py + 0.5 - CAM[1];
  if (dy <= 0) return null;
  const t = (yw + PAD.y - CAM[1]) / dy;
  return [CAM[0] + dx * t - PAD.x, CAM[2] - CAM[2] * t];
}

/** O risco do meio da face de cima de uma pedra da serpente nesse ponto do tampo da pedra. */
function chainLine(wx, wz) {
  for (const t of CHAIN) {
    const c = Math.cos(t.a);
    const s = Math.sin(t.a);
    const lx = (wx - t.x) * c + (wz - t.z) * s;
    const lz = -(wx - t.x) * s + (wz - t.z) * c;
    if (Math.abs(lx) <= FLAT.hl - 1 && Math.abs(lz) <= FLAT.hw - 1) return Math.abs(lx) < 0.5;
  }
  return false;
}

/** O pixel da imagem onde cai o ponto (wx, yw, wz) do mundo (o inverso de onPlane). */
function toImage(wx, yw, wz) {
  const t = (CAM[2] - wz) / CAM[2];
  return [Math.round(CAM[0] + (wx + PAD.x - CAM[0]) / t - 0.5), Math.round(CAM[1] + (yw + PAD.y - CAM[1]) / t - 0.5)];
}

function tableTop(X, Y, z) {
  // as pedras de pé do rival, na beirada de lá (as costas viradas para você)
  // (versão 2.51.1: as costas lisas, sem pinta: a face fica para o rival; o pino de latão no meio)
  for (let i = 0; i < 7; i += 1) {
    add(sdRoundBox(X, Y, z, 676 + i * 13.5, TABLE.y - 10, TABLE.z0 + 22, 5.4, 10, 2.4, 1.2), S.TILE_BACK);
    add(sdSphere(X, Y, z, 676 + i * 13.5, TABLE.y - 10, TABLE.z0 + 24.2, 1.1), S.COIN);
  }
  // o jogo correndo no meio: a serpente de pedras (as pintas, de verdade, saem em decals)
  for (const t of CHAIN) add(tileFlat(X, Y, z, t.x, t.z, t.a), S.TILE);
  // os copos de cerveja, a garrafa, as moedas e o cinzeiro
  for (const [gx, gz] of [
    [600, 330],
    [868, 346],
  ]) {
    // o copo americano: a cerveja por dentro (o vidro é fino), a espuma e a beirada de vidro
    const rr = Math.hypot(X - gx, z - gz);
    add(Math.max(rr - 8.4 + (TABLE.y - Y) * 0.03, Y - TABLE.y, TABLE.y - 25 - Y), S.BEER);
    add(Math.max(rr - 9 + (TABLE.y - Y) * 0.03, Y - (TABLE.y - 24), TABLE.y - 31 - Y) - 0.4, S.FOAM);
    add(Math.max(Math.abs(rr - 9.2) - 0.7, Y - (TABLE.y - 27), TABLE.y - 32 - Y), S.MUG);
  }
  add(smin(Math.max(Math.hypot(X - 900, z - 322) - 8, Y - TABLE.y, TABLE.y - 40 - Y), sdCapsule(X, Y, z, 900, TABLE.y - 40, 322, 900, TABLE.y - 62, 322, 3), 4), S.BOTTLE);
  add(Math.max(Math.hypot(X - 900, z - 322) - 8.4, Math.abs(Y - (TABLE.y - 20)) - 9), S.BOTTLE_LABEL);
  for (const [cx, cz, n] of [
    [628, 318, 5],
    [642, 324, 3],
  ])
    add(Math.max(Math.hypot(X - cx, z - cz) - 6, Y - TABLE.y, TABLE.y - n * 2.4 - Y), S.COIN);
  // o cinzeiro de vidro com o cigarro aceso
  const r = Math.hypot(X - 814, z - 423);
  add(smax(Math.max(r - 12, Math.abs(Y - (TABLE.y - 3)) - 3), -Math.max(r - 8.4, Y - (TABLE.y - 1.6)), 0.8), S.ASHTRAY);
  add(sdCapsule(X, Y, z, 816, TABLE.y - 6, 422, 832, TABLE.y - 6.4, 419, 1.4), S.CIG);
  add(sdSphere(X, Y, z, 833.3, TABLE.y - 6.4, 419, 1.6), S.EMBER);
}

// ------------------------------------------------------------------ a cena
export function scene(x, y, z) {
  reset();
  const X = x - PAD.x;
  const Y = y - PAD.y;
  wall(X, Y, z);
  floor(X, Y, z);
  group(X, Y, z, [432, 64, -1, 480, 112, 8], clock);
  group(X, Y, z, [374, 160, -1, 466, 204, 8], fiado);
  group(X, Y, z, [500, 44, -1, 918, 306, 24], shelf);
  group(X, Y, z, [SH.x0, 50, -1, SH.x1, 262, 18], bottles);
  group(X, Y, z, [512, 14, -1, 668, 58, 8], neonSign);
  group(X, Y, z, [798, 10, -1, 906, 106, 34], tv);
  group(X, Y, z, [924, 32, -1, 1030, 260, 12], windowRain);
  group(X, Y, z, [-20, 350, -1, 190, 430, 50], crates);
  group(X, Y, z, [TABLE.x0 - 4, TABLE.y - 8, TABLE.z0 - 4, TABLE.x1 + 4, TABLE.y + 30, TABLE.z1 + 4], table);
  group(X, Y, z, [TABLE.x0, TABLE.y - 70, TABLE.z0, TABLE.x1, TABLE.y + 1, TABLE.z1], tableTop);
  return acc.D;
}
export const shade = scene;
// (a sombra começa mais longe da superfície: no feltro, que é grande e liso, evita os anéis)
export const SHADOW_START = 2.5;
export const NORMAL_OFFSET = 1.4;

// as luzes ficam na imagem (somar a sobra)
const L = (x, y, zz) => [x + PAD.x, y + PAD.y, zz];
export const LIGHTS = [
  // a lâmpada sobre a mesa (a luz forte), o fundo aceso da estante, o neon, a TV e a janela
  { p: L(720, -12, 380), c: [1, 0.84, 0.58], k: 1.7, R: 420, shadow: true },
  { p: L(709, 180, 4), c: [1, 0.66, 0.32], k: 0.9, R: 190, shadow: false },
  { p: L(590, 40, 20), c: [1, 0.35, 0.62], k: 0.5, R: 90, shadow: false },
  { p: L(846, 54, 50), c: [0.5, 0.8, 1], k: 0.45, R: 110, shadow: false },
  { p: L(976, 146, 30), c: [0.55, 0.65, 0.9], k: 0.35, R: 140, shadow: false },
];
export const AMB = [0.12, 0.12, 0.16];
export const EMISSIVE = new Set([S.SHELF_BACK, S.TV_SCREEN, S.EMBER]);

const COLORS = {
  [S.PLASTER]: ['#2e4a44'], [S.WAINSCOT]: ['#4a2812'], [S.TRIM]: ['#6a3a18'], [S.FLOOR]: ['#4e2c14'], [S.SHELF]: ['#5a3214'],
  [S.SHELF_BACK]: ['#c8742a', 'glow'], [S.GLASS_G]: ['#2a7a3a', 'metal'], [S.GLASS_A]: ['#b8701c', 'metal'], [S.GLASS_B]: ['#5a2e14', 'metal'],
  [S.GLASS_C]: ['#a8c8bc', 'metal'], [S.LABEL_R]: ['#c8302a'], [S.LABEL_Y]: ['#e8c040'], [S.CAP]: ['#d0a040', 'metal'],
  [S.CLOCK_RIM]: ['#b8261c', 'metal'], [S.CLOCK_FACE]: ['#efe6cc'], [S.HAND]: ['#1a1410'], [S.PLANK]: ['#7a4a22'],
  [S.NEON_BACK]: ['#1e1418'], [S.TV]: ['#2a2a2e', 'metal'], [S.TV_SCREEN]: ['#3a9a4a', 'glow'], [S.BRACKET]: ['#4a4a50', 'metal'],
  [S.WIN_FRAME]: ['#3a2414'], [S.WIN_GLASS]: ['#1c2a40', 'metal'], [S.FELT]: ['#2a6e38'], [S.RAIL]: ['#7a4420', 'metal'],
  [S.TILE]: ['#f4ead2', 'metal'], [S.TILE_BACK]: ['#e4d6b2', 'metal'], [S.PIP]: ['#1a0e06'], [S.BEER]: ['#e0a020'], [S.FOAM]: ['#f4ecd8'], [S.MUG]: ['#c8d4cc', 'metal'],
  [S.BOTTLE]: ['#5a2e14', 'metal'], [S.BOTTLE_LABEL]: ['#e8d8a8'], [S.COIN]: ['#f0b830', 'metal'], [S.ASHTRAY]: ['#9ab0b8', 'metal'],
  [S.CIG]: ['#f0ece0'], [S.EMBER]: ['#ff6a2a', 'glow'], [S.CRATE]: ['#b8901a'], [S.BEAM]: ['#2a1a0e'], [S.CRATE_D]: ['#7a5a10'],
};


function decals(ctx) {
  const { W: w, H: h, mat, tone, RAMP } = ctx;
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      const p = y * w + x;
      const m = mat[p];
      const X = x - PAD.x;
      const Y = y - PAD.y;
      if (m === S.PLASTER) {
        const n = Math.sin(X * 0.05 + Math.sin(Y * 0.07) * 2) + Math.sin(Y * 0.11 + X * 0.02);
        if (n > 1.6 && bayer(x, y) > 0.6) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] - 1));
      } else if (m === S.WAINSCOT) {
        if (X % 26 === 0) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] - 2));
      } else if (m === S.FLOOR) {
        // as tábuas do chão em perspectiva: a junta segue o plano y = 420
        const dy = y + 0.5 - CAM[1];
        if (dy > 0) {
          const t = (420 + PAD.y - CAM[1]) / dy;
          const zw = CAM[2] - CAM[2] * t;
          const xw = CAM[0] + (x + 0.5 - CAM[0]) * t - PAD.x;
          if (Math.abs(((xw % 40) + 40) % 40 - 20) > 19 || Math.abs(((zw + Math.floor(xw / 40) * 37) % 120 + 120) % 120 - 60) > 58.5) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] - 2));
        }
      } else if (m === S.FELT) {
        // o feltro: o pelo (pontinhos) e as marcas de copo
        // o pelo do feltro (grão miúdo, que também quebra as faixas da luz)
        if (hash2(x * 3 + 1, y * 5 + 2) > 0.82) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] + (hash2(x, y) > 0.5 ? 1 : -1)));
      } else if (m === S.TILE) {
        // versão 2.51.1: as pintas de verdade na face de cima de cada pedra deitada (o plano do
        // tampo da pedra, 4,8 acima do feltro), e o risco do meio
        const tp = onPlane(x, y, TABLE.y - 4.8);
        if (tp && chainLine(tp[0], tp[1])) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] - 2));
      } else if (m === S.WIN_GLASS) {
        // as gotas escorrendo no vidro
        if (hash2(Math.floor(X / 3), Math.floor((Y + X * 2) / 9)) > 0.86) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] + 2));
      } else if (m === S.TV_SCREEN) {
        // o campo: as faixas do gramado e a linha do meio
        if (Math.floor((X - 810) / 9) % 2) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] - 1));
        if (Math.abs(X - 846) < 0.6 || Math.abs(Math.hypot(X - 846, Y - 52) - 9) < 0.5) ctx.set(p, [230, 245, 230]);
      }
    }
  // versão 2.51.1: as pintas das pedras deitadas, cada uma no pixel onde o centro dela cai (uma
  // pinta de 2 × 1: a face vista de longe e de lado é baixinha), só onde a pedra aparece
  for (const t of CHAIN) {
    const c = Math.cos(t.a);
    const s = Math.sin(t.a);
    for (const half of [0, 1]) {
      for (const [gx, gz] of PIPS[t.v[half]]) {
        const lx = (half ? 5.4 : -5.4) + gx * 2.9;
        const lz = gz * 2.6;
        const [ix, iy] = toImage(t.x + lx * c - lz * s, TABLE.y - 4.8, t.z + lx * s + lz * c);
        for (const dx of [0, 1]) {
          const q = iy * w + ix + dx;
          if (mat[q] === S.TILE) ctx.set(q, [26, 14, 6]);
        }
      }
    }
  }
  // o relógio: os ponteiros e as marcas
  for (let hh = 0; hh < 12; hh += 1) {
    const a = (hh / 12) * Math.PI * 2;
    ctx.set(Math.round(88 + PAD.y - Math.cos(a) * 14) * w + Math.round(456 + PAD.x + Math.sin(a) * 14), [42, 36, 32]);
  }
  for (const [len, ang] of [
    [9, 0.4],
    [12, 2.9],
  ])
    for (let s2 = 0; s2 <= len; s2 += 0.5) ctx.set(Math.round(88 + PAD.y - Math.cos(ang) * s2) * w + Math.round(456 + PAD.x + Math.sin(ang) * s2), [26, 20, 16]);
  // a tábua do fiado, o neon do BOTECO e o placar da TV
  const plank = new Set([S.PLANK]);
  textFlat(ctx, 'FIADO', 420 + PAD.x, 170 + PAD.y, [244, 230, 176], plank, 2);
  textFlat(ctx, 'SO AMANHA', 420 + PAD.x, 184 + PAD.y, [232, 192, 80], plank, 1);
  neonText(ctx, 'BOTECO', 538 + PAD.x, 26 + PAD.y, 3, [255, 80, 150], [255, 220, 240], 1.6);
  textFlat(ctx, '1-0', 836 + PAD.x, 28 + PAD.y, [250, 250, 240], new Set([S.TV_SCREEN]), 1);
}

function post(ctx) {
  halo(ctx, 590 + PAD.x, 36 + PAD.y, 90, [255, 70, 150], 0.3);
  halo(ctx, 846 + PAD.x, 50 + PAD.y, 70, [120, 200, 255], 0.22);
  halo(ctx, 932 + PAD.x, 400 + PAD.y, 12, [255, 140, 60], 0.5);
}

export const PIXEL = {
  colors: COLORS,
  dither: new Set([S.PLASTER, S.WAINSCOT, S.FLOOR, S.SHELF_BACK]),
  smooth: new Set([S.FELT]),
  spec: new Set([S.GLASS_G, S.GLASS_A, S.GLASS_B, S.GLASS_C, S.CAP, S.CLOCK_RIM, S.TV, S.BRACKET, S.RAIL, S.TILE, S.TILE_BACK, S.MUG, S.BOTTLE, S.COIN, S.ASHTRAY, S.WIN_GLASS]),
  flats: new Set([S.PLASTER, S.FLOOR, S.FELT]),
  noEdge: new Set([S.PLASTER, S.WAINSCOT, S.FLOOR, S.FELT, S.SHELF_BACK]),
  decals,
  post,
  vignette: { cx: 700 + PAD.x, cy: 280 + PAD.y, rx: 760, ry: 460, start: 0.4, k: 1.2, max: 0.6 },
};

/** A camada da frente (a mesa e o que está em cima dela), por cima do busto do rival. */
export const FRONT = {
  mats: [S.FELT, S.RAIL, S.TILE, S.TILE_BACK, S.PIP, S.BEER, S.FOAM, S.MUG, S.BOTTLE, S.BOTTLE_LABEL, S.COIN, S.ASHTRAY, S.CIG, S.EMBER],
  y0: 0,
  y1: H,
};
