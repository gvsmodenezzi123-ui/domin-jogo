// node tools/volume/fixsil.mjs src/components/art/cast chaves...
// Versão 4.1: confere a silhueta de cada quadro de gesto de frente com o render de verdade (1×):
// o que está pintado no quadro montado mas fica vazio no render (um pedaço da mão que segurava o
// objeto, o contorno do objeto) é apagado na camada do braço.
import { readCast, writeCast } from './castio.mjs';
import { decode, encode } from './castlayers.mjs';
import { pixelize, render } from './r3d.mjs';
import { frontCfg } from './front.mjs';
import { paramsOf } from './cast.mjs';
import { GESTURE_FACE, RAISE_T, frontGesture, frontRaise } from './gestures.mjs';

const W = 176;
const H = 168;
const A = new URL('../../src/components/art/', import.meta.url).href;
const { PORTRAITS, NPC_PORTRAITS } = await import(A + 'portraitSpecs.js');
const all = { ...PORTRAITS, ...NPC_PORTRAITS };
const BASE = { joinha: 'smug', negativo: 'smug', dedo: 'smug', palmas: 'smug' };

function compose(layers) {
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
function erase(L, list) {
  let x0 = L.x, y0 = L.y, x1 = L.x + L.w - 1, y1 = L.y + L.h - 1;
  for (const i of list) {
    x0 = Math.min(x0, i % W); y0 = Math.min(y0, (i / W) | 0); x1 = Math.max(x1, i % W); y1 = Math.max(y1, (i / W) | 0);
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

const [dir, ...keys] = process.argv.slice(2);
for (const key of keys) {
  const data = await readCast(dir, key);
  const P = paramsOf(key, all[key]);
  const base = decode(data.front.idle);
  let total = 0;
  for (const [set, poseOf] of [[data.frontG, (id, f) => frontGesture(id, f)], [data.frontR, (id, f) => frontRaise(id, f)]]) {
    for (const id of Object.keys(set ?? {})) {
      const g0 = poseOf(id, 0);
      if (!g0.arms.every((a) => a.s === 1) && id !== 'palmas' && id !== 'calma') continue;
      set[id] = set[id].map((f, k) => {
        if (!f) return f;
        const g = poseOf(id, k);
        const cfg = frontCfg(P, GESTURE_FACE[id], g);
        const mat = pixelize(cfg, render(cfg, 1)).mat;
        const face = BASE[id] && data.front[BASE[id]] ? decode(data.front[BASE[id]]) : null;
        const arm = decode(f);
        const a = compose(face ? [base, face, arm] : [base, arm]);
        const list = [];
        for (let y = 20; y < H; y += 1)
          for (let x = 76; x < W; x += 1) {
            const i = y * W + x;
            if (!a[i] || mat[i]) continue;
            // (1 px de folga em volta do render: o contorno da pixel art)
            let near = false;
            for (let dy = -1; dy <= 1 && !near; dy += 1)
              for (let dx = -1; dx <= 1; dx += 1) {
                const X = x + dx;
                const Y = y + dy;
                if (X >= 0 && Y >= 0 && X < W && Y < H && mat[Y * W + X]) {
                  near = true;
                  break;
                }
              }
            if (!near) list.push(i);
          }
        total += list.length;
        return list.length ? encode(erase(arm, list)) : f;
      });
    }
  }
  writeCast(dir, key, data);
  console.log(key, 'silhueta', total);
}
