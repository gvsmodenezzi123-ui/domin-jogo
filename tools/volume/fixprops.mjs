// node tools/volume/fixprops.mjs src/components/art/cast [chaves...]
// Versão 4.1: o objeto na mão que faz o emote (o taco do Baiano, a chave do Alemão, a moeda...)
// ficava boiando no quadro do gesto: o braço do emote só cobria a caixa dele, e o resto do objeto
// do parado continuava lá (a ponta do taco solta no ar). Aqui o objeto é medido (o busto
// renderizado com e sem ele) e apagado de cada quadro de gesto que usa o braço que o segura; o
// que ele tapava (o peito, a manga) é preenchido com a cor vizinha do mesmo material.
import { readdirSync } from 'node:fs';
import { readCast, writeCast } from './castio.mjs';
import { decode, encode } from './castlayers.mjs';
import { pixelize, render } from './r3d.mjs';
import { frontCfg } from './front.mjs';
import { paramsOf } from './cast.mjs';
import { PROPS } from './props.mjs';
import { frontGesture } from './gestures.mjs';

const W = 176;
const H = 168;
const A = new URL('../../src/components/art/', import.meta.url).href;
const { PORTRAITS, NPC_PORTRAITS } = await import(A + 'portraitSpecs.js');
const all = { ...PORTRAITS, ...NPC_PORTRAITS };

function mats(P) {
  const cfg = frontCfg(P, 'idle');
  return pixelize(cfg, render(cfg, 2)).mat;
}

/** A máscara do objeto (com folga de 2 px: o contorno da pixel art fica fora do objeto) e o material de cada pixel sem ele. */
function propMask(key) {
  const P = paramsOf(key, all[key]);
  const withP = mats(P);
  const real = PROPS[key].scene;
  PROPS[key].scene = () => {};
  let without;
  try {
    without = mats(P);
  } finally {
    PROPS[key].scene = real;
  }
  const raw = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i += 1) if (withP[i] && withP[i] !== without[i]) raw[i] = 1;
  const mask = new Uint8Array(W * H);
  for (let y = 0; y < H; y += 1)
    for (let x = 0; x < W; x += 1) {
      if (!raw[y * W + x]) continue;
      for (let dy = -2; dy <= 2; dy += 1)
        for (let dx = -2; dx <= 2; dx += 1) {
          const X = x + dx;
          const Y = y + dy;
          if (X >= 0 && Y >= 0 && X < W && Y < H) mask[Y * W + X] = 1;
        }
    }
  return { mask, without };
}

/** O parado montado (rgba por pixel do quadro). */
function flat(L) {
  const img = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < L.h; y += 1)
    for (let x = 0; x < L.w; x += 1) {
      const s = y * L.w + x;
      const X = L.x + x;
      const Y = L.y + y;
      if (X < 0 || Y < 0 || X >= W || Y >= H || L.keep[s]) continue;
      img.set(L.px.subarray(s * 4, s * 4 + 4), (Y * W + X) * 4);
    }
  return img;
}

/** O que fica no lugar do objeto: nada (se sem ele ali é vazio) ou a cor do vizinho do mesmo material. */
function underneath(idle, mask, without) {
  const out = new Uint8ClampedArray(W * H * 4);
  const done = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i += 1) if (!mask[i]) done[i] = 1;
  for (let pass = 0; pass < 40; pass += 1) {
    let changed = false;
    const next = [];
    for (let y = 0; y < H; y += 1)
      for (let x = 0; x < W; x += 1) {
        const i = y * W + x;
        if (done[i]) continue;
        if (!without[i]) {
          next.push([i, null]);
          continue;
        }
        for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const X = x + dx;
          const Y = y + dy;
          if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
          const j = Y * W + X;
          if (!done[j] || without[j] !== without[i]) continue;
          const c = mask[j] ? out.subarray(j * 4, j * 4 + 4) : idle.subarray(j * 4, j * 4 + 4);
          if (!c[3]) continue;
          next.push([i, Uint8ClampedArray.from(c)]);
          break;
        }
      }
    for (const [i, c] of next) {
      if (c) out.set(c, i * 4);
      done[i] = 1;
      changed = true;
    }
    if (!changed) break;
  }
  return out;
}

function eraseInto(L, mask, under) {
  let x0 = W;
  let y0 = H;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < H; y += 1)
    for (let x = 0; x < W; x += 1)
      if (mask[y * W + x]) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
  if (x1 < 0) return L;
  const nx = Math.min(L.x, x0);
  const ny = Math.min(L.y, y0);
  const nw = Math.max(L.x + L.w, x1 + 1) - nx;
  const nh = Math.max(L.y + L.h, y1 + 1) - ny;
  const px = new Uint8ClampedArray(nw * nh * 4);
  const keep = new Uint8Array(nw * nh).fill(1);
  for (let y = 0; y < L.h; y += 1)
    for (let x = 0; x < L.w; x += 1) {
      const s = y * L.w + x;
      const t = (L.y + y - ny) * nw + (L.x + x - nx);
      keep[t] = L.keep[s];
      px.set(L.px.subarray(s * 4, s * 4 + 4), t * 4);
    }
  let n = 0;
  for (let y = 0; y < nh; y += 1)
    for (let x = 0; x < nw; x += 1) {
      const X = nx + x;
      const Y = ny + y;
      const i = Y * W + X;
      if (!mask[i]) continue;
      const t = y * nw + x;
      // o braço do gesto passa por cima: fica o braço
      if (!keep[t] && px[t * 4 + 3]) continue;
      keep[t] = 0;
      px.set(under.subarray(i * 4, i * 4 + 4), t * 4);
      n += 1;
    }
  return { ...L, x: nx, y: ny, w: nw, h: nh, px, keep, src: { ...L.src, x: nx, y: ny, w: nw, h: nh }, n };
}

const [dir, ...only] = process.argv.slice(2);
const keys = only.length ? only : readdirSync(dir).filter((f) => f.endsWith('.g.js')).map((f) => f.replace('.g.js', ''));
for (const key of keys) {
  const held = new Set((PROPS[key]?.arms ?? []).map((a) => a.s));
  if (!held.size || !all[key]) continue;
  const data = await readCast(dir, key);
  if (!data?.frontG) continue;
  const { mask, without } = propMask(key);
  const under = underneath(flat(decode(data.front.idle)), mask, without);
  let total = 0;
  for (const set of [data.frontG, data.frontR]) {
    for (const g of Object.keys(set ?? {})) {
      if (!frontGesture(g, 0).arms.some((a) => held.has(a.s))) continue;
      set[g] = set[g].map((f) => {
        if (!f) return f;
        const L = eraseInto(decode(f), mask, under);
        total += L.n ?? 0;
        return encode(L);
      });
    }
  }
  writeCast(dir, key, data);
  console.log(key, 'objeto apagado', total);
}
