// A calçada da mesa online em volume, no palco das telas deitadas (LandStage: 1000 × 450 e a sobra
// de 48 × 88; a imagem tem 1096 × 626, 1 pixel = 1 unidade). As medidas da pintura
// (art/landStreet.js, em dobro): o céu de chuva, o muro ocre manchado com o lambe-lambe do samba, o
// poste com a luz de sódio, o orelhão laranja (a concha de fibra, o telefone, o fone no gancho), a
// fachada do Bar do Tio Zé (o reboco azul, o azulejo, a placa com os foquinhos e a porta de enrolar
// meio aberta, a luz de dentro vazando com o povo contra a luz), a calçada de pedra portuguesa em
// ondas, o meio-fio, o asfalto molhado com as poças e o cavalete de giz (a ardósia é do HTML).
import { add, reset } from '../../kit.mjs';
import { sdCapsule, sdRoundBox, sdRoundCone, sdSphere, smax, smin } from '../../sdf.mjs';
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
// versão 2.51: a calçada reorganizada para a tela nova do online. O muro ocre fica livre para os
// dois cartazes dos modos (HTML), o poste vai para a esquina do bar com a luz virada para eles, o
// orelhão sai, a porta do bar aparece aberta (a luz e o povo lá dentro) e o cavalete encolhe para
// a direita, onde ficam as ações.
const POLE_X = 492;
const HEAD = { x: 372, y: 22 };
const BAR = { x0: 528, x1: 1060 };
const DOOR = { x0: 560, x1: 700, y0: 64, open: 176 };
const BOARD = { x0: 722, y0: 64, x1: 984, y1: 360 };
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
  // o vão da porta (a fachada não tampa a luz de dentro)
  if (X > DOOR.x0 - 2 && X < DOOR.x1 + 2 && Y > DOOR.y0) return;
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


function lamp(X, Y, z) {
  // o poste de ferro, o braço e a cabeça de sódio
  add(sdRoundCone(X, Y, z, POLE_X, WALK + 6, 4, POLE_X, 40, 4, 4.6, 3), S.POLE);
  add(sdRoundBox(X, Y, z, POLE_X, WALK - 6, 4, 7, 10, 7, 2), S.POLE);
  // o braço sai do poste para a esquerda (a luz cai nos cartazes do muro)
  add(sdCapsule(X, Y, z, POLE_X, 46, 4, POLE_X - 30, 26, 4, 2), S.POLE);
  add(sdCapsule(X, Y, z, POLE_X - 30, 26, 4, HEAD.x + 16, 20, 4, 2), S.POLE);
  const head = sdRoundBox(X, Y, z, HEAD.x, HEAD.y, 4, 18, 4.4, 8, 3);
  const mouth = sdRoundBox(X, Y, z, HEAD.x, HEAD.y + 4, 4, 15, 3, 6, 2);
  add(smax(head, -mouth, 0.6), S.LAMP_HEAD);
  add(sdRoundBox(X, Y, z, HEAD.x, HEAD.y + 3, 4, 13, 1.8, 5, 1.6), S.LAMP);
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
  const jamb = sdRoundBox(X, Y, z, (x0 + x1) / 2, (y0 + WALK) / 2, WALL_Z + 2, (x1 - x0) / 2 + 8, (WALK - y0) / 2 + 4, 3, 1);
  const gap = Math.max(Math.abs(X - (x0 + x1) / 2) - (x1 - x0) / 2, Math.abs(Y - (y0 + WALK + 12) / 2) - (WALK + 12 - y0) / 2);
  add(smax(jamb, -gap, 0.5), S.DOOR_FRAME);
  if (Y < open) {
    const ly = (((Y - y0) % 8) + 8) % 8;
    add(Math.max(Math.abs(X - (x0 + x1) / 2) - (x1 - x0) / 2, y0 - Y, Y - open, z - (WALL_Z + 4) - Math.sin((ly / 8) * Math.PI) * 1.2), S.DOOR);
  } else {
    // a luz lá dentro e o povo contra a luz (duas pessoas na mesa, as banquetas)
    add(Math.max(Math.abs(X - (x0 + x1) / 2) - (x1 - x0) / 2, open - Y, z - (WALL_Z - 30)), S.INSIDE);
    // dois na mesa jogando, contra a luz (as costas e a cabeça), a mesinha e a lâmpada pendurada
    // a prateleira do fundo com as garrafas (silhuetas contra a luz)
    add(sdRoundBox(X, Y, z, (x0 + x1) / 2, open + 30, WALL_Z - 28, (x1 - x0) / 2, 1.6, 2, 0.6), S.PEOPLE);
    for (let i = 0; i < 9; i += 1) {
      const bx = x0 + 10 + i * 15 + (i % 3) * 2;
      const bh = 9 + ((i * 7) % 5);
      add(smin(sdRoundBox(X, Y, z, bx, open + 28 - bh / 2, WALL_Z - 28, 2.6, bh / 2, 2, 1.2), sdCapsule(X, Y, z, bx, open + 28 - bh, WALL_Z - 28, bx, open + 22 - bh - 5, WALL_Z - 28, 1), 1.2), S.PEOPLE);
    }
    // os dois na mesa: os ombros arredondados, a cabeça (um de boné) e o braço apoiado na mesa
    for (const [px, pw, hy, dir] of [
      [x0 + 30, 26, open + 40, 1],
      [x0 + 112, 28, open + 36, -1],
    ]) {
      const body = sdRoundCone(X, Y, z, px, WALK + 4, WALL_Z - 14, px, hy + 24, WALL_Z - 14, pw / 2 - 2, pw / 2);
      const head = sdSphere(X, Y, z, px + dir * 2, hy, WALL_Z - 14, 8.5);
      add(smin(body, head, 3), S.PEOPLE);
      add(sdCapsule(X, Y, z, px + dir * 8, hy + 30, WALL_Z - 14, px + dir * 30, open + 72, WALL_Z - 16, 3.4), S.PEOPLE);
    }
    add(sdRoundBox(X, Y, z, x0 + 32, open + 32, WALL_Z - 14, 9, 2, 6, 1), S.PEOPLE);
    add(sdRoundBox(X, Y, z, x0 + 71, open + 74, WALL_Z - 16, 26, 3, 10, 1), S.PEOPLE);
    for (const lx of [x0 + 54, x0 + 88]) add(sdCapsule(X, Y, z, lx, open + 76, WALL_Z - 16, lx, WALK, WALL_Z - 16, 2), S.PEOPLE);
    add(sdCapsule(X, Y, z, x0 + 71, open - 4, WALL_Z - 24, x0 + 71, open + 20, WALL_Z - 24, 0.8), S.PEOPLE);
    add(sdSphere(X, Y, z, x0 + 71, open + 24, WALL_Z - 24, 4), S.BULB);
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
  group(X, Y, z, [HEAD.x - 26, 8, -6, POLE_X + 12, WALK + 12, 14], lamp);
  group(X, Y, z, [BAR.x0 - 4, -12, WALL_Z - 34, BAR.x1 + 4, WALK + 4, WALL_Z + 18], facade);
  group(X, Y, z, [BOARD.x0 - 30, BOARD.y0 - 14, 0, BOARD.x1 + 30, WALK + 60, 38], easel);
  ground(X, Y, z);
  return acc.D;
}
export const shade = scene;

const L = (x, y, zz) => [x + PAD.x, y + PAD.y, zz];
export const LIGHTS = [
  // a luz de sódio do poste, a luz de dentro do bar vazando pela porta, a do orelhão e os foquinhos
  { p: L(HEAD.x, 30, 4), c: [1, 0.72, 0.4], k: 2.6, R: 360, shadow: true },
  { p: L((DOOR.x0 + DOOR.x1) / 2, 250, WALL_Z - 6), c: [1, 0.72, 0.4], k: 1.7, R: 240, shadow: true },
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
        const pd = Math.hypot((X - HEAD.x + 20) / 8, (Y - 444) / 1);
        const pd2 = Math.hypot((X - (DOOR.x0 + DOOR.x1) / 2) / 10, (Y - 460) / 1);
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
}

function post(ctx) {
  // a luz de dentro do bar derramando na calçada (um leque que abre para a frente)
  const cx = (DOOR.x0 + DOOR.x1) / 2;
  for (let y = WALK + PAD.y; y < CURB + PAD.y; y += 1)
    for (let x = DOOR.x0 - 60 + PAD.x; x < DOOR.x1 + 60 + PAD.x; x += 1) {
      const p = y * ctx.W + x;
      if (ctx.mat[p] !== S.WALK_W) continue;
      const [X, Y] = st(x, y);
      const spread = (DOOR.x1 - DOOR.x0) / 2 + (Y - WALK) * 0.5;
      const k = 1 - (Y - WALK) / (CURB - WALK);
      if (Math.abs(X - cx) < spread && bayer(x, y) < 0.35 + k * 0.5) {
        const o = ctx.img;
        const a = 0.3 * k + 0.08;
        o[p * 4] = o[p * 4] * (1 - a) + 255 * a;
        o[p * 4 + 1] = o[p * 4 + 1] * (1 - a) + 196 * a;
        o[p * 4 + 2] = o[p * 4 + 2] * (1 - a) + 110 * a;
      }
    }
  halo(ctx, HEAD.x + PAD.x, HEAD.y + 4 + PAD.y, 40, [255, 210, 130], 0.55);
  halo(ctx, DOOR.x0 + 71 + PAD.x, DOOR.open + 24 + PAD.y, 12, [255, 236, 190], 0.45);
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
