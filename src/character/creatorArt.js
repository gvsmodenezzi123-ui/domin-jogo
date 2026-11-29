/**
 * Versão 4.0: as pinturas do provador (o criador de personagem): a parede atrás do personagem no
 * espelho e no retrato (a mesma conta do retrato do jogo, art/portraitPixels.js, em qualquer
 * tamanho), a figura em cima da parede com a sombra, o retrato do perfil (o recorte de 128 do
 * busto) e os ícones de pixel das abas.
 */

const hexRgb = (h) => {
  const n = parseInt(String(h).slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** O sorteio do jogo (mulberry32, art/botecoScene.js): as estrelas da parede caem no mesmo lugar. */
function rngOf(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A parede de w × h (cada pixel dela vira 2 × 2 na tela): o degradê das duas cores, o desenho
 * (azulejo, madeira, tijolo, listras, cortina, estrelas, quadro, neon), a luz atrás da cabeça em
 * (cx, cy) e o escuro dos cantos.
 */
export function paintWall(w, h, st, cx, cy) {
  const top = hexRgb(st.paredeCima);
  const bottom = hexRgb(st.paredeBaixo);
  const pattern = st.parede;
  const r = rngOf(7);
  const out = new Uint8ClampedArray(w * h * 4);
  const glow = [255, 216, 144];
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      let c = mix(top, bottom, y / Math.max(1, h - 1));
      if (pattern === 'tiles' && (x % 10 === 0 || y % 10 === 0)) c = mix(c, [0, 0, 0], 0.25);
      if (pattern === 'tiles' && x % 10 === 1 && y % 10 !== 0) c = mix(c, [255, 255, 255], 0.06);
      if (pattern === 'wood' && Math.sin(x * 0.9 + Math.sin(y * 0.15) * 2) > 0.85) c = mix(c, [0, 0, 0], 0.22);
      if (pattern === 'wood' && x % 13 === 0) c = mix(c, [0, 0, 0], 0.35);
      if (pattern === 'stripes' && Math.floor(x / 5) % 2 === 0) c = mix(c, [255, 255, 255], 0.06);
      if (pattern === 'curtain') c = mix(c, [0, 0, 0], (Math.sin(x * 0.55) * 0.5 + 0.5) * 0.35);
      if (pattern === 'brick' && (y % 6 === 0 || (x + (Math.floor(y / 6) % 2) * 5) % 10 === 0)) c = mix(c, [0, 0, 0], 0.3);
      if (pattern === 'stars' && r() < 0.012) c = mix(c, [255, 246, 200], 0.8);
      if (pattern === 'frame') {
        const d = Math.min(x, y, w - 1 - x, h - 1 - y);
        if (d < 4) c = d === 0 ? [58, 40, 8] : d === 1 ? [255, 224, 138] : d === 3 ? [90, 60, 8] : [201, 150, 46];
      }
      if (pattern === 'neon' && Math.abs(y - 12 - Math.sin(x * 0.2) * 2) < 1) c = mix(c, [255, 74, 208], 0.7);
      const d = Math.hypot((x - cx) / 30, (y - cy) / 28);
      if (d < 1) c = mix(c, glow, (1 - d) * 0.18);
      const v = Math.hypot((x - w / 2) / (w * 0.62), (y - h / 2) / (h * 0.62));
      if (v > 0.8) c = mix(c, [0, 0, 0], Math.min(0.5, (v - 0.8) * 1.6));
      const i = (y * w + x) * 4;
      out[i] = c[0];
      out[i + 1] = c[1];
      out[i + 2] = c[2];
      out[i + 3] = 255;
    }
  }
  return out;
}

/** `src` (sw × sh, RGBA) por cima de `dst` em (ox, oy); `flip` espelha. */
export function over(dst, dw, dh, src, sw, sh, ox, oy, flip = false) {
  for (let y = 0; y < sh; y += 1) {
    const Y = y + oy;
    if (Y < 0 || Y >= dh) continue;
    for (let x = 0; x < sw; x += 1) {
      const i = (y * sw + (flip ? sw - 1 - x : x)) * 4;
      if (!src[i + 3]) continue;
      const X = x + ox;
      if (X < 0 || X >= dw) continue;
      const o = (Y * dw + X) * 4;
      dst[o] = src[i];
      dst[o + 1] = src[i + 1];
      dst[o + 2] = src[i + 2];
      dst[o + 3] = 255;
    }
  }
}

/**
 * A figura em cima da parede (a parede na metade da resolução, dobrada), com a sombra dela na parede
 * (6, 4) como no retrato do jogo. Devolve o RGBA W × H.
 */
export function onWall(st, fig, fw, fh, W, H, ox, oy, cx, cy, flip = false) {
  const half = paintWall(W >> 1, H >> 1, st, cx, cy);
  const out = new Uint8ClampedArray(W * H * 4);
  const hw = W >> 1;
  for (let y = 0; y < H; y += 1)
    for (let x = 0; x < W; x += 1) {
      const s = ((y >> 1) * hw + (x >> 1)) * 4;
      const d = (y * W + x) * 4;
      out[d] = half[s];
      out[d + 1] = half[s + 1];
      out[d + 2] = half[s + 2];
      out[d + 3] = 255;
    }
  if (fig) {
    for (let y = 0; y < fh; y += 1)
      for (let x = 0; x < fw; x += 1) {
        if (fig[(y * fw + (flip ? fw - 1 - x : x)) * 4 + 3] < 200) continue;
        const X = x + ox + 6;
        const Y = y + oy + 4;
        if (X >= W || Y >= H || X < 0 || Y < 0) continue;
        const d = (Y * W + X) * 4;
        out[d] *= 0.65;
        out[d + 1] *= 0.65;
        out[d + 2] *= 0.65;
      }
    over(out, W, H, fig, fw, fh, ox, oy, flip);
  }
  return out;
}

/** O retrato do perfil: o recorte de 128 × 128 do busto (a partir de x = 24), na parede. */
export function portraitOf(st, front, FW = 176) {
  const N = 128;
  const fig = new Uint8ClampedArray(N * N * 4);
  if (front) for (let y = 0; y < N; y += 1) fig.set(front.subarray((y * FW + 24) * 4, (y * FW + 24 + N) * 4), y * N * 4);
  return onWall(st, front ? fig : null, N, N, N, N, 0, 0, 32, 24);
}

/** Cola a região `reg` de `img` em cima de uma cópia de `base` (os humores por cima do parado). */
export function patchRegion(base, img, W, [x0, y0, x1, y1]) {
  const out = Uint8ClampedArray.from(base);
  for (let y = y0; y < y1; y += 1) out.set(img.subarray((y * W + x0) * 4, (y * W + x1) * 4), (y * W + x0) * 4);
  return out;
}

/** Um recorte [x0, y0, x1, y1] de `img` (W × H) na parede escura (as amostras). */
export function cropOnWall(img, W, [x0, y0, x1, y1], st, H = 168) {
  const w = x1 - x0;
  const h = y1 - y0;
  const out = new Uint8ClampedArray(w * h * 4);
  const a = hexRgb(st.paredeCima);
  const b = hexRgb(st.paredeBaixo);
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      const s = ((y + y0) * W + x + x0) * 4;
      const d = (y * w + x) * 4;
      if (img && img[s + 3]) out.set(img.subarray(s, s + 4), d);
      else {
        const c = mix(a, b, (y + y0) / H);
        out[d] = c[0] * 0.8;
        out[d + 1] = c[1] * 0.8;
        out[d + 2] = c[2] * 0.8;
        out[d + 3] = 255;
      }
    }
  return out;
}

// ------------------------------------------------------------------ os ícones das abas (12 × 12)
// '.' vazio; as letras são as cores de `ICON_INK`
export const ICON_INK = { a: '#f3e6c4', b: '#c9a46a', c: '#6a4a2a', d: '#e04a3a', e: '#2a1a10' };
export const ICONS = {
  rosto: ['....aaaa....', '..aaaaaaaa..', '.aaaaaaaaaa.', '.aaeaaaaeaa.', '.aaeaaaaeaa.', 'aaaaabbaaaaa', '.aaaabbaaaa.', '.aaaaaaaaaa.', '..aaeeeeaa..', '...aaaaaa...', '....aaaa....', '............'],
  cabelo: ['...cccccc...', '..cccccccc..', '.cccccccccc.', '.ccaaaaaacc.', 'cccaeaaeaccc', 'ccaaaaaaaacc', 'ccaaaaaaaacc', 'cc.aaeeaa.cc', 'cc..aaaa..cc', 'c..........c', '............', '............'],
  barba: ['............', '............', '............', '..cc....cc..', '.cccc..cccc.', 'cccccccccccc', 'cccccccccccc', '.cc.cccc.cc.', 'c...cccc...c', '....cccc....', '.....cc.....', '............'],
  chapeu: ['............', '............', '....cccc....', '...cccccc...', '..cc.cc.cc..', '..cccccccc..', '..dddddddd..', 'cccccccccccc', '.cccccccccc.', '............', '............', '............'],
  roupa: ['...bb..bb...', '..bbbaabbb..', '.bbbbaabbbb.', 'bbbbbaabbbbb', 'bb.bbaabb.bb', 'bb.bbbbbb.bb', '...bbabbb...', '...bbbbbb...', '...bbabbb...', '...bbbbbb...', '...bbbbbb...', '............'],
  enfeites: ['............', '............', '............', 'bbbbb..bbbbb', 'b...bbbb...b', 'b...b..b...b', 'b...b..b...b', 'bbbbb..bbbbb', '............', '............', '............', '............'],
  corpo: ['....aaaa....', '....aaaa....', '....aaaa....', '..bbbbbbbb..', '.bbbbbbbbbb.', '.bbbbbbbbbb.', '.bb.bbbb.bb.', '.bb.bbbb.bb.', '....cccc....', '....cc.cc...', '....cc..cc..', '...ccc..ccc.'],
  fundo: ['bbbbbbbbbbbb', 'b..........b', 'b.......aa.b', 'b.......aa.b', 'b...c......b', 'b..ccc..c..b', 'b.cccccccc.b', 'bccccccccccb', 'bccccccccccb', 'b..........b', 'bbbbbbbbbbbb', '............'],
  elenco: ['............', '..aa....aa..', '.aaaa..aaaa.', '.aaaa..aaaa.', '..aa....aa..', '.cccc..dddd.', 'cccccccddddd', 'cccccccddddd', '............', '............', '............', '............'],
};
