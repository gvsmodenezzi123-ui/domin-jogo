// Versão 4.0: o personagem do criador. A mesma linha de montagem do elenco (bake.mjs), só que para
// uma ficha que chega pronta do jogo (src/character/charModel.js) e rodando no navegador, nos
// trabalhadores (src/character/renderWorker.js): os raios por faixa de linhas, o acabamento (os
// tons, a limpeza, os contornos e os detalhes à mão) e os quadros já no formato do elenco (a paleta
// com as corridas em base64, os humores e os emotes como recortes por cima do parado).
import { cleanup, compose, pixelize, render } from './r3d.mjs';
import { FH, FW, frontCfg } from './front.mjs';
import { SH, SW, seatCfg } from './seat.mjs';
import { paramsOf } from './cast.mjs';
import { frontDecals } from './fdecals.mjs';
import { sideDecals } from './sdecals2.mjs';
import { EYE_Y, EYE_Z } from './head.mjs';
import { GESTURE_FACE, frontGesture, frontRaise, sideGesture, sideRaise } from './gestures.mjs';
import { fillHoles } from './holes.mjs';
import { clamp, norm } from './sdf.mjs';

export { FH, FW, SH, SW, GESTURE_FACE };
/** As regiões do rosto (os humores, de frente e de lado) e a do braço do emote sentado. */
export const FACE_F = [44, 26, 136, 118];
export const FACE_S = [62, 34, 136, 118];
export const GEST_S = [20, 40, 200, 250];
/** A chave que o motor vê (nenhuma tabela do elenco tem: sem objeto na mão, sem barriga de ninguém). */
const KEY = 'criado';

/**
 * Os parâmetros do modelo: a ficha do jogo (art/portraitSpecs.js) e o que só o criador escolhe
 * (`spec.vol`: a idade, o sorriso, o nariz, a barriga, as mangas, a bota, o sapato e os ajustes
 * finos de quem começou do elenco).
 */
export function customParams(spec) {
  const v = spec.vol ?? {};
  const P = paramsOf(KEY, spec);
  const age = v.age === 'young' || v.age === 'old' ? v.age : 'adult';
  P.age = age;
  if (age === 'young') P.bags = Math.min(P.bags, 0.8);
  if (age === 'old' && !P.bags) P.bags = 1.4;
  if (P.fem && age === 'young') {
    P.youth = true;
    P.bags = 0;
  }
  P.smile = Number.isFinite(v.smile) ? clamp(v.smile, -1, 1.2) : 0;
  if (v.nose) P.nose = v.nose;
  if (Number.isFinite(v.bags)) P.bags = clamp(v.bags, 0, 3);
  if (Number.isFinite(v.hairLine)) P.hairLine = clamp(v.hairLine, -8, 8);
  if (Number.isFinite(v.ear)) P.ear = clamp(v.ear, -3, 3);
  if (Number.isFinite(v.belly) && v.belly > 0) P.belly = clamp(v.belly, 0, 4);
  if (v.rolled) P.rolled = true;
  if (v.boots) P.boots = true;
  if (v.shoe) P.shoe = v.shoe;
  return P;
}

/** O gesto do emote `g` ({ id, f } ou { id, raise }) no lado pedido. */
function poseOf(view, g) {
  if (!g) return null;
  if (view === 'front') return g.raise != null ? frontRaise(g.id, g.raise) : frontGesture(g.id, g.f ?? 0);
  return g.raise != null ? sideRaise(g.id, g.raise) : sideGesture(g.id, g.f ?? 0);
}

/** A câmera, a cena e as luzes de uma vista: 'front' (o busto), 'upper' ou 'legs' (sentado de lado). */
export function viewCfg(P, view, mood = 'idle', gesture = null) {
  const pose = poseOf(view, gesture);
  if (view === 'front') return { cfg: frontCfg(P, mood, pose), W: FW, H: FH };
  return { cfg: seatCfg(P, view, mood, 'madeira', pose), W: SW, H: SH };
}

/**
 * Os raios de um retângulo de subpixels [i0, i1) × [j0, j1) (a conta do `render` de r3d.mjs, sem a
 * margem: quem pede as faixas já pediu com ela).
 */
export function renderRows(cfg, ss, i0, i1, j0, j1) {
  const { scene, origin, dir, maxT } = cfg;
  const shadeScene = cfg.shade ?? scene;
  const view = [-dir[0], -dir[1], -dir[2]];
  const L = cfg.key;
  const F = cfg.fill;
  const B = cfg.back;
  const w = { key: 1, fill: 0.2, back: 0.45, amb: 0.12, ...(cfg.w ?? {}) };
  const hv = norm(L[0] + view[0], L[1] + view[1], L[2] + view[2]);
  const bw = i1 - i0;
  const n = bw * (j1 - j0);
  const out = { mat: new Uint8Array(n), lit: new Float32Array(n), z: new Float32Array(n).fill(-1e9), spec: new Float32Array(n) };
  const normal = (x, y, z) => {
    const e = 0.12;
    return norm(scene(x + e, y, z) - scene(x - e, y, z), scene(x, y + e, z) - scene(x, y - e, z), scene(x, y, z + e) - scene(x, y, z - e));
  };
  const softShadow = (x, y, z) => {
    let res = 1;
    let t = 0.6;
    for (let i = 0; i < 48 && t < 110; i += 1) {
      const h = shadeScene(x + L[0] * t, y + L[1] * t, z + L[2] * t);
      if (h < 0.02) return 0;
      res = Math.min(res, (9 * h) / t);
      t += clamp(h, 0.3, 5);
    }
    return clamp(res, 0, 1);
  };
  const occlusion = (x, y, z, nn) => {
    let occ = 0;
    let wt = 1;
    for (let i = 1; i <= 5; i += 1) {
      const d = i * 1.35;
      occ += (d - shadeScene(x + nn[0] * d, y + nn[1] * d, z + nn[2] * d)) * wt;
      wt *= 0.62;
    }
    return clamp(1 - occ * 0.14, 0, 1);
  };
  for (let j = j0; j < j1; j += 1) {
    const sy = (j + 0.5) / ss;
    for (let i = i0; i < i1; i += 1) {
      const sx = (i + 0.5) / ss;
      const o = origin(sx, sy);
      let t = 0;
      let hit = false;
      for (let s = 0; s < 260 && t < maxT; s += 1) {
        const d = scene(o[0] + dir[0] * t, o[1] + dir[1] * t, o[2] + dir[2] * t);
        if (d < 0.03) {
          hit = true;
          break;
        }
        t += Math.max(d * 0.8, 0.04);
      }
      if (!hit) continue;
      const x = o[0] + dir[0] * t;
      const y = o[1] + dir[1] * t;
      const z = o[2] + dir[2] * t;
      scene(x, y, z);
      const m = cfg.mat();
      const k = (j - j0) * bw + (i - i0);
      const nn = normal(x, y, z);
      const dif = Math.max(0, nn[0] * L[0] + nn[1] * L[1] + nn[2] * L[2]);
      const sh = dif > 0 ? softShadow(x + nn[0] * 0.25, y + nn[1] * 0.25, z + nn[2] * 0.25) : 0;
      const ao = occlusion(x, y, z, nn);
      const fill = Math.max(0, nn[0] * F[0] + nn[1] * F[1] + nn[2] * F[2]);
      const back = Math.max(0, nn[0] * B[0] + nn[1] * B[1] + nn[2] * B[2]);
      const facing = 1 - Math.max(0, nn[0] * view[0] + nn[1] * view[1] + nn[2] * view[2]);
      out.mat[k] = m;
      out.z[k] = -t;
      out.spec[k] = Math.max(0, nn[0] * hv[0] + nn[1] * hv[1] + nn[2] * hv[2]) ** 28 * sh;
      out.lit[k] = w.key * dif * (0.25 + 0.75 * sh) * (0.6 + 0.4 * ao) + fill * w.fill * ao + w.amb * ao + back * facing * w.back;
    }
  }
  return out;
}

/**
 * O acabamento: junta as faixas ({ i0, i1, j0, j1, mat, lit, z, spec }) e devolve o RGBA do quadro.
 * Com `keepPx`, devolve { img, px }: os tons e materiais guardados (`px`) para trocar a cor depois.
 */
export function finishBands(spec, view, mood, ss, bands, gesture = null, keepPx = false) {
  const P = customParams(spec);
  const { cfg, W, H } = viewCfg(P, view, mood, gesture);
  const n = W * H * ss * ss;
  const R = { ss, mat: new Uint8Array(n), lit: new Float32Array(n), z: new Float32Array(n).fill(-1e9), spec: new Float32Array(n) };
  const WS = W * ss;
  for (const b of bands) {
    const bw = b.i1 - b.i0;
    for (let j = b.j0; j < b.j1; j += 1) {
      const src = (j - b.j0) * bw;
      const dst = j * WS + b.i0;
      R.mat.set(b.mat.subarray(src, src + bw), dst);
      R.lit.set(b.lit.subarray(src, src + bw), dst);
      R.z.set(b.z.subarray(src, src + bw), dst);
      R.spec.set(b.spec.subarray(src, src + bw), dst);
    }
  }
  const Px = pixelStage(cfg, R);
  const img = paintStage(cfg, P, view, mood, Px);
  return keepPx ? { img, px: cropPx(Px, W, H) } : img;
}

/** Os tons e os materiais de cada pixel (o que sai dos raios: a parte cara, que não depende da cor). */
function pixelStage(cfg, R) {
  const Px = pixelize(cfg, R);
  cleanup(cfg, Px);
  return Px;
}

/** A pintura: as rampas de cor, os contornos e os detalhes à mão (barata: trocar a cor só refaz isto). */
function paintStage(cfg, P, view, mood, Px) {
  const img = compose(cfg, Px);
  if (view === 'front') frontDecals(img, Px, P, cfg.ramps, mood, 7);
  else sideDecals(img, Px, P, cfg.ramps, mood, view, 11);
  // versão 4.1: sem furos (o cenário aparecendo entre o olho e o nariz, de perfil)
  if (view === 'front' || view === 'upper') fillHoles(img, cfg.W, cfg.H, view === 'front' ? FACE_F : FACE_S);
  return img;
}

/** Só o retângulo que tem desenho (os materiais, os tons e a profundidade), para guardar pouco. */
export function cropPx(Px, W, H) {
  let x0 = W;
  let y0 = H;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < H; y += 1)
    for (let x = 0; x < W; x += 1) {
      if (!Px.mat[y * W + x]) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  if (x1 < 0) return { x: 0, y: 0, w: 0, h: 0, mat: new Uint8Array(0), tone: new Int8Array(0), z: new Float32Array(0) };
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  const out = { x: x0, y: y0, w, h, mat: new Uint8Array(w * h), tone: new Int8Array(w * h), z: new Float32Array(w * h) };
  for (let y = 0; y < h; y += 1) {
    const a = (y + y0) * W + x0;
    out.mat.set(Px.mat.subarray(a, a + w), y * w);
    out.tone.set(Px.tone.subarray(a, a + w), y * w);
    out.z.set(Px.z.subarray(a, a + w), y * w);
  }
  return out;
}

/** O quadro inteiro de volta a partir do recorte guardado. */
export function expandPx(px, W, H) {
  const mat = new Uint8Array(W * H);
  const tone = new Int8Array(W * H).fill(-1);
  const z = new Float32Array(W * H).fill(-1e9);
  for (let y = 0; y < px.h; y += 1) {
    const a = (y + px.y) * W + px.x;
    mat.set(px.mat.subarray(y * px.w, (y + 1) * px.w), a);
    tone.set(px.tone.subarray(y * px.w, (y + 1) * px.w), a);
    z.set(px.z.subarray(y * px.w, (y + 1) * px.w), a);
  }
  return { mat, tone, z };
}

/** Um quadro inteiro (ou só a `region`, com a margem de 3 do motor) num trabalhador só (`keepPx`: { img, px }). */
export function renderImage(spec, view, mood = 'idle', ss = 2, region = null, gesture = null, keepPx = false) {
  const P = customParams(spec);
  const { cfg, W, H } = viewCfg(P, view, mood, gesture);
  const R = render(region ? { ...cfg, region } : cfg, ss);
  const Px = pixelStage(cfg, R);
  const img = paintStage(cfg, P, view, mood, Px);
  return keepPx ? { img, px: cropPx(Px, W, H) } : img;
}

/**
 * Trocou só a cor: o mesmo desenho (`px`, de `renderImage`/`finishBands` com `keepPx` de uma ficha
 * com a mesma forma) pintado com as cores de `spec`, sem nenhum raio.
 */
export function recolorImage(spec, view, mood, gesture, px) {
  const P = customParams(spec);
  const { cfg, W, H } = viewCfg(P, view, mood, gesture);
  return paintStage(cfg, P, view, mood, expandPx(px, W, H));
}

// ------------------------------------------------------------------ os quadros no formato do elenco
const b64 = (bytes) => {
  if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64');
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
function rle(idx, wide) {
  const bytes = [];
  for (let p = 0; p < idx.length; ) {
    let n = 1;
    while (p + n < idx.length && idx[p + n] === idx[p] && n < 255) n += 1;
    bytes.push(n);
    if (wide) bytes.push(idx[p] >> 8, idx[p] & 255);
    else bytes.push(idx[p]);
    p += n;
  }
  return b64(Uint8Array.from(bytes));
}
/** get(x, y) → null (transparente), 'keep' (fica o de baixo) ou [r, g, b, a]. */
function pack(w, h, get, x0 = 0, y0 = 0) {
  const pal = new Map([
    ['t', 0],
    ['k', 1],
  ]);
  const idx = new Uint16Array(w * h);
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      const c = get(x0 + x, y0 + y);
      const key = c === null ? 't' : c === 'keep' ? 'k' : c.join(',');
      if (!pal.has(key)) pal.set(key, pal.size);
      idx[y * w + x] = pal.get(key);
    }
  const wide = pal.size > 255;
  const palBytes = [];
  for (const k of pal.keys()) palBytes.push(...(k === 't' || k === 'k' ? [0, 0, 0, 0] : k.split(',').map(Number)));
  return { x: x0, y: y0, w, h, i: wide ? 2 : 1, p: b64(Uint8Array.from(palBytes)), d: rle(idx, wide) };
}
const px = (img, W, x, y) => {
  const i = (y * W + x) * 4;
  return img[i + 3] ? [img[i], img[i + 1], img[i + 2], img[i + 3]] : null;
};
const same = (a, b) => (a === null && b === null) || (a && b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3]);
export function fullFrame(img, W, H) {
  return pack(W, H, (x, y) => px(img, W, x, y));
}
/** O recorte do que muda de `base` para `img`. */
export function deltaFrame(base, img, W, H) {
  let x0 = W;
  let y0 = H;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < H; y += 1)
    for (let x = 0; x < W; x += 1) {
      if (same(px(base, W, x, y), px(img, W, x, y))) continue;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  if (x1 < 0) return { x: 0, y: 0, w: 0, h: 0, i: 1, p: '', d: '' };
  return pack(
    x1 - x0 + 1,
    y1 - y0 + 1,
    (x, y) => {
      const a = px(base, W, x, y);
      const b = px(img, W, x, y);
      return same(a, b) ? 'keep' : b;
    },
    x0,
    y0,
  );
}
/** O emote: só onde `g` difere do mesmo rosto sem o gesto (`ref`), um pixel a mais em volta, sobre `top`. */
export function maskFrame(top, ref, g, W, H) {
  const mask = new Uint8Array(W * H);
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) if (!same(px(ref, W, x, y), px(g, W, x, y))) mask[y * W + x] = 1;
  const grow = Uint8Array.from(mask);
  for (let y = 1; y < H - 1; y += 1)
    for (let x = 1; x < W - 1; x += 1) if (mask[y * W + x - 1] || mask[y * W + x + 1] || mask[(y - 1) * W + x] || mask[(y + 1) * W + x]) grow[y * W + x] = 1;
  const out = Uint8ClampedArray.from(top);
  for (let p = 0; p < W * H; p += 1) if (grow[p]) out.set(g.subarray(p * 4, p * 4 + 4), p * 4);
  return deltaFrame(top, out, W, H);
}
/** Cola a região `reg` de `img` em cima de uma cópia de `base`. */
export function patchImage(base, img, W, reg) {
  const out = Uint8ClampedArray.from(base);
  for (let y = reg[1]; y < reg[3]; y += 1) out.set(img.subarray((y * W + reg[0]) * 4, (y * W + reg[2]) * 4), (y * W + reg[0]) * 4);
  return out;
}

/** Os pontos (a ponta do cigarro e os olhos, de frente e de lado), como o elenco. */
export function spotsOf(spec) {
  const P = customParams(spec);
  const spots = {
    eyes: [
      [38.25 - 12, EYE_Y / 2],
      [49.75 - 12, EYE_Y / 2],
    ],
    sideEye: [+((EYE_Z + 6 + 81) / 2).toFixed(1), +((EYE_Y + 1) / 2).toFixed(1)],
  };
  if (P.smokes && P.smokes !== 'toothpick' && P.cigFront && P.cigSide) {
    const e = P.cigFront.e;
    const s = P.cigSide.e;
    spots.ember = { x: +(e[0] / 2 - 12).toFixed(1), y: +(e[1] / 2).toFixed(1), grid: 64 };
    spots.sideEmber = { x: +((s[2] + 81) / 2).toFixed(1), y: +((s[1] + 1) / 2).toFixed(1) };
  }
  return spots;
}
