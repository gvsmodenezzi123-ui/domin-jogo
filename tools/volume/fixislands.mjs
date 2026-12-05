// node tools/volume/fixislands.mjs src/components/art/cast [chaves...]
// Versão 4.1: os pedacinhos soltos no ar nos quadros montados (a ponta de um objeto cortada pela
// caixa do braço do emote, um risco de 1 px que sobrou da camada do gesto). Em cada quadro montado
// como o jogo monta, uma ilha pequena que no parado fazia parte de uma coisa maior (ou que nem
// existia no parado) é apagada pela camada de cima.
import { readdirSync } from 'node:fs';
import { readCast, writeCast } from './castio.mjs';
import { decode, encode } from './castlayers.mjs';

const GESTURE_BASE = { joinha: 'smug', negativo: 'smug', dedo: 'smug', palmas: 'smug' };
const MAX = 80;

function compose(W, H, layers) {
  const a = new Uint8Array(W * H);
  layers.forEach((L, li) => {
    for (let y = 0; y < L.h; y += 1)
      for (let x = 0; x < L.w; x += 1) {
        const s = y * L.w + x;
        if (L.keep[s]) continue;
        const X = L.x + x;
        const Y = L.y + y;
        if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
        if (!L.px[s * 4 + 3] && li === 0) continue;
        a[Y * W + X] = L.px[s * 4 + 3] ? 1 : 0;
      }
  });
  return a;
}
function components(W, H, a) {
  const id = new Int32Array(W * H).fill(-1);
  const sizes = [];
  const stack = [];
  for (let i = 0; i < W * H; i += 1) {
    if (!a[i] || id[i] >= 0) continue;
    const c = sizes.length;
    let n = 0;
    id[i] = c;
    stack.push(i);
    while (stack.length) {
      const p = stack.pop();
      n += 1;
      const x = p % W;
      const y = (p / W) | 0;
      for (let dy = -1; dy <= 1; dy += 1)
        for (let dx = -1; dx <= 1; dx += 1) {
          const X = x + dx;
          const Y = y + dy;
          if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
          const q = Y * W + X;
          if (a[q] && id[q] < 0) {
            id[q] = c;
            stack.push(q);
          }
        }
    }
    sizes.push(n);
  }
  return { id, sizes };
}
/** Os pixels a apagar na montagem `layers` (comparada com o parado `base`). */
function orphans(W, H, layers, idleC) {
  const a = compose(W, H, layers);
  const { id, sizes } = components(W, H, a);
  const members = sizes.map(() => []);
  for (let i = 0; i < W * H; i += 1) if (id[i] >= 0) members[id[i]].push(i);
  const out = [];
  members.forEach((list, c) => {
    if (sizes[c] > MAX) return;
    let bigger = 0;
    let fresh = 0;
    for (const i of list) {
      if (idleC.id[i] < 0) fresh += 1;
      else bigger = Math.max(bigger, idleC.sizes[idleC.id[i]]);
    }
    const orphan = bigger > sizes[c] * 2 + 6 || (fresh === list.length && sizes[c] <= 12);
    if (orphan) { out.push(...list); if (process.env.DBG) { const xs=list.map(i=>i%W), ys=list.map(i=>(i/W)|0); console.log("  ilha", sizes[c], "x", Math.min(...xs), Math.max(...xs), "y", Math.min(...ys), Math.max(...ys), fresh===list.length?"nova":"cortada"); } }
  });
  return out;
}
function eraseInto(L, W, list) {
  if (!list.length) return null;
  let x0 = L.x, y0 = L.y, x1 = L.x + L.w - 1, y1 = L.y + L.h - 1;
  for (const i of list) {
    const x = i % W;
    const y = (i / W) | 0;
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  const nw = x1 - x0 + 1;
  const nh = y1 - y0 + 1;
  const px = new Uint8ClampedArray(nw * nh * 4);
  const keep = new Uint8Array(nw * nh).fill(1);
  for (let y = 0; y < L.h; y += 1)
    for (let x = 0; x < L.w; x += 1) {
      const s = y * L.w + x;
      const t = (L.y + y - y0) * nw + (L.x + x - x0);
      keep[t] = L.keep[s];
      px.set(L.px.subarray(s * 4, s * 4 + 4), t * 4);
    }
  for (const i of list) {
    const t = (((i / W) | 0) - y0) * nw + ((i % W) - x0);
    keep[t] = 0;
    px.set([0, 0, 0, 0], t * 4);
  }
  return { ...L, x: x0, y: y0, w: nw, h: nh, px, keep, src: { ...L.src, x: x0, y: y0, w: nw, h: nh } };
}

function fixView(group, groupG, groupR, W, H, skip) {
  if (!group?.idle) return 0;
  const base = decode(group.idle);
  const idleC = components(W, H, compose(W, H, [base]));
  let n = 0;
  for (const mood of Object.keys(group)) {
    if (mood === 'idle' || skip.has(mood) || !group[mood]) continue;
    const L = decode(group[mood]);
    const list = orphans(W, H, [base, L], idleC);
    const M = eraseInto(L, W, list);
    if (M) {
      group[mood] = encode(M);
      n += list.length;
    }
  }
  for (const set of [groupG, groupR]) {
    for (const g of Object.keys(set ?? {})) {
      const face = GESTURE_BASE[g] && group[GESTURE_BASE[g]] ? decode(group[GESTURE_BASE[g]]) : null;
      set[g] = set[g].map((f) => {
        if (!f) return f;
        const arm = decode(f);
        const list = orphans(W, H, face ? [base, face, arm] : [base, arm], idleC);
        const M = eraseInto(arm, W, list);
        if (!M) return f;
        n += list.length;
        return encode(M);
      });
    }
  }
  return n;
}

const [dir, ...only] = process.argv.slice(2);
const keys = only.length ? only : readdirSync(dir).filter((f) => f.endsWith('.g.js')).map((f) => f.replace('.g.js', ''));
for (const key of keys) {
  const data = await readCast(dir, key);
  if (!data) continue;
  const front = fixView(data.front, data.frontG, data.frontR, 176, 168, new Set());
  const side = fixView(data.side, data.sideG, data.sideR, 240, 328, new Set(['legs']));
  if (front || side) writeCast(dir, key, data);
  console.log(key, 'frente', front, 'lado', side);
}
