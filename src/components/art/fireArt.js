/**
 * Versão 4.1: a fogueira viva, pintada pixel a pixel (como as velas do Dono da Noite: uma tira de
 * quadros que o CSS passa em degraus). O fogo tem o miolo branco e amarelo, o laranja, o vermelho
 * nas bordas e as pontas que se soltam em xadrez; balança, sobe em línguas e solta fagulhas. A
 * volta fecha certinho (tudo em senos com múltiplos inteiros do quadro), então não pula.
 */
export const FIRE_FRAMES = 32;
export const FIRE_MS = 70;

const TAU = Math.PI * 2;
const INK = [
  [0.74, [255, 248, 206], 1],
  [0.58, [255, 214, 66], 1],
  [0.42, [255, 150, 34], 1],
  [0.28, [232, 76, 26], 1],
  [0.17, [160, 30, 16], 0.92],
];
const hash = (a, b) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** A tira: { w: w * FIRE_FRAMES, h, data } (RGBA). `w × h` é um quadro, a base fica embaixo. */
export function paintFireStrip(w, h, seed = 1) {
  const n = FIRE_FRAMES;
  const W = w * n;
  const data = new Uint8ClampedArray(W * h * 4);
  const put = (x, y, [r, g, b], a) => {
    if (x < 0 || y < 0 || x >= W || y >= h) return;
    const i = (y * W + x) * 4;
    const ia = data[i + 3] / 255;
    const oa = a + ia * (1 - a);
    if (oa <= 0) return;
    data[i] = (r * a + data[i] * ia * (1 - a)) / oa;
    data[i + 1] = (g * a + data[i + 1] * ia * (1 - a)) / oa;
    data[i + 2] = (b * a + data[i + 2] * ia * (1 - a)) / oa;
    data[i + 3] = oa * 255;
  };
  const cx = (w - 1) / 2;
  const base = h - 3;
  const sparks = Array.from({ length: 9 }, (_, i) => ({ x: hash(i, seed) * 0.8 - 0.4, off: Math.floor(hash(i, seed + 7) * n), sway: hash(i, seed + 3) * TAU, top: 0.55 + hash(i, seed + 5) * 0.45 }));
  for (let f = 0; f < n; f += 1) {
    const t = (f / n) * TAU;
    const x0 = f * w;
    // o quanto o fogo cresce neste quadro (respira, com um puxão de vez em quando)
    const grow = 0.9 + 0.07 * Math.sin(t * 2 + seed) + 0.05 * Math.sin(t * 3 + 1.7);
    const H = (h - 6) * grow;
    for (let y = 0; y < h; y += 1) {
      const v = (base - y) / H;
      if (v < -0.04 || v > 1.05) continue;
      const vv = Math.max(0, v);
      // a largura em cada altura: gota (larga embaixo, fina em cima), um pouco recolhida no pé
      const half = (w / 2) * 0.92 * Math.pow(1 - Math.min(1, vv), 0.75) * (0.78 + 0.22 * Math.min(1, vv * 5));
      // o balanço: mais forte em cima
      const sway = (w / 2) * vv * (0.13 * Math.sin(t + vv * 4.5) + 0.07 * Math.sin(t * 2 - vv * 8 + 1.1));
      for (let x = 0; x < w; x += 1) {
        const d = Math.abs(x - cx - sway) / Math.max(0.6, half);
        let heat = (1 - d) * (1 - vv * 0.62);
        // o miolo turbulento subindo (as línguas)
        const nse = 0.5 * Math.sin(x * 0.55 + y * 0.42 + t * 3) + 0.35 * Math.sin(x * 0.93 - y * 0.31 + t * 2 + seed) + 0.25 * Math.sin((x + y) * 0.27 + t * 4);
        heat += 0.2 * nse * (0.35 + vv);
        // as pontas se rasgam em línguas separadas
        if (vv > 0.45) heat -= (vv - 0.45) * 0.9 * (0.55 + 0.45 * Math.sin(x * 0.75 + t * 2 + seed * 2));
        // a base some no meio das toras (fica escura e quente)
        if (v < 0.05) heat *= 0.6 + v * 8;
        for (const [lim, rgb, a] of INK) {
          if (heat <= lim) continue;
          // o vermelho da ponta em xadrez (pixel solto)
          if (lim < 0.2 && (x + y + f) % 2) break;
          put(x0 + x, y, rgb, a);
          break;
        }
      }
    }
    // as fagulhas subindo em zigue-zague, apagando no alto
    for (const s of sparks) {
      const k = ((f + s.off) % n) / n;
      if (k > s.top) continue;
      const y = Math.round(base - h * 0.15 - k * h * 0.95);
      const x = Math.round(cx + s.x * w + Math.sin(k * 9 + s.sway) * 3);
      const fade = 1 - k / s.top;
      put(x0 + x, y, k < 0.3 ? [255, 246, 190] : [255, 170, 60], 0.95 * fade + 0.05);
      if (k < 0.2) put(x0 + x, y + 1, [255, 120, 30], 0.6 * fade);
    }
  }
  return { w: W, h, data };
}
