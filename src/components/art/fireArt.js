/**
 * Versão 4.1: a fogueira viva, pintada pixel a pixel (como as velas do Dono da Noite: uma tira de
 * quadros que o CSS passa em degraus). O fogo tem o miolo branco e amarelo, o laranja, o vermelho
 * nas bordas e as pontas que se soltam em xadrez; balança, sobe em línguas e solta fagulhas. A
 * volta fecha certinho (tudo em senos com múltiplos inteiros do quadro), então não pula.
 */
export const FIRE_FRAMES = 48;
export const FIRE_MS = 60;

const TAU = Math.PI * 2;
const INK = [
  [0.74, [255, 248, 206], 1],
  [0.58, [255, 214, 66], 1],
  [0.42, [255, 150, 34], 1],
  [0.28, [232, 76, 26], 1],
  [0.17, [160, 30, 16], 0.92],
];
/** As toras: [x1, y1, x2, y2] (x em frações da largura a partir do meio; y a partir do pé do fogo). */
const LOGS = [
  [-0.4, 6, 0.1, -7],
  [0.4, 6, -0.1, -7],
  [-0.32, 8, 0.32, 7],
];
const hash = (a, b) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** A tira: { w: w * FIRE_FRAMES, h, data } (RGBA). `w × h` é um quadro, a base fica embaixo. */
export function paintFireStrip(w, h, seed = 1, flame = {}) {
  // a chama ocupa `fw × fh` (no pé, no meio); o resto do quadro é o céu das faíscas
  const fw = flame.w ?? w;
  const fh = flame.h ?? h;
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
  const base = h - 9;
  const sparks = Array.from({ length: 22 }, (_, i) => ({ x: hash(i, seed) * 0.6 - 0.3, off: Math.floor(hash(i, seed + 7) * n), sway: hash(i, seed + 3) * TAU, top: 0.45 + hash(i, seed + 5) * 0.5, drift: hash(i, seed + 11) * 2 - 1, big: i % 2 === 0 }));
  for (let f = 0; f < n; f += 1) {
    const t = (f / n) * TAU;
    const x0 = f * w;
    // o quanto o fogo cresce neste quadro (respira, com um puxão de vez em quando)
    const grow = 0.9 + 0.07 * Math.sin(t * 2 + seed) + 0.05 * Math.sin(t * 3 + 1.7);
    const H = (fh - 6) * grow;
    for (let y = 0; y < h; y += 1) {
      const v = (base - y) / H;
      if (v < -0.04 || v > 1.05) continue;
      const vv = Math.max(0, v);
      // a largura em cada altura: gota (larga embaixo, fina em cima), um pouco recolhida no pé
      const half = (fw / 2) * 0.92 * Math.pow(1 - Math.min(1, vv), 0.75) * (0.78 + 0.22 * Math.min(1, vv * 5));
      // o balanço: mais forte em cima
      const sway = (fw / 2) * vv * (0.13 * Math.sin(t + vv * 4.5) + 0.07 * Math.sin(t * 2 - vv * 8 + 1.1));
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
    // a fumaça: fiapos cinzentos subindo e se abrindo acima da chama, bem fracos
    for (let k = 0; k < 3; k += 1) {
      const ph = ((f / n + k / 3) % 1);
      const y = Math.round(base - H * 0.75 - ph * fh * 0.3);
      const x = Math.round(cx + Math.sin(ph * 5 + k * 2) * (3 + ph * 6));
      const a = 0.22 * Math.sin(ph * Math.PI);
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 1], [0, 1], [1, -1]]) if ((x + dx + y + dy + f) % 2 === 0) put(x0 + x + dx, y + dy, [70, 52, 46], a);
    }
    // o braseiro: as brasas no pé do fogo, acendendo e apagando cada uma no seu tempo
    for (let y = base - 1; y < base + 5; y += 1)
      for (let x = Math.round(cx - fw * 0.34); x <= Math.round(cx + fw * 0.34); x += 1) {
        const e = Math.abs(x - cx) / (fw * 0.34) + Math.abs(y - base - 2) / 4;
        if (e > 1) continue;
        const glow = 0.5 + 0.5 * Math.sin(t * 2 + hash(x, y) * TAU);
        const c = hash(x * 3, y * 7) > 0.55 ? (glow > 0.6 ? [255, 214, 90] : [235, 110, 30]) : glow > 0.7 ? [200, 60, 20] : [70, 26, 14];
        put(x0 + x, y, c, 1);
      }
    // as toras cruzadas na frente (casca escura, a borda de cima pegando a luz, rachaduras em brasa)
    for (const [ax, ay, bx, by] of LOGS) {
      const x1 = cx + ax * fw;
      const x2 = cx + bx * fw;
      const y1 = base + ay;
      const y2 = base + by;
      const len = Math.hypot(x2 - x1, y2 - y1);
      for (let i = 0; i <= len; i += 0.5) {
        const px = x1 + ((x2 - x1) * i) / len;
        const py = y1 + ((y2 - y1) * i) / len;
        for (let o = -2; o <= 3; o += 1) {
          const X = Math.round(px);
          const Y = Math.round(py + o);
          const crack = (o === 0 || o === 1) && Math.round(i + o * 2) % 6 === 2;
          const hot = 0.5 + 0.5 * Math.sin(t * 3 + i);
          const c = crack ? (hot > 0.5 ? [255, 170, 50] : [220, 80, 24]) : o === -2 ? [176, 96, 46] : o === -1 ? [120, 64, 32] : o === 3 ? [28, 12, 8] : o === 2 ? [50, 26, 16] : [84, 44, 24];
          put(x0 + X, Y, c, 1);
        }
        // a ponta cortada (anéis claros)
        if (i < 1 || i > len - 1) for (let o = -2; o <= 3; o += 1) put(x0 + Math.round(px), Math.round(py + o), o === 0 || o === 1 ? [222, 170, 104] : [160, 100, 54], 1);
      }
    }
    // as faíscas: bolinhas de miolo branco e borda laranja voando para cima, cada uma no seu
    // caminho (umas sobem reto, outras desviam com o vento), encolhendo e apagando
    for (const sp of sparks) {
      const k = ((f + sp.off) % n) / n;
      if (k > sp.top) continue;
      const u = k / sp.top;
      const y = Math.round(base - fh * 0.25 - u * (base - fh * 0.25 - 2));
      const x = Math.round(cx + sp.x * fw + sp.drift * u * u * w * 0.35 + Math.sin(u * 7 + sp.sway) * 2.5);
      const fade = 1 - u * u * u;
      const big = sp.big && u < 0.7;
      const core = u < 0.4 ? [255, 255, 236] : u < 0.75 ? [255, 226, 140] : [255, 170, 70];
      if (big) {
        // a bolinha de 2×2 com o halo laranja em volta
        for (const [dx, dy] of [[-1, 0], [2, 0], [-1, 1], [2, 1], [0, -1], [1, -1], [0, 2], [1, 2]]) put(x0 + x + dx, y + dy, [255, 140, 40], 0.7 * fade);
        for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) put(x0 + x + dx, y + dy, core, fade);
      } else {
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) put(x0 + x + dx, y + dy, [255, 130, 36], 0.6 * fade);
        put(x0 + x, y, core, fade);
      }
      // o rastro curto embaixo
      if (u < 0.6) put(x0 + x, y + (big ? 2 : 1) + 1, [255, 110, 30], 0.35 * fade);
    }
  }
  return { w: W, h, data };
}
