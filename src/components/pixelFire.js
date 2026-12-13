/**
 * Versão 1.1 (pacote de gameplay, frente SEQUÊNCIA): o motor do fogo em pixel art da sequência
 * (sem DOM): um "fire buffer" à moda do Doom num quadro pequeno (48x36), pintado numa paleta
 * de degraus por chama. Quem desenha é o PixelFireCanvas.jsx.
 */

export const FIRE_W = 48;
export const FIRE_H = 36;
const MAX = 36;

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

/** As paradas de cor de cada chama: [posição 0..1 da intensidade, cor]. */
const STOPS = {
  // as pontas fracas já saem na cor do topo (num fundo escuro de boteco, tom escuro some)
  orange: [
    [0, '#d93800'],
    [0.38, '#ffaa00'],
    [0.75, '#ffe27a'],
    [1, '#fff7cc'],
  ],
  blue: [
    [0, '#002b80'],
    [0.14, '#0077ff'],
    [0.5, '#4deeea'],
    [0.85, '#ffffff'],
    [1, '#ffffff'],
  ],
  gold: [
    [0, '#b05a00'],
    [0.2, '#ffb000'],
    [0.55, '#ffe27a'],
    [0.88, '#ffffff'],
    [1, '#ffffff'],
  ],
};

/** As cores do prisma (as bordas da chama do 7x+ trocam de cor devagar). */
const PRISM = ['#ff5fd2', '#9b6bff', '#4deeea', '#6dff8a', '#ffe14d', '#ff8a3d'].map(hex);

/** Cor RGBA empacotada para Uint32 (a ordem dos bytes do ImageData em máquina little-endian). */
const pack = (r, g, b, a) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;

function buildPalette(stops) {
  const out = new Uint32Array(MAX + 1);
  const cols = stops.map(([p, c]) => [p, hex(c)]);
  for (let i = 1; i <= MAX; i += 1) {
    const t = i / MAX;
    let k = 0;
    while (k < cols.length - 2 && t > cols[k + 1][0]) k += 1;
    const [p0, c0] = cols[k];
    const [p1, c1] = cols[k + 1];
    const u = Math.max(0, Math.min(1, (t - p0) / (p1 - p0 || 1)));
    // em pixel art a cor muda em degraus: 4 tons por faixa
    const q = Math.round(u * 4) / 4;
    const rgb = c0.map((v, j) => Math.round(v + (c1[j] - v) * q));
    // as pontas mais fracas da chama ficam translúcidas (sem borda dura no fundo)
    const a = i <= 2 ? 110 : i <= 4 ? 190 : 255;
    out[i] = pack(rgb[0], rgb[1], rgb[2], a);
  }
  return out;
}

const PALETTES = { orange: buildPalette(STOPS.orange), blue: buildPalette(STOPS.blue), gold: buildPalette(STOPS.gold) };

/** Como cada degrau queima: paleta, quanto a chama perde por linha (altura) e as faíscas. */
export function fireLook(tier) {
  if (tier >= 7) return { palette: 'gold', decay: 0.95, base: 1, sparks: 0.55, sparkColor: 'prism', electric: true, prism: true };
  if (tier >= 6) return { palette: 'blue', decay: 1, base: 1, sparks: 0.5, sparkColor: 'bluegold', electric: true };
  if (tier >= 5) return { palette: 'blue', decay: 1.05, base: 1, sparks: 0.35, sparkColor: 'blue', electric: true };
  if (tier >= 4) return { palette: 'blue', decay: 1.15, base: 1, sparks: 0.28, sparkColor: 'blue' };
  if (tier >= 3) return { palette: 'blue', decay: 1.3, base: 0.95, sparks: 0.2, sparkColor: 'blue' };
  return { palette: 'orange', decay: 1.5, base: 0.9, sparks: 0.18, sparkColor: 'orange' };
}

const SPARK_COLORS = {
  orange: [pack(255, 247, 204, 255), pack(255, 170, 0, 255)],
  blue: [pack(255, 255, 255, 255), pack(77, 238, 234, 255)],
  bluegold: [pack(255, 226, 122, 255), pack(77, 238, 234, 255), pack(255, 255, 255, 255)],
  prism: PRISM.map(([r, g, b]) => pack(r, g, b, 255)),
};

/**
 * O motor do fogo, sem DOM (dá para testar e para desenhar num quadro só). `step()` avança um
 * quadro; `paint(pixels)` escreve no Uint32Array do ImageData.
 */
export function createFire(w = FIRE_W, h = FIRE_H, rand = Math.random) {
  const fire = new Uint8Array(w * h);
  const sparks = [];
  let look = fireLook(2);
  let frame = 0;
  // o pé da chama em corcova: forte no meio, fraco nas beiradas (a fogueira em volta do número)
  const hump = Array.from({ length: w }, (_, x) => {
    const d = Math.abs(x - (w - 1) / 2) / ((w - 1) / 2);
    return Math.max(0, 1 - d ** 2.2);
  });

  function step() {
    frame += 1;
    const row = (h - 1) * w;
    for (let x = 0; x < w; x += 1) {
      const flick = 0.75 + rand() * 0.25;
      fire[row + x] = Math.round(MAX * look.base * hump[x] * flick);
    }
    // perda por linha sorteada entre 0 e 2x a média: a chama tremula e a altura média é MAX/decay
    const spread = look.decay * 2 + 1;
    for (let y = 1; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const src = y * w + x;
        const v = fire[src];
        if (!v) {
          fire[src - w] = 0;
          continue;
        }
        const r = (rand() * 3) | 0;
        const dst = Math.max(0, Math.min(w * h - 1, src - r + 1 - w));
        fire[dst] = Math.max(0, v - Math.floor(rand() * spread));
      }
    }
    // faíscas: pontinhos que sobem e somem
    if (rand() < look.sparks) {
      sparks.push({ x: w * (0.2 + rand() * 0.6), y: h - 6 - rand() * 6, vx: (rand() - 0.5) * 0.6, vy: -(0.6 + rand() * 0.8), life: 14 + ((rand() * 14) | 0), c: (rand() * 8) | 0 });
    }
    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      const s = sparks[i];
      s.x += s.vx + (look.electric ? (rand() - 0.5) * 1.6 : 0);
      s.y += s.vy;
      s.life -= 1;
      if (s.life <= 0 || s.y < 0) sparks.splice(i, 1);
    }
  }

  function paint(pixels) {
    const pal = PALETTES[look.palette];
    for (let i = 0; i < fire.length; i += 1) pixels[i] = pal[fire[i]];
    if (look.prism) {
      // 7x+: as bordas fracas da chama trocam de cor em faixas que andam (prisma)
      for (let i = 0; i < fire.length; i += 1) {
        const v = fire[i];
        if (v > 2 && v < 9) {
          const x = i % w;
          const y = (i / w) | 0;
          const [r, g, b] = PRISM[(((x + y) >> 2) + (frame >> 2)) % PRISM.length];
          pixels[i] = pack(r, g, b, 235);
        }
      }
    }
    const colors = SPARK_COLORS[look.sparkColor];
    for (const s of sparks) {
      const x = Math.round(s.x);
      const y = Math.round(s.y);
      if (x < 0 || x >= w || y < 0 || y >= h) continue;
      pixels[y * w + x] = colors[s.c % colors.length];
      // faísca elétrica: um risquinho de dois pixels
      if (look.electric && x + 1 < w && s.life % 3 === 0) pixels[y * w + x + 1] = colors[(s.c + 1) % colors.length];
    }
  }

  return {
    step,
    paint,
    setTier(tier) {
      look = fireLook(tier);
    },
    /** só para testes */
    get buffer() {
      return fire;
    },
  };
}
