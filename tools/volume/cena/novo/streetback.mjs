// A calçada da mesa online em volume, no palco das telas deitadas (LandStage: 1000 × 450 e a sobra
// de 48 × 88; a imagem tem 1096 × 626, 1 pixel = 1 unidade). As medidas da pintura
// (art/landStreet.js, em dobro): o céu de chuva, o muro ocre manchado com o lambe-lambe do samba, o
// poste com a luz de sódio, o orelhão laranja (a concha de fibra, o telefone, o fone no gancho), a
// fachada do Bar do Tio Zé (o reboco azul, o azulejo, a placa com os foquinhos e a porta de enrolar
// meio aberta, a luz de dentro vazando com o povo contra a luz), a calçada de pedra portuguesa em
// ondas, o meio-fio, o asfalto molhado com as poças e o cavalete de giz (a ardósia é do HTML).
import { add, reset } from '../../kit.mjs';
import { sdCapsule, sdEllipsoid, sdRoundBox, sdRoundCone, sdSphere, smax, smin } from '../../sdf.mjs';
import { acc, group } from '../common.mjs';
import { hash2 } from '../decals.mjs';
import { bayer, halo } from '../pixelpass.mjs';
import { textFlat } from './stage.mjs';

export const PAD = { x: 48, y: 88 };
export const W = 1000 + PAD.x * 2;
export const H = 450 + PAD.y * 2;
export const CAM = [W / 2, H / 2, 1e5];

export const S = {
  SKY: 60, OCHRE: 61, BASE: 62, POSTER: 63, POLE: 64, LAMP_HEAD: 65, LAMP: 66, SHELL: 67, SHELL_IN: 68,
  PHONE: 69, PHONE_D: 70, KEYS: 71, CORD: 72, BLUE: 73, TILE_W: 74, TILE_B: 75, SIGN: 76, SPOT: 77, SPOT_L: 78,
  DOOR: 79, DOOR_FRAME: 80, INSIDE: 81, PEOPLE: 82, WALK_W: 83, WALK_B: 84, CURB: 85, ASPHALT: 86, FRAME: 87,
  SLATE: 88, NAIL: 89, BULB: 90,
};

const WALL_Z = -40;
const WALK = 312; // onde a parede encontra a calçada
const CURB = 400;
const POLE_X = 396;
const HEAD = { x: 442, y: 22 };
const ORE = { x: 508, top: 132 };
const BAR = { x0: 600, x1: 1060 };
const DOOR = { x0: 680, x1: 1008, y0: 64, open: 216 };
const BOARD = { x0: 608, y0: 60, x1: 980, y1: 368 };
const st = (x, y) => [x - PAD.x, y - PAD.y];

function sky(X, Y, z) {
  if (Y < 4) add(z - (WALL_Z - 80), S.SKY);
}

function walls(X, Y, z) {
  if (Y < -2 || Y > WALK + 2) return;
  if (X < BAR.x0) {
    // o muro ocre, com o rodapé encardido
    add(z - WALL_Z, Y > WALK - 16 ? S.BASE : S.OCHRE);
    return;
  }
  if (Y < 200) {
    add(z - (WALL_Z + 1), S.BLUE);
    return;
  }
  // o azulejo azul e branco (10 × 10) da parte de baixo da fachada
  const lx = ((((X - BAR.x0) % 12) + 12) % 12) - 6;
  const ly = (((Y - 200) % 12) + 12) % 12 - 6;
  const ix = Math.floor((X - BAR.x0) / 12);
  const iy = Math.floor((Y - 200) / 12);
  add(sdRoundBox(lx, ly, z, 0, 0, WALL_Z + 1.6, 5, 5, 1.2, 1), hash2(ix, iy + 40) < 0.5 ? S.TILE_W : S.TILE_B);
  add(z - (WALL_Z + 0.4), S.BASE);
}

function poster(X, Y, z) {
  const d = Math.max(Math.abs(X - 435) - 25 - (hash2(Math.floor(Y / 4), 2) - 0.5) * 2, Math.abs(Y - 222) - 22, Math.abs(z - (WALL_Z + 1.4)) - 0.4);
  add(d, S.POSTER);
}

function lamp(X, Y, z) {
  // o poste de ferro, o braço e a cabeça de sódio
  add(sdRoundCone(X, Y, z, POLE_X, WALK + 6, 4, POLE_X, 40, 4, 4.6, 3), S.POLE);
  add(sdRoundBox(X, Y, z, POLE_X, WALK - 6, 4, 7, 10, 7, 2), S.POLE);
  add(sdCapsule(X, Y, z, POLE_X, 42, 4, HEAD.x - 10, 22, 4, 2), S.POLE);
  const head = sdRoundBox(X, Y, z, HEAD.x + 4, HEAD.y, 4, 18, 4.4, 8, 3);
  const mouth = sdRoundBox(X, Y, z, HEAD.x + 4, HEAD.y + 4, 4, 15, 3, 6, 2);
  add(smax(head, -mouth, 0.6), S.LAMP_HEAD);
  add(sdRoundBox(X, Y, z, HEAD.x + 4, HEAD.y + 3, 4, 13, 1.8, 5, 1.6), S.LAMP);
}

function orelhao(X, Y, z) {
  const { x, top } = ORE;
  const zc = WALL_Z + 40;
  // o pé, a concha de fibra (meia casca de ovo, aberta para a frente) e o telefone lá dentro
  add(sdCapsule(X, Y, z, x, top + 70, zc - 16, x, WALK + 2, zc - 16, 3.2), S.POLE);
  add(sdRoundBox(X, Y, z, x, WALK, zc - 16, 10, 3, 10, 1.4), S.POLE);
  const shell = sdEllipsoid(X, Y, z, x, top + 40, zc, 44, 46, 34);
  const cavity = sdEllipsoid(X, Y, z, x, top + 46, zc, 40, 42, 30);
  // a boca: um oval na frente, mais para baixo (o alto da concha fica inteiro, laranja)
  const mouth = Math.max(Math.hypot((X - x) / 31, (Y - (top + 54)) / 30) - 1, -(z - zc + 6));
  add(smax(smax(shell, -cavity, 1), -mouth * 26, 2), S.SHELL);
  add(sdRoundBox(X, Y, z, x, top + 54, zc - 18, 12, 18, 6, 2.4), S.PHONE);
  add(sdRoundBox(X, Y, z, x, top + 50, zc - 11.6, 8, 6, 0.8, 1), S.KEYS);
  add(sdCapsule(X, Y, z, x - 17, top + 40, zc - 14, x - 17, top + 64, zc - 14, 3), S.PHONE_D);
  add(sdCapsule(X, Y, z, x - 16, top + 66, zc - 14, x - 6, top + 82, zc - 12, 0.9), S.CORD);
  add(sdCapsule(X, Y, z, x - 6, top + 82, zc - 12, x + 2, top + 72, zc - 12, 0.9), S.CORD);
  add(sdCapsule(X, Y, z, x - 12, top + 14, zc - 6, x + 12, top + 14, zc - 6, 1.2), S.BULB);
}

function facade(X, Y, z) {
  // a placa pintada em cima da porta e os dois foquinhos
  add(sdRoundBox(X, Y, z, (BAR.x0 + 56 + BAR.x1 - 16) / 2, 28, WALL_Z + 4, (BAR.x1 - 16 - BAR.x0 - 56) / 2, 18, 3, 1.6), S.SIGN);
  for (const lx of [BAR.x0 + 80, BAR.x1 - 40]) {
    add(sdCapsule(X, Y, z, lx, -6, WALL_Z + 2, lx, 2, WALL_Z + 10, 1.4), S.POLE);
    add(sdRoundCone(X, Y, z, lx, 2, WALL_Z + 12, lx, 8, WALL_Z + 14, 3, 4.4), S.SPOT);
    add(sdSphere(X, Y, z, lx, 8.4, WALL_Z + 14, 2.6), S.SPOT_L);
  }
  // a porta de enrolar: o batente, as lâminas de aço em cima e a fresta aberta embaixo
  const { x0, x1, y0, open } = DOOR;
  add(sdRoundBox(X, Y, z, (x0 + x1) / 2, (y0 + WALK) / 2, WALL_Z + 2, (x1 - x0) / 2 + 8, (WALK - y0) / 2 + 4, 3, 1), S.DOOR_FRAME);
  if (Y < open) {
    const ly = (((Y - y0) % 8) + 8) % 8;
    add(Math.max(Math.abs(X - (x0 + x1) / 2) - (x1 - x0) / 2, y0 - Y, Y - open, z - (WALL_Z + 4) - Math.sin((ly / 8) * Math.PI) * 1.2), S.DOOR);
  } else {
    // a luz lá dentro e o povo contra a luz (duas pessoas na mesa, as banquetas)
    add(Math.max(Math.abs(X - (x0 + x1) / 2) - (x1 - x0) / 2, open - Y, z - (WALL_Z - 30)), S.INSIDE);
    for (const [px, pw] of [
      [x0 + 56, 24],
      [x0 + 152, 28],
    ]) {
      add(smin(sdRoundBox(X, Y, z, px, WALK - 34, WALL_Z - 14, pw / 2, 40, 6, 6), sdSphere(X, Y, z, px, open + 12, WALL_Z - 14, 9), 4), S.PEOPLE);
    }
    add(sdRoundBox(X, Y, z, x0 + 104, open + 56, WALL_Z - 16, 24, 3, 10, 1), S.PEOPLE);
    for (const lx of [x0 + 88, x0 + 120]) add(sdCapsule(X, Y, z, lx, open + 58, WALL_Z - 16, lx, WALK, WALL_Z - 16, 2), S.PEOPLE);
  }
}

function ground(X, Y, z) {
  if (Y < WALK - 4) return;
  // a calçada (subindo para a frente), o meio-fio e o asfalto
  if (Y < CURB) {
    const zz = WALL_Z + (Y - WALK) * 0.9;
    add((z - zz) * 0.7, S.WALK_W);
    return;
  }
  add(sdRoundBox(X, Y, z, 500, CURB + 5, WALL_Z + (CURB - WALK) * 0.9 + 4, 700, 6, 6, 1.6), S.CURB);
  const zz = WALL_Z + (CURB - WALK) * 0.9 + (Y - CURB) * 0.9 - 6;
  add((z - zz) * 0.7, S.ASPHALT);
}

function easel(X, Y, z) {
  const { x0, y0, x1, y1 } = BOARD;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const hw = (x1 - x0) / 2 + 8;
  const hh = (y1 - y0) / 2 + 8;
  // a moldura de 12, a ardósia e as pernas (as de trás e as da frente, apoiadas na calçada)
  const frame = sdRoundBox(X, Y, z, cx, cy, 30, hw, hh, 4, 1.8);
  const hole = Math.max(Math.abs(X - cx) - (hw - 12), Math.abs(Y - cy) - (hh - 12));
  add(smax(frame, -hole, 0.6), S.FRAME);
  add(Math.max(z - 28, Math.abs(X - cx) - (hw - 10), Math.abs(Y - cy) - (hh - 10), -z + 22), S.SLATE);
  for (const lx of [x0 + 10, x1 - 10]) add(sdRoundBox(X, Y, z, lx, (y1 + WALK + 52) / 2, 32, 4, (WALK + 52 - y1) / 2, 3, 1), S.FRAME);
  for (const lx of [x0 + 24, x1 - 24]) add(sdCapsule(X, Y, z, lx, y1, 20, lx + (lx < cx ? -14 : 14), WALK + 40, 6, 3), S.FRAME);
  add(sdCapsule(X, Y, z, x0 + 20, cy + 40, 26, x1 - 20, cy + 40, 26, 0.8), S.NAIL);
}

export function scene(x, y, z) {
  reset();
  const [X, Y] = st(x, y);
  sky(X, Y, z);
  walls(X, Y, z);
  group(X, Y, z, [404, 192, WALL_Z - 1, 466, 252, WALL_Z + 4], poster);
  group(X, Y, z, [POLE_X - 10, 10, -6, HEAD.x + 26, WALK + 12, 14], lamp);
  group(X, Y, z, [ORE.x - 48, ORE.top - 10, WALL_Z - 6, ORE.x + 48, WALK + 6, WALL_Z + 68], orelhao);
  group(X, Y, z, [BAR.x0 - 4, -12, WALL_Z - 34, BAR.x1 + 4, WALK + 4, WALL_Z + 18], facade);
  group(X, Y, z, [BOARD.x0 - 30, BOARD.y0 - 14, 0, BOARD.x1 + 30, WALK + 60, 38], easel);
  ground(X, Y, z);
  return acc.D;
}
export const shade = scene;

const L = (x, y, zz) => [x + PAD.x, y + PAD.y, zz];
export const LIGHTS = [
  // a luz de sódio do poste, a luz de dentro do bar vazando pela porta, a do orelhão e os foquinhos
  { p: L(HEAD.x + 4, 30, 4), c: [1, 0.72, 0.4], k: 2.6, R: 330, shadow: true },
  { p: L(844, 262, WALL_Z - 6), c: [1, 0.72, 0.4], k: 1.6, R: 260, shadow: true },
  { p: L(ORE.x, ORE.top + 22, WALL_Z + 36), c: [1, 0.95, 0.85], k: 0.9, R: 80, shadow: false },
  { p: L(BAR.x0 + 80, 14, WALL_Z + 18), c: [1, 0.9, 0.7], k: 0.6, R: 90, shadow: false },
  { p: L(BAR.x1 - 40, 14, WALL_Z + 18), c: [1, 0.9, 0.7], k: 0.6, R: 90, shadow: false },
  { p: L(500, -500, 300), c: [0.5, 0.58, 0.85], k: 0.16, R: 1e9, shadow: false },
];
export const AMB = [0.06, 0.07, 0.11];
export const EMISSIVE = new Set([S.LAMP, S.SKY, S.INSIDE, S.SPOT_L, S.BULB]);
export const SHADOW_START = 1.2;

const COLORS = {
  [S.SKY]: ['#141c2c', 'glow'], [S.OCHRE]: ['#9a7646'], [S.BASE]: ['#4a3a2a'], [S.POSTER]: ['#d8c8a0'],
  [S.POLE]: ['#2e3236', 'metal'], [S.LAMP_HEAD]: ['#3a3e42', 'metal'], [S.LAMP]: ['#ffd27a', 'glow'],
  [S.SHELL]: ['#f08a2a', 'metal'], [S.SHELL_IN]: ['#3a1a08'], [S.PHONE]: ['#8a9094', 'metal'], [S.PHONE_D]: ['#2a2c2e', 'metal'],
  [S.KEYS]: ['#3a3e40'], [S.CORD]: ['#1a1a1a'], [S.BLUE]: ['#34557a'], [S.TILE_W]: ['#d4d8e0', 'metal'], [S.TILE_B]: ['#4a7cb4', 'metal'],
  [S.SIGN]: ['#1e2a1e'], [S.SPOT]: ['#2a2a2a', 'metal'], [S.SPOT_L]: ['#fff2cc', 'glow'], [S.DOOR]: ['#6a7074', 'metal'],
  [S.DOOR_FRAME]: ['#2a2c2e', 'metal'], [S.INSIDE]: ['#f0b860', 'glow'], [S.PEOPLE]: ['#3a2010'], [S.WALK_W]: ['#cec8b8'],
  [S.WALK_B]: ['#2a2a2c'], [S.CURB]: ['#8a8680'], [S.ASPHALT]: ['#34323a'], [S.FRAME]: ['#7a4a24'], [S.SLATE]: ['#232c27'],
  [S.NAIL]: ['#a8a49a', 'metal'], [S.BULB]: ['#fff4dc', 'glow'],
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
      if (m === S.OCHRE) {
        // as manchas de chuva escorrendo
        const drip = hash2(Math.floor(X / 3), 5);
        if (drip > 0.94 && Y < 30 + (drip - 0.94) * 3000 && bayer(x, y) < 0.45) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] - 1));
        const n = Math.sin(X * 0.021 + Math.sin(Y * 0.03) * 2) + Math.sin(Y * 0.045 + X * 0.013);
        if (n > 1.55 && bayer(x, y) > 0.6) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] - 1));
        else if (hash2(Math.floor(X / 2), Math.floor(Y / 2) + 60) > 0.96) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] + 1));
      } else if (m === S.WALK_W) {
        // a pedra portuguesa em ondas (pedrinhas de 6, a faixa branca sobe e desce) e o rejunte
        const cx = Math.floor(X / 6);
        const cy = Math.floor((Y - WALK) / 6);
        const edge = X % 6 < 1 || (Y - WALK) % 6 < 1;
        const band = (((cy + 2.6 * Math.sin(cx * 0.21)) % 10) + 10) % 10;
        if (edge) ctx.set(p, ctx.colorOf(p, RAMP[S.WALK_B], tone[p] + 1));
        else if (band >= 5) ctx.set(p, ctx.colorOf(p, RAMP[S.WALK_B], tone[p]));
      } else if (m === S.ASPHALT) {
        // as poças refletindo o poste e a porta, e o brilho molhado
        const pd = Math.hypot((X - 352) / 8, (Y - 444) / 1);
        const pd2 = Math.hypot((X - 792) / 10, (Y - 460) / 1);
        if (pd < 10) glow(p, [255, 200, 112], (0.7 - pd / 14) * (bayer(x, y) < 0.6 ? 1 : 0.5));
        else if (pd2 < 12) glow(p, [255, 184, 80], (0.7 - pd2 / 17) * (bayer(x, y) < 0.6 ? 1 : 0.5));
        else if (hash2(Math.floor(X / 12), Math.floor(Y / 2) + 300) > 0.92) glow(p, [140, 140, 160], 0.3);
      } else if (m === S.SLATE) {
        if (hash2(Math.floor(X / 2), Math.floor(Y / 2) + 300) > 0.94) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] + 1));
      } else if (m === S.FRAME) {
        const g = Math.sin(X * 0.9 + Math.sin(Y * 0.05) * 1.6 + hash2(Math.floor(X / 3), 5) * 4);
        if (g > 0.88) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] - 1));
      } else if (m === S.SHELL && ctx.z[p] < WALL_Z + 30) {
        ctx.set(p, ctx.colorOf(p, RAMP[S.SHELL_IN], tone[p]));
      } else if (m === S.BLUE) {
        if (hash2(Math.floor(X / 2), Math.floor(Y / 2)) > 0.95) ctx.set(p, ctx.colorOf(p, RAMP[m], tone[p] - 1));
      }
    }
  // o letreiro e o lambe-lambe
  const scx = (BAR.x0 + 56 + BAR.x1 - 16) / 2 + PAD.x;
  textFlat(ctx, 'BAR DO TIO ZÉ', scx, 18 + PAD.y, [244, 226, 168], new Set([S.SIGN]), 4);
  textFlat(ctx, 'SAMBA', 435 + PAD.x, 206 + PAD.y, [154, 26, 16], new Set([S.POSTER]), 2);
  textFlat(ctx, 'SEXTA', 435 + PAD.x, 222 + PAD.y, [42, 26, 8], new Set([S.POSTER]), 2);
}

function post(ctx) {
  halo(ctx, HEAD.x + 4 + PAD.x, HEAD.y + 4 + PAD.y, 40, [255, 210, 130], 0.55);
  halo(ctx, ORE.x + PAD.x, ORE.top + 14 + PAD.y, 18, [255, 244, 220], 0.4);
  for (const lx of [BAR.x0 + 80, BAR.x1 - 40]) halo(ctx, lx + PAD.x, 9 + PAD.y, 16, [255, 236, 200], 0.4);
}

export const PIXEL = {
  colors: COLORS,
  dither: new Set([S.WALK_W, S.SLATE, S.BASE]),
  smooth: new Set([S.OCHRE, S.BLUE, S.ASPHALT]),
  spec: new Set([S.POLE, S.LAMP_HEAD, S.SHELL, S.PHONE, S.PHONE_D, S.TILE_W, S.TILE_B, S.SPOT, S.DOOR, S.DOOR_FRAME, S.NAIL]),
  flats: new Set([S.OCHRE, S.BLUE, S.WALK_W, S.ASPHALT, S.SLATE, S.INSIDE]),
  noEdge: new Set([S.OCHRE, S.BLUE, S.WALK_W, S.ASPHALT, S.SKY, S.INSIDE, S.BASE]),
  decals,
  post,
  vignette: { cx: 500 + PAD.x, cy: 300, rx: 760, ry: 470, start: 0.4, k: 1.3, max: 0.65 },
};
