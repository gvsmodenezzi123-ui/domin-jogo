// node tools/volume/fixholes.mjs src/components/art/cast [chaves...]
// Versão 4.1: tapa os furos dos quadros já prontos do elenco (o cenário aparecendo entre o olho e o
// nariz de perfil, e os furinhos de 1 a 4 pixels), sem renderizar de novo. Cada quadro é montado
// como o jogo monta (o parado + o rosto + o braço do emote); o pixel tapado vai para a camada que o
// deixou transparente.
import { readdirSync } from 'node:fs';
import { readCast, writeCast } from './castio.mjs';
import { fillHoles } from './holes.mjs';

const FACE_F = [44, 26, 136, 118];
const FACE_S = [62, 34, 136, 118];
const GESTURE_BASE = { joinha: 'smug', negativo: 'smug', dedo: 'smug', palmas: 'smug' };

const bytes = (s) => Uint8Array.from(Buffer.from(s, 'base64'));
function decode(f) {
  const n = f.w * f.h;
  const px = new Uint8ClampedArray(n * 4);
  const keep = new Uint8Array(n);
  if (n) {
    const pal = bytes(f.p);
    const rle = bytes(f.d);
    let o = 0;
    for (let i = 0; i < rle.length; ) {
      const run = rle[i];
      let idx = rle[i + 1];
      i += 2;
      if (f.i === 2) {
        idx = (idx << 8) | rle[i];
        i += 1;
      }
      for (let k = 0; k < run; k += 1) {
        if (idx === 1) keep[o] = 1;
        else if (idx > 1) px.set(pal.subarray(idx * 4, idx * 4 + 4), o * 4);
        o += 1;
      }
    }
  }
  return { src: f, x: f.x ?? 0, y: f.y ?? 0, w: f.w, h: f.h, px, keep, dirty: false };
}
function encode(L) {
  const pal = new Map([
    ['t', 0],
    ['k', 1],
  ]);
  const n = L.w * L.h;
  const idx = new Uint16Array(n);
  for (let s = 0; s < n; s += 1) {
    let key = 't';
    if (L.keep[s]) key = 'k';
    else if (L.px[s * 4 + 3]) key = `${L.px[s * 4]},${L.px[s * 4 + 1]},${L.px[s * 4 + 2]},${L.px[s * 4 + 3]}`;
    if (!pal.has(key)) pal.set(key, pal.size);
    idx[s] = pal.get(key);
  }
  const wide = pal.size > 255;
  const out = [];
  for (let p = 0; p < n; ) {
    let r = 1;
    while (p + r < n && idx[p + r] === idx[p] && r < 255) r += 1;
    out.push(r);
    if (wide) out.push(idx[p] >> 8, idx[p] & 255);
    else out.push(idx[p]);
    p += r;
  }
  const palBytes = [];
  for (const k of pal.keys()) palBytes.push(...(k === 't' || k === 'k' ? [0, 0, 0, 0] : k.split(',').map(Number)));
  return { ...L.src, i: wide ? 2 : 1, p: Buffer.from(palBytes).toString('base64'), d: Buffer.from(out).toString('base64') };
}

/** Monta como o jogo (castHD.boardOf): devolve a imagem e, por pixel, a camada que o pintou por último. */
function compose(W, H, layers) {
  const img = new Uint8ClampedArray(W * H * 4);
  const owner = new Int16Array(W * H).fill(-1);
  layers.forEach((L, li) => {
    for (let y = 0; y < L.h; y += 1)
      for (let x = 0; x < L.w; x += 1) {
        const s = y * L.w + x;
        if (L.keep[s]) continue;
        const X = L.x + x;
        const Y = L.y + y;
        if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
        if (!L.px[s * 4 + 3] && layers.length > 1 && li === 0) continue;
        img.set(L.px.subarray(s * 4, s * 4 + 4), (Y * W + X) * 4);
        owner[Y * W + X] = li;
      }
  });
  return { img, owner };
}
function inside(L, X, Y) {
  return X >= L.x && Y >= L.y && X < L.x + L.w && Y < L.y + L.h;
}
/** Tapa os furos da montagem `layers` e grava cada pixel na camada certa. Devolve quantos. */
function patch(W, H, layers, box) {
  const { img, owner } = compose(W, H, layers);
  const filled = fillHoles(img, W, H, box);
  for (const [j, c] of filled) {
    const X = j % W;
    const Y = (j / W) | 0;
    let li = owner[j];
    if (li < 0) {
      // ninguém pintou aqui: vai na camada de cima que cobre o ponto (ou no parado)
      li = 0;
      for (let k = layers.length - 1; k >= 0; k -= 1)
        if (inside(layers[k], X, Y)) {
          li = k;
          break;
        }
    }
    const L = layers[li];
    if (!inside(L, X, Y)) continue;
    const s = (Y - L.y) * L.w + (X - L.x);
    L.px.set(c, s * 4);
    L.keep[s] = 0;
    L.dirty = true;
  }
  return filled.size;
}

function fixView(group, groupG, groupR, W, H, box, skip) {
  if (!group?.idle) return 0;
  const base = decode(group.idle);
  let n = patch(W, H, [base], box);
  const opened = new Map();
  const open = (obj, k) => {
    if (!obj?.[k]) return null;
    if (!opened.has(obj[k])) opened.set(obj[k], [obj, k, decode(obj[k])]);
    return opened.get(obj[k])[2];
  };
  for (const mood of Object.keys(group)) {
    if (mood === 'idle' || skip.has(mood)) continue;
    const L = open(group, mood);
    if (L) n += patch(W, H, [base, L], box);
  }
  for (const set of [groupG, groupR]) {
    for (const g of Object.keys(set ?? {})) {
      const list = set[g];
      for (let k = 0; k < list.length; k += 1) {
        const arm = open(list, k);
        if (!arm) continue;
        const face = GESTURE_BASE[g] ? open(group, GESTURE_BASE[g]) : null;
        n += patch(W, H, face ? [base, face, arm] : [base, arm], box);
      }
    }
  }
  if (base.dirty) group.idle = encode(base);
  for (const [obj, k, L] of opened.values()) if (L.dirty) obj[k] = encode(L);
  return n;
}

const [dir, ...only] = process.argv.slice(2);
const keys = only.length ? only : readdirSync(dir).filter((f) => f.endsWith('.js') && !f.endsWith('.g.js') && f !== 'chairs.js').map((f) => f.replace('.js', ''));
for (const key of keys) {
  const data = await readCast(dir, key);
  if (!data) continue;
  const front = fixView(data.front, data.frontG, data.frontR, 176, 168, FACE_F, new Set());
  const side = fixView(data.side, data.sideG, data.sideR, 240, 328, FACE_S, new Set(['legs']));
  if (front || side) writeCast(dir, key, data);
  console.log(key, 'frente', front, 'lado', side);
}
