// Versão 4.0: a Feira Livre, de manhã, em volume e com a câmera alta. O chão de paralelepípedo, a
// rua de sobrados coloridos lá atrás com o céu de manhã, duas barracas com a lona listrada (a das
// FRUTAS à esquerda, com as pirâmides de laranja, as pencas de banana, as melancias e a balança de
// ferro pendurada; a do PASTEL à direita, com o tacho e a garrafa de caldo de cana), os caixotes de
// madeira empilhados na frente e o carrinho de feira xadrez.
import { add, reset } from '../../kit.mjs';
import { sdCapsule, sdEllipsoid, sdRoundBox, sdRoundCone, sdSphere, smax } from '../../sdf.mjs';
import { CAM, H, OX, W, WR, acc, group, proj, tableD } from '../common.mjs';
import { bayer } from '../pixelpass.mjs';
import { floorGrid, hash2, nudge, textAt } from '../decals.mjs';
import { facade, plaster } from '../facade.mjs';

export { CAM, H, OX, W, WR };
export const FLOOR = 194;

export const S = {
  SKY: 60, STONE: 61, CURB: 62, HOUSE_A: 63, HOUSE_B: 64, HOUSE_C: 65, HOUSE_D: 66, WIN: 67, WIN_F: 68, ROOF: 69,
  POLE: 70, TARP_A: 71, TARP_B: 72, TARP_C: 73, TARP_D: 74, BENCH: 75, CLOTH: 76, ORANGE: 77, BANANA: 78, MELON: 79,
  MELON_S: 80, TOMATO: 81, IRON: 82, PAN: 83, SIGN: 84, SIGN_EDGE: 85, CRATE: 86, CRATE_D: 87, CART: 88, CART_B: 89,
  WHEEL: 90, LEMON: 91, CANE: 92, BOTTLE: 93, OIL: 94, PASTEL: 95, DOOR: 96, SHUTTER: 97, BASE: 98, GLASS: 99,
};

// ------------------------------------------------------------------ o chão e a rua lá atrás
function ground(x, y, z) {
  add(Math.max(FLOOR - y, -60 - z), S.STONE);
  // o meio-fio, uma faixa mais alta lá no fundo
  add(sdRoundBox(x, y, z, W / 2, FLOOR - 2, -62, W + 200, 3, 3, 0.8), S.CURB);
}
const HOUSES = [
  { x0: -90, x1: 80, top: 104, m: S.HOUSE_C },
  { x0: 80, x1: 250, top: 86, m: S.HOUSE_A },
  { x0: 250, x1: 410, top: 110, m: S.HOUSE_B },
  { x0: 410, x1: 560, top: 82, m: S.HOUSE_D },
  { x0: 560, x1: 720, top: 100, m: S.HOUSE_C },
  { x0: 720, x1: 900, top: 88, m: S.HOUSE_A },
  { x0: 900, x1: 1000, top: 106, m: S.HOUSE_B },
];
const HZ = -70;
function houses(x, y, z) {
  // versão 4.1: as fachadas com acabamento (facade.mjs): cimalha, janelas fundas com peitoril e
  // folhas abertas, sacadinha de ferro, a porta com a soleira e o barrado
  HOUSES.forEach((h, i) => {
    if (x < h.x0 - 8 || x > h.x1 + 8) return;
    const hw = (h.x1 - h.x0) / 2;
    const wins = [];
    for (let k = 0; k < 2; k += 1) for (const wy of [h.top + 28, h.top + 72]) if (wy + 16 <= FLOOR - 46) wins.push([h.x0 + hw * (0.5 + k), wy]);
    facade(x, y, z, {
      x0: h.x0,
      x1: h.x1,
      top: h.top,
      floor: FLOOR,
      fz: HZ,
      m: { wall: h.m, trim: S.ROOF, glass: S.GLASS, frame: S.WIN_F, door: S.DOOR, shutter: S.SHUTTER, base: S.BASE, iron: S.IRON },
      wins,
      door: (h.x0 + h.x1) / 2,
      balcony: i % 2 ? [0] : [1],
      seed: i + 3,
    });
  });
}

// ------------------------------------------------------------------ as barracas
const STALLS = [
  { x0: -60, x1: 300, z0: 6, z1: 52, tarp: [S.TARP_A, S.TARP_B], kind: 'frutas' },
  { x0: 600, x1: 960, z0: 6, z1: 52, tarp: [S.TARP_C, S.TARP_D], kind: 'pastel' },
];
const ROOF_Y = 40;
const BENCH_Y = FLOOR - 62;
function stall(x, y, z, st) {
  const { x0, x1, z0, z1 } = st;
  // os paus (ferro) nos quatro cantos
  for (const px of [x0 + 8, x1 - 8])
    for (const pz of [z0, z1]) add(sdCapsule(x, y, z, px, FLOOR, pz, px, ROOF_Y, pz, 1.8), S.POLE);
  // a lona: inclinada (mais alta atrás), listrada, com a franja de bico na frente
  const t = (z - z0) / (z1 - z0);
  const roofY = ROOF_Y - 14 + t * 18;
  const scallop = Math.abs(((x - x0) % 20) - 10) * 0.5;
  let d = Math.max(Math.abs(y - roofY) - 1.4, x0 - 6 - x, x - x1 - 6, z0 - 8 - z, z - z1 - 4);
  add(d, Math.floor((x - x0) / 20) % 2 ? st.tarp[0] : st.tarp[1]);
  const frontY = ROOF_Y + 4;
  d = Math.max(Math.abs(z - (z1 + 4)) - 0.8, x0 - 6 - x, x - x1 - 6, frontY - 2 - y, y - (frontY + 10 - scallop));
  add(d, Math.floor((x - x0) / 20) % 2 ? st.tarp[0] : st.tarp[1]);
  // a bancada de tábua com o pano
  add(sdRoundBox(x, y, z, (x0 + x1) / 2, BENCH_Y, (z0 + z1) / 2 + 6, (x1 - x0) / 2 - 14, 3, (z1 - z0) / 2 - 2, 0.8), S.BENCH);
  add(sdRoundBox(x, y, z, (x0 + x1) / 2, BENCH_Y + 14, z1 + 4, (x1 - x0) / 2 - 16, 12, 0.8, 0.4), S.CLOTH);
  for (const px of [x0 + 24, x1 - 24]) add(sdRoundBox(x, y, z, px, (BENCH_Y + FLOOR) / 2, z1, 2, (FLOOR - BENCH_Y) / 2, 2, 0.4), S.POLE);
}

// as frutas: pirâmides de laranja e limão, pencas de banana, melancias, tomates
function pyramid(x, y, z, cx, cz, r, n, mat) {
  for (let lay = 0; lay < n; lay += 1) {
    const k = n - lay;
    for (let i = 0; i < k; i += 1)
      for (let j = 0; j < Math.max(1, k - 1); j += 1)
        add(sdSphere(x, y, z, cx + (i - (k - 1) / 2) * r * 2, BENCH_Y - 3 - r - lay * r * 1.6, cz + (j - (k - 2) / 2) * r * 2, r), mat);
  }
}
function fruits(x, y, z) {
  pyramid(x, y, z, 40, 34, 5, 4, S.ORANGE);
  pyramid(x, y, z, 110, 34, 4.2, 4, S.LEMON);
  pyramid(x, y, z, 248, 34, 4.4, 4, S.TOMATO);
  // as melancias deitadas, uma cortada
  for (const [mx, mz] of [
    [170, 26],
    [194, 36],
  ])
    add(sdEllipsoid(x, y, z, mx, BENCH_Y - 10, mz, 16, 10, 11), Math.sin((Math.atan2(z - mz, x - mx) + 3.2) * 8) > 0.3 ? S.MELON_S : S.MELON);
  // as pencas de banana penduradas na viga da lona
  for (const bx of [22, 214, 236]) {
    for (let k = 0; k < 5; k += 1) {
      const a = (k - 2) * 0.32;
      const by0 = ROOF_Y + 16;
      add(sdRoundCone(x, y, z, bx, by0, 44, bx + Math.sin(a) * 12, by0 + 20 + Math.cos(a) * 3, 44 + Math.cos(a) * 3, 2.4, 2.8), S.BANANA);
    }
    add(sdCapsule(x, y, z, bx, ROOF_Y + 2, 44, bx, ROOF_Y + 10, 44, 0.9), S.POLE);
  }
  // a balança de ferro: o gancho, o prato e o mostrador
  add(sdCapsule(x, y, z, 280, ROOF_Y + 6, 46, 280, ROOF_Y + 26, 46, 0.8), S.IRON);
  add(sdRoundBox(x, y, z, 280, ROOF_Y + 34, 46, 8, 9, 3, 2), S.IRON);
  add(sdSphere(x, y, z, 280, ROOF_Y + 34, 49.5, 5.6), S.SIGN);
  add(smax(sdSphere(x, y, z, 280, ROOF_Y + 58, 46, 14), -sdSphere(x, y, z, 280, ROOF_Y + 50, 46, 13.4), 0.5), S.PAN);
  for (const dx of [-11, 11]) add(sdCapsule(x, y, z, 280, ROOF_Y + 40, 46, 280 + dx, ROOF_Y + 54, 46, 0.5), S.IRON);
}
function pastel(x, y, z) {
  // o tacho de óleo no fogareiro, os pastéis na grade, a garrafa de caldo de cana
  add(smax(sdRoundBox(x, y, z, 690, BENCH_Y - 9, 30, 26, 8, 16, 6), -sdRoundBox(x, y, z, 690, BENCH_Y - 14, 30, 23, 8, 13, 5), 0.6), S.PAN);
  add(sdRoundBox(x, y, z, 690, BENCH_Y - 8, 30, 22, 1, 12, 1), S.OIL);
  for (let k = 0; k < 6; k += 1) add(sdRoundBox(x, y, z, 760 + (k % 3) * 22, BENCH_Y - 4 - Math.floor(k / 3) * 7, 26 + Math.floor(k / 3) * 10, 9, 3, 6, 2.6), S.PASTEL);
  for (const [bx, m] of [
    [846, S.CANE],
    [870, S.BOTTLE],
  ]) {
    add(sdRoundCone(x, y, z, bx, BENCH_Y - 3, 34, bx, BENCH_Y - 26, 34, 6, 5.4), m);
    add(sdRoundCone(x, y, z, bx, BENCH_Y - 26, 34, bx, BENCH_Y - 38, 34, 5.4, 2.2), m);
  }
  // a cana-de-açúcar encostada no pau
  for (let k = 0; k < 4; k += 1) add(sdCapsule(x, y, z, 912 + k * 4, FLOOR, 44 - k, 900 + k * 3, FLOOR - 120, 40 - k, 2.2), S.CANE);
}
// a placa pendurada na lona
function signs(x, y, z) {
  for (const [cx, w] of [
    [120, 64],
    [780, 70],
  ]) {
    add(sdRoundBox(x, y, z, cx, ROOF_Y + 18, 58, w, 12, 1.2, 1), S.SIGN_EDGE);
    add(sdRoundBox(x, y, z, cx, ROOF_Y + 18, 59.2, w - 3, 9, 0.6, 0.6), S.SIGN);
  }
}

// ------------------------------------------------------------------ na frente
function crates(x, y, z) {
  // a pilha de caixotes de madeira (vazados), uns com laranja
  for (const [cx, cy, cz] of [
    [40, FLOOR, 92],
    [98, FLOOR, 96],
    [66, FLOOR - 30, 94],
  ]) {
    let d = sdRoundBox(x, y, z, cx, cy - 14, cz, 26, 14, 18, 1);
    d = smax(d, -sdRoundBox(x, y, z, cx, cy - 18, cz, 23.5, 14, 15.5, 0.6), 0.4);
    const slat = (((y - cy) % 7) + 7) % 7 < 2.2;
    d = smax(d, slat ? 1e9 * -1 : -Math.max(Math.abs(y - (cy - 14)) - 11, -1), 0.3);
    add(d, Math.abs(x - cx) > 24 ? S.CRATE_D : S.CRATE);
  }
  for (let k = 0; k < 6; k += 1) add(sdSphere(x, y, z, 50 + (k % 3) * 11, FLOOR - 28, 86 + Math.floor(k / 3) * 10, 5.4), S.ORANGE);
}
function cart(x, y, z) {
  // o carrinho de feira: o saco xadrez, as alças e as duas rodas
  const cx = 846;
  const cz = 96;
  add(sdRoundBox(x, y, z, cx, FLOOR - 40, cz, 16, 26, 12, 4), Math.floor((x - cx + 32) / 6) % 2 === Math.floor((y + 64) / 6) % 2 ? S.CART : S.CART_B);
  add(sdCapsule(x, y, z, cx - 12, FLOOR - 66, cz - 10, cx - 12, FLOOR - 92, cz - 16, 1.4), S.POLE);
  add(sdCapsule(x, y, z, cx + 12, FLOOR - 66, cz - 10, cx + 12, FLOOR - 92, cz - 16, 1.4), S.POLE);
  add(sdCapsule(x, y, z, cx - 12, FLOOR - 92, cz - 16, cx + 12, FLOOR - 92, cz - 16, 1.6), S.POLE);
  for (const wx of [cx - 15, cx + 15]) add(smax(sdSphere(x, y, z, wx, FLOOR - 7, cz + 8, 7), Math.abs(x - wx) - 2.2, 0.4), S.WHEEL);
  for (let k = 0; k < 3; k += 1) add(sdSphere(x, y, z, cx - 8 + k * 8, FLOOR - 68, cz + 2, 4.6), k === 1 ? S.LEMON : S.TOMATO);
}

// ------------------------------------------------------------------ a cena
export function scene(x, y, z) {
  reset();
  // o céu: um pano bem lá atrás (de dia, aceso)
  add(z + 200, S.SKY);
  ground(x, y, z);
  group(x, y, z, [-100, 0, HZ - 22, 1000, FLOOR, HZ + 2], houses);
  for (const st of STALLS) group(x, y, z, [st.x0 - 10, ROOF_Y - 20, st.z0 - 10, st.x1 + 10, FLOOR, st.z1 + 8], (a, b, c) => stall(a, b, c, st));
  group(x, y, z, [20, ROOF_Y, 10, 300, BENCH_Y, 52], fruits);
  group(x, y, z, [650, BENCH_Y - 40, 10, 940, FLOOR, 52], pastel);
  group(x, y, z, [40, ROOF_Y + 4, 54, 870, ROOF_Y + 32, 62], signs);
  group(x, y, z, [6, FLOOR - 64, 70, 130, FLOOR, 118], crates);
  group(x, y, z, [820, FLOOR - 100, 76, 872, FLOOR, 116], cart);
  return acc.D;
}
export const shade = (x, y, z) => Math.min(scene(x, y, z), tableD(x, y, z));

// ------------------------------------------------------------------ o sol da manhã e o céu
export const LIGHTS = [{ p: [-900, -2600, 1400], c: [1, 0.94, 0.8], k: 0.82, R: 1e7, shadow: true }];
export const AMB = [0.5, 0.53, 0.6];
export const EMISSIVE = new Set([S.SKY]);

const C = {
  [S.SKY]: ['#9ad0f0'], [S.STONE]: ['#9a8c7a'], [S.CURB]: ['#b8b0a0'], [S.HOUSE_A]: ['#e8b84a'], [S.HOUSE_B]: ['#5aa8b0'],
  [S.HOUSE_C]: ['#e07a6a'], [S.HOUSE_D]: ['#9ac86a'], [S.WIN]: ['#3a4a5a'], [S.WIN_F]: ['#f4ece0'], [S.ROOF]: ['#f0e8d8'],
  [S.POLE]: ['#5a5e64', 'metal'], [S.TARP_A]: ['#2a6ad0'], [S.TARP_B]: ['#f4f0e8'], [S.TARP_C]: ['#e8741e'], [S.TARP_D]: ['#f8ead0'],
  [S.BENCH]: ['#a87848'], [S.CLOTH]: ['#2a8a4a'], [S.ORANGE]: ['#f08a1e'], [S.BANANA]: ['#f4d040'], [S.MELON]: ['#2a7a2e'],
  [S.MELON_S]: ['#5aa84a'], [S.TOMATO]: ['#d8301e'], [S.IRON]: ['#3a3a3e', 'metal'], [S.PAN]: ['#9aa0a8', 'metal'],
  [S.SIGN]: ['#f8f0d8'], [S.SIGN_EDGE]: ['#6a3a1a'], [S.CRATE]: ['#c89a5a'], [S.CRATE_D]: ['#9a6e3a'], [S.CART]: ['#c82a3a'],
  [S.CART_B]: ['#2a2a4a'], [S.WHEEL]: ['#1e1e22'], [S.LEMON]: ['#8ac83a'], [S.CANE]: ['#8ab04a'], [S.BOTTLE]: ['#c8a85a', 'metal'],
  [S.OIL]: ['#e8b030', 'metal'], [S.PASTEL]: ['#e8b45a'], [S.DOOR]: ['#8a5228'],
  [S.SHUTTER]: ['#2a7a5a'], [S.BASE]: ['#8a7e70'], [S.GLASS]: ['#2a3a4a', 'metal'],
};

function decals(ctx) {
  const { W: w, H: h, mat, RAMP, tone } = ctx;
  // o céu de manhã: azul em cima clareando para o horizonte, e umas nuvens
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      const p = y * w + x;
      if (mat[p] !== S.SKY) continue;
      const t = y / 60;
      const base = [Math.round(110 + t * 90), Math.round(170 + t * 50), Math.round(232 + t * 14)];
      const cl = Math.sin(x * 0.03) * 6 + Math.sin(x * 0.011 + 1) * 8;
      const cloud = Math.abs(y - (18 + cl)) < 4 + Math.sin(x * 0.07) * 2 && Math.sin(x * 0.013) > 0.2;
      ctx.set(p, cloud ? [250, 250, 252] : base.map((v) => Math.min(255, v + (bayer(x, y) > 0.5 ? 4 : 0))));
    }
  // o paralelepípedo: pedras em fiadas, com o rejunte escuro
  floorGrid(
    ctx,
    new Set([S.STONE]),
    FLOOR,
    22,
    16,
    (p, seam, col, run, wx, wz, x, y) => {
      let t = tone[p];
      const n = hash2(col, run);
      if (seam) t -= 2;
      else if (n > 0.7) t += 1;
      else if (n < 0.25) t -= 1;
      ctx.set(p, ctx.colorOf(p, RAMP[S.STONE], t));
    },
    (col) => (col % 2) * 8,
  );
  // versão 4.1: o reboco das fachadas (manchas, umidade, escorrido, trincas)
  plaster(ctx, new Set([S.HOUSE_A, S.HOUSE_B, S.HOUSE_C, S.HOUSE_D]), { floor: FLOOR - 14, trim: S.ROOF, seed: 5 });
  // as letras das placas
  textAt(ctx, 'FRUTAS', 120, ROOF_Y + 12, 60, [42, 106, 40], new Set([S.SIGN]), 2);
  textAt(ctx, 'PASTEL', 780, ROOF_Y + 12, 60, [200, 40, 30], new Set([S.SIGN]), 2);
  // o veio das caixas
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      const p = y * w + x;
      if (mat[p] === S.CRATE && hash2(x, 5) > 0.8) nudge(ctx, p, -1);
    }
}

export const PIXEL = {
  colors: C,
  steps: [0.2, 0.34, 0.48, 0.62, 0.84],
  dither: new Set([S.STONE, S.HOUSE_A, S.HOUSE_B, S.HOUSE_C, S.HOUSE_D, S.TARP_A, S.TARP_C]),
  spec: new Set([S.ORANGE, S.TOMATO, S.LEMON, S.PAN, S.POLE, S.BOTTLE, S.MELON, S.GLASS]),
  flats: new Set([S.STONE, S.SKY]),
  noEdge: new Set([S.STONE, S.SKY, S.CURB]),
  decals,
  vignette: { start: 0.62, k: 1.1, max: 0.45 },
};
