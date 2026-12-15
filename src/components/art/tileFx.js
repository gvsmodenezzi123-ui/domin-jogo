/**
 * Versão 2.15.2: os brilhos das pedras aprimoradas em pixel art, na MESMA grade da pedra
 * (tilePixels.js). Cada efeito é uma tira de quadros pintados pixel a pixel, mostrada quadro a
 * quadro (steps) por cima da pedra: nenhum pixel fica fora da grade, nada borra, nada vaza da
 * quina em degraus. Por dentro: o reflexo em faixa de escada, a estrelinha, o arco-íris em
 * faixas e os fiapos do fantasma. Por fora: o halo em degraus (1 a 3 anéis de pixel seguindo a
 * quina), que bate (rubi), respira (ouro, âmbar, fantasma, obsidiana) ou fica parado (cristal).
 */
import { tileShape } from './tilePixels.js';

/** O que cada material faz. layer: o efeito de dentro; halo: o de fora. */
export const TILE_FX = Object.freeze({
  ouro: { layer: 'glint', glint: [255, 250, 214], sparkle: [255, 255, 236], halo: [255, 196, 84], pulse: 'breath' },
  rubi: { layer: 'glint', glint: [255, 214, 222], sparkle: [255, 240, 244], halo: [255, 36, 66], pulse: 'beat' },
  cristal: { layer: 'holo', alpha: 0.32, sparkle: [240, 255, 255], halo: [110, 236, 255], pulse: 'steady' },
  chumbo: { layer: null, halo: null },
  fantasma: { layer: 'wisp', halo: [186, 136, 255], pulse: 'breath' },
  ambar: { layer: 'glint', glint: [255, 238, 196], halo: [255, 146, 36], pulse: 'breath' },
  obsidiana: { layer: 'holo', alpha: 0.2, sparkle: [255, 214, 170], halo: [176, 132, 255], pulse: 'slow' },
  // versão 4.0: as pedras dos desafios (só o efeito de dentro, sem halo: não são aprimoradas)
  brasa: { layer: 'ember', halo: null },
  lua: { layer: 'glint', glint: [214, 228, 255], sparkle: [255, 255, 255], halo: null },
  rio: { layer: 'wave', halo: null },
  // versão 4.1: a do criador, o negativo vivo: `invert` é a camada em diferença (a luz que revela
  // o positivo), `layer` o brilho por cima e o halo é o prisma que gira em volta
  criador: { layer: 'prisma', invert: 'revela', halo: 'prisma', pulse: 'breath', live: true, liveMs: 48 * 60 },
  // versão 4.1: as cinco LENDÁRIAS (os baús da loja), no nível da do criador: vivas também na mão,
  // com o efeito de dentro e o halo próprio de cada uma (art/tileFx.js, LEGEND_*)
  fenix: { layer: 'chama', halo: 'fenix', live: true, liveMs: 48 * 60 },
  galaxia: { layer: 'cosmos', halo: 'galaxia', live: true, liveMs: 48 * 60 },
  raio: { layer: 'tempestade', halo: 'raio', live: true, liveMs: 48 * 60 },
  carnaval: { layer: 'folia', halo: 'carnaval', live: true, liveMs: 48 * 60 },
  abismo: { layer: 'vortice', halo: 'abismo', live: true, liveMs: 48 * 60 },
  // versão 4.1: a Pedra da Rainha (exclusiva, por código de resgate): laca rosa com veios de ouro,
  // as pétalas caindo e a coroa de ouro em volta
  rainha: { layer: 'realeza', halo: 'rainha', live: true, liveMs: 48 * 60 },
  // versão 1.2: a Pedra da Aurora (exclusiva: a do primeiro a zerar a campanha). A noite funda,
  // as cortinas da aurora dançando, as estrelas e a primeira luz do dia passando em ouro
  aurora: { layer: 'boreal', halo: 'aurora', live: true, liveMs: 48 * 60 },
});

/** Versão 4.1: as pedras lendárias (os ids das skins). */
export const LEGEND_SKIN_IDS = Object.freeze(['fenix', 'galaxia', 'raio', 'carnaval', 'abismo']);

/** O reflexo da pedra selecionada (as comuns também): a faixa branca de escada. */
const PLAIN_GLINT = [255, 255, 255];

/** ms por quadro de cada efeito. */
const FRAME_MS = { glint: 45, holo: 150, wisp: 140, beat: 120, breath: 140, slow: 170, ember: 110, wave: 130, nega: 60, revela: 60, prisma: 60, chama: 60, cosmos: 60, tempestade: 60, folia: 60, vortice: 60, realeza: 60, boreal: 60 };

/** Versão 4.1: as duas camadas e o halo da do criador andam juntos (a mesma volta). */
const NEGA_PERIOD = 48;

/** Versão 4.1: a faixa que revela o positivo da do criador (largura e onde anda em cada quadro). */
function negaBand(shape, w, h) {
  const width = Math.max(3, Math.round(shape.hw * 0.42));
  const span = w + Math.ceil(h / 2) + width + 8;
  const sweep = 24;
  return { width, at: (f) => (f >= 2 && f < 2 + sweep ? Math.round(((f - 2) / (sweep - 1)) * span) - width - 4 : null) };
}

/** Versão 4.1: as cores do prisma do halo da do criador (filme: ciano, anil, violeta, magenta, e o branco). */
const PRISM = [
  [120, 240, 255],
  [110, 160, 255],
  [176, 120, 255],
  [255, 110, 220],
  [255, 236, 250],
  [120, 240, 255],
];

const RAINBOW = [
  [255, 110, 200],
  [255, 214, 110],
  [150, 255, 170],
  [110, 220, 255],
  [176, 140, 255],
  [255, 140, 220],
];

const blank = (w, h) => new Uint8ClampedArray(w * h * 4);
function plot(data, W, x, y, rgb, a) {
  const i = (y * W + x) * 4;
  const prev = data[i + 3] / 255;
  const out = a + prev * (1 - a);
  if (out <= 0) return;
  for (let k = 0; k < 3; k += 1) data[i + k] = Math.round((rgb[k] * a + data[i + k] * prev * (1 - a)) / out);
  data[i + 3] = Math.round(out * 255);
}

/** A estrelinha de pixel: 1 ponto, a cruz de 3, a cruz de 5 com o miolo. */
function sparkle(data, W, shape, fx0, x, y, size, rgb) {
  const dots = size === 1 ? [[0, 0, 1]] : size === 2 ? [[0, 0, 1], [1, 0, 0.6], [-1, 0, 0.6], [0, 1, 0.6], [0, -1, 0.6]] : [[0, 0, 1], [1, 0, 0.9], [-1, 0, 0.9], [0, 1, 0.9], [0, -1, 0.9], [2, 0, 0.5], [-2, 0, 0.5], [0, 2, 0.5], [0, -2, 0.5]];
  for (const [dx, dy, a] of dots) if (shape.onFace(x + dx, y + dy)) plot(data, W, fx0 + x + dx, y + dy, rgb, a);
}

/**
 * A tira de quadros do efeito de dentro (`kind`: glint | holo | wisp), do tamanho da pedra
 * (w×h pixels). Devolve { w: w × quadros, h, data, frames, ms }.
 */
export function paintFxStrip({ kind, w, h, horizontal = false, depth = 1, mat = null }) {
  const shape = tileShape(w, h, horizontal, depth);
  const fx = mat ? TILE_FX[mat] : null;
  let frames;
  let draw;
  if (kind === 'glint') {
    // a faixa de 3 pixels em escada (x + y/2) cruza a pedra 3 pixels por quadro e descansa
    // o mesmo tempo; no descanso, a estrelinha pisca na quina de cima
    const span = w + Math.ceil(h / 2) + 8;
    const travel = Math.ceil(span / 3);
    frames = travel * 2;
    const rgb = fx?.glint ?? PLAIN_GLINT;
    const star = fx?.sparkle ?? null;
    const sx = Math.max(2, Math.round(w * 0.24));
    const sy = Math.max(2, Math.round(h * 0.1));
    const twinkle = [1, 2, 3, 3, 2, 1];
    draw = (data, W, f, x0) => {
      if (f < travel) {
        const p = f * 3 - 4;
        for (let y = 0; y < h; y += 1) {
          for (let x = 0; x < w; x += 1) {
            if (!shape.onFace(x, y)) continue;
            // a faixa: 2 pixels de miolo forte e 1 de cada lado mais fraco
            const t = x + Math.floor(y / 2) - p;
            if (t === 1 || t === 2) plot(data, W, x0 + x, y, rgb, 0.62);
            else if (t === 0 || t === 3) plot(data, W, x0 + x, y, rgb, 0.26);
          }
        }
      } else if (star) {
        const k = f - travel - 4;
        if (k >= 0 && k < twinkle.length) sparkle(data, W, shape, x0, sx, sy, twinkle[k], star);
      }
    };
  } else if (kind === 'holo') {
    // o arco-íris em faixas de 2 pixels na diagonal, andando 1 pixel por quadro (volta certinho)
    const period = RAINBOW.length * 2;
    frames = period;
    const alpha = fx?.alpha ?? 0.3;
    const star = fx?.sparkle ?? null;
    const sx = Math.max(2, Math.round(w * 0.72));
    const sy = Math.max(2, Math.round(h * 0.78));
    const twinkle = [0, 0, 0, 0, 0, 0, 1, 2, 3, 2, 1, 0];
    draw = (data, W, f, x0) => {
      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          if (!shape.onFace(x, y)) continue;
          const band = Math.floor((((x + Math.floor(y / 2) + f) % period) + period) % period / 2);
          plot(data, W, x0 + x, y, RAINBOW[band], alpha);
        }
      }
      if (star && twinkle[f]) sparkle(data, W, shape, x0, sx, sy, twinkle[f], star);
    };
  } else if (kind === 'ember') {
    // versão 4.0, brasa: as fagulhas subindo (laranja e amarelo) e a pedra respirando em vermelho
    const period = 18;
    frames = period;
    const glow = [255, 90, 30];
    const lanes = [0.22, 0.5, 0.78];
    draw = (data, W, f, x0) => {
      const breath = 0.06 + 0.08 * (0.5 + 0.5 * Math.sin((f / period) * Math.PI * 2));
      for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) if (shape.onFace(x, y)) plot(data, W, x0 + x, y, glow, breath);
      lanes.forEach((lx, i) => {
        const yy = h - 1 - ((f * 2 + i * 7) % (h + 6));
        const xx = Math.round(w * lx + Math.sin((f + i) * 0.9));
        for (const [dy, a, c] of [
          [0, 0.85, [255, 224, 120]],
          [1, 0.5, [255, 120, 40]],
          [2, 0.25, [255, 80, 20]],
        ])
          if (shape.onFace(xx, yy + dy)) plot(data, W, x0 + xx, yy + dy, c, a);
      });
    };
  } else if (kind === 'revela') {
    // versão 4.1, criador (por baixo, em DIFERENÇA): o branco aqui vira a pedra do avesso. A pedra
    // é o negativo da de marfim, então a faixa que cruza REVELA o positivo (a franja colorida das
    // beiradas vem na camada de cima, em 'prisma')
    frames = NEGA_PERIOD;
    const band = negaBand(shape, w, h);
    draw = (data, W, f, x0) => {
      const p = band.at(f);
      if (p === null) return;
      for (let y = 0; y < h; y += 1)
        for (let x = 0; x < w; x += 1) {
          if (!shape.inside(x, y)) continue;
          const t = x + Math.floor(y / 2) - p;
          if (t >= 0 && t < band.width) plot(data, W, x0 + x, y, [255, 255, 255], 1);
          // as beiradas em xadrez: meio revelado, meio negativo
          else if ((t === -1 || t === band.width) && (x + y) % 2 === 0) plot(data, W, x0 + x, y, [255, 255, 255], 1);
        }
    };
  } else if (kind === 'prisma') {
    // versão 4.1, criador (por cima, normal): o cometa de luz correndo pelo contorno (branco, ciano
    // e violeta no rastro), as estrelinhas que acendem no rastro da faixa e o clarão no pino
    frames = NEGA_PERIOD;
    const cx = (w - 1) / 2;
    const cy = (h - 1) / 2;
    const rim = [];
    // o cometa corre por dentro do contorno (na primeira volta de pixels da face)
    const inner = (x, y) => shape.onFace(x, y) && (!shape.onFace(x - 1, y) || !shape.onFace(x + 1, y) || !shape.onFace(x, y - 1) || !shape.onFace(x, y + 1));
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) if (inner(x, y)) rim.push([x, y, Math.atan2(y - cy, x - cx)]);
    const band = negaBand(shape, w, h);
    rim.sort((p, q) => p[2] - q[2]);
    const tail = [
      [255, 255, 255, 1],
      [236, 255, 255, 1],
      [150, 245, 255, 0.95],
      [100, 225, 255, 0.9],
      [110, 190, 255, 0.85],
      [140, 150, 255, 0.78],
      [175, 125, 255, 0.7],
      [205, 110, 245, 0.6],
      [235, 100, 225, 0.5],
      [245, 100, 210, 0.38],
      [245, 100, 210, 0.26],
      [245, 100, 210, 0.14],
    ];
    // as estrelinhas: onde ficam (fração da pedra) e quando acendem (logo depois da faixa passar)
    const stars = [
      [0.26, 0.2, 9],
      [0.74, 0.36, 14],
      [0.3, 0.64, 19],
      [0.7, 0.84, 24],
    ];
    const twinkle = [1, 2, 3, 3, 2, 1];
    draw = (data, W, f, x0) => {
      // a franja de filme nas beiradas da faixa: ciano na frente, magenta atrás
      const p = band.at(f);
      if (p !== null)
        for (let y = 0; y < h; y += 1)
          for (let x = 0; x < w; x += 1) {
            if (!shape.inside(x, y)) continue;
            const t = x + Math.floor(y / 2) - p;
            if (t === band.width + 1) plot(data, W, x0 + x, y, [90, 236, 255], 0.9);
            else if (t === band.width + 2) plot(data, W, x0 + x, y, [90, 236, 255], 0.4);
            else if (t === -2) plot(data, W, x0 + x, y, [255, 90, 220], 0.9);
            else if (t === -3) plot(data, W, x0 + x, y, [255, 90, 220], 0.4);
          }
      const n = rim.length;
      const head = Math.floor((f / NEGA_PERIOD) * n);
      tail.forEach(([r, g, b, a], k) => {
        const i = (((head - k) % n) + n) % n;
        plot(data, W, x0 + rim[i][0], rim[i][1], [r, g, b], a);
      });
      // a cabeça do cometa é uma estrelinha
      sparkle(data, W, shape, x0, rim[head % n][0], rim[head % n][1], f % 2 ? 2 : 1, [255, 255, 255]);
      for (const [fx0, fy0, at] of stars) {
        const k = f - at;
        if (k < 0 || k >= twinkle.length) continue;
        const sx = horizontal ? Math.round(fy0 * (w - 1)) : Math.round(fx0 * (w - 1));
        const sy = horizontal ? Math.round(fx0 * (h - 1)) : Math.round(fy0 * (h - 1));
        sparkle(data, W, shape, x0, sx, sy, twinkle[k], k % 2 ? [190, 245, 255] : [255, 255, 255]);
      }
    };
  } else if (LEGEND_LAYERS[kind]) {
    frames = NEGA_PERIOD;
    draw = LEGEND_LAYERS[kind](shape, w, h, horizontal);
  } else if (kind === 'wave') {
    // versão 4.0, rio: as faixas de água clara andando de lado, em escada (a correnteza)
    const period = 16;
    frames = period;
    draw = (data, W, f, x0) => {
      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          if (!shape.onFace(x, y)) continue;
          const t = (((x + f + Math.round(Math.sin(y * 0.55) * 2)) % period) + period) % period;
          if (t === 0 || t === 1) plot(data, W, x0 + x, y, [220, 255, 248], 0.32);
          else if (t === 2) plot(data, W, x0 + x, y, [220, 255, 248], 0.14);
        }
      }
    };
  } else {
    // wisp: os fiapos do fantasma subindo 1 pixel por quadro (um a cada 16 linhas, alternando)
    const period = 16;
    frames = period;
    const rgb = [240, 228, 255];
    // o fiapo: 4 linhas de cima para baixo, de 1, 3, 1 e 1 pixels (um fio que se desfaz)
    const widths = { 0: 1, 1: 2, 2: 1, 3: 1 };
    draw = (data, W, f, x0) => {
      for (let y = 0; y < h; y += 1) {
        const row = (y + f) % period;
        const lane = Math.floor((y + f) / period) % 2;
        const cx = lane ? Math.round(w * 0.32) : Math.round(w * 0.66);
        const half = widths[row];
        if (half == null) continue;
        const sway = row === 3 ? 1 : 0;
        for (let dx = -half + 1; dx < half; dx += 1) {
          const x = cx + dx + sway;
          if (shape.onFace(x, y)) plot(data, W, x0 + x, y, rgb, row === 1 ? 0.42 : 0.26);
        }
      }
    };
  }
  const W = w * frames;
  const data = blank(W, h);
  for (let f = 0; f < frames; f += 1) draw(data, W, f, f * w);
  return { w: W, h, data, frames, ms: frames * FRAME_MS[kind] };
}


// ------------------------------------------------------------------ versão 4.1: as lendárias
/** Um número de 0 a 1 que só depende dos inteiros (estrelas e fagulhas sempre no mesmo lugar). */
const hash3 = (a, b, c = 0) => {
  let x = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};
const TAU = Math.PI * 2;

/**
 * O efeito de dentro de cada lendária: (shape, w, h, horizontal) → draw(data, W, f, x0), 48
 * quadros por volta (a mesma volta do halo).
 */
const LEGEND_LAYERS = {
  // a Fênix: as labaredas subindo do pé da pedra, a brasa respirando e as fagulhas de ouro
  chama: (shape, w, h) => {
    const n = NEGA_PERIOD;
    const bot = shape.faceBot;
    const sparks = Array.from({ length: 7 }, (_, i) => ({ x: 0.12 + 0.76 * hash3(i, 3), off: Math.floor(hash3(i, 9) * 48), sway: hash3(i, 5) * TAU }));
    return (data, W, f, x0) => {
      const a = (f / n) * TAU;
      const breath = 0.07 + 0.07 * (0.5 + 0.5 * Math.sin(a * 2));
      for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) if (shape.onFace(x, y)) plot(data, W, x0 + x, y, [255, 110, 30], breath);
      // a altura da labareda em cada coluna, mexendo com duas ondas (volta certinho em 48)
      for (let x = 0; x < w; x += 1) {
        const hgt = h * (0.22 + 0.2 * (0.5 + 0.5 * Math.sin(x * 0.9 + a * 3)) + 0.12 * (0.5 + 0.5 * Math.sin(x * 0.37 - a * 2)));
        for (let k = 0; k < hgt; k += 1) {
          const y = bot - k;
          if (!shape.onFace(x, y)) continue;
          const t = k / hgt;
          // a ponta da chama se desfaz em xadrez
          if (t > 0.8 && (x + y + f) % 2) continue;
          if (t < 0.3) plot(data, W, x0 + x, y, [255, 236, 140], 0.62);
          else if (t < 0.62) plot(data, W, x0 + x, y, [255, 150, 40], 0.5);
          else plot(data, W, x0 + x, y, [230, 50, 20], 0.36);
        }
      }
      // as fagulhas de ouro subindo em zigue-zague
      for (const sp of sparks) {
        const k = (f + sp.off) % n;
        const y = Math.round(bot - (k / n) * (h + 4));
        const x = Math.round(sp.x * (w - 1) + Math.sin(k * 0.5 + sp.sway) * 1.5);
        if (!shape.onFace(x, y)) continue;
        plot(data, W, x0 + x, y, k % 6 < 2 ? [255, 255, 230] : [255, 210, 80], 0.95);
        if (shape.onFace(x, y + 1)) plot(data, W, x0 + x, y + 1, [255, 120, 30], 0.5);
      }
      // a estrela de ouro que acende no meio da volta
      const st = f - 22;
      if (st >= 0 && st < 6) sparkle(data, W, shape, x0, Math.round(w * 0.3), Math.round(h * 0.18), [1, 2, 3, 3, 2, 1][st], [255, 246, 200]);
    };
  },
  // a Via Láctea: o céu estrelado piscando, a nebulosa passando e a estrela cadente
  cosmos: (shape, w, h) => {
    const n = NEGA_PERIOD;
    const stars = [];
    for (let i = 0; i < Math.max(8, Math.round((w * h) / 26)); i += 1) {
      const x = Math.floor(hash3(i, w, 1) * w);
      const y = Math.floor(hash3(i, h, 2) * h);
      if (shape.onFace(x, y)) stars.push({ x, y, ph: hash3(i, 7) * TAU, big: hash3(i, 11) > 0.82 });
    }
    return (data, W, f, x0) => {
      const a = (f / n) * TAU;
      for (let y = 0; y < h; y += 1)
        for (let x = 0; x < w; x += 1) {
          if (!shape.onFace(x, y)) continue;
          const v = Math.sin(x * 0.34 + y * 0.21 + a) + Math.sin(x * 0.13 - y * 0.29 - a * 2) + 0.6 * Math.sin((x + y) * 0.07 + a);
          if (v > 1.25) plot(data, W, x0 + x, y, [255, 90, 210], v > 1.8 ? 0.34 : 0.2);
          else if (v < -1.35) plot(data, W, x0 + x, y, [80, 200, 255], v < -1.9 ? 0.3 : 0.18);
        }
      for (const s0 of stars) {
        const b = 0.5 + 0.5 * Math.sin(a * 2 + s0.ph);
        if (b < 0.25) continue;
        plot(data, W, x0 + s0.x, s0.y, [255, 255, 255], 0.35 + 0.65 * b);
        if (s0.big && b > 0.85) sparkle(data, W, shape, x0, s0.x, s0.y, 2, [220, 230, 255]);
      }
      // a estrela cadente, uma vez por volta
      const k = f - 8;
      if (k >= 0 && k < 14) {
        const hx0 = Math.round(-2 + (k / 13) * (w + 4));
        const hy0 = Math.round(h * 0.15 + (k / 13) * h * 0.55);
        for (let t = 0; t < 6; t += 1) {
          const x = hx0 - t;
          const y = hy0 - Math.round(t * 0.5);
          if (shape.onFace(x, y)) plot(data, W, x0 + x, y, t === 0 ? [255, 255, 255] : [170, 210, 255], 1 - t * 0.16);
        }
      }
    };
  },
  // a Tempestade: a chuva fina em diagonal e o relâmpago que estoura (duas vezes) a pedra inteira
  tempestade: (shape, w, h) => {
    // o raio: um caminho em zigue-zague de cima a baixo, com um galho
    const bolt = [];
    let bx = Math.round(w * 0.62);
    for (let y = shape.faceTop; y <= shape.faceBot; y += 1) {
      bolt.push([bx, y]);
      const r = hash3(y, w, 3);
      bx += r < 0.38 ? -1 : r > 0.72 ? 1 : 0;
      if (r < 0.15) bx -= 1;
      bx = Math.max(2, Math.min(w - 3, bx));
    }
    const mid = Math.floor(bolt.length * 0.4);
    let gx = bolt[mid][0];
    for (let k = 1; k < Math.round(h * 0.28); k += 1) {
      gx += k % 2 ? 1 : 0;
      bolt.push([gx + 1, bolt[mid][1] + k]);
    }
    const STRIKE = { 30: [1, 0.55], 31: [1, 0.22], 32: [0.65, 0.08], 35: [0.95, 0.4], 36: [0.5, 0.1] };
    return (data, W, f, x0) => {
      for (let y = 0; y < h; y += 1)
        for (let x = 0; x < w; x += 1) {
          if (!shape.onFace(x, y)) continue;
          const t = (((x + y * 2 - f * 5) % 13) + 13) % 13;
          if (t === 0) plot(data, W, x0 + x, y, [200, 236, 255], 0.42);
          else if (t === 1) plot(data, W, x0 + x, y, [200, 236, 255], 0.18);
        }
      const st = STRIKE[f];
      if (!st) return;
      const [boltA, flashA] = st;
      for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) if (shape.onFace(x, y)) plot(data, W, x0 + x, y, [220, 244, 255], flashA);
      for (const [x, y] of bolt) {
        if (!shape.onFace(x, y)) continue;
        plot(data, W, x0 + x, y, [255, 255, 255], boltA);
        for (const dx of [-1, 1]) if (shape.onFace(x + dx, y)) plot(data, W, x0 + x + dx, y, [90, 220, 255], boltA * 0.7);
      }
    };
  },
  // o Carnaval: as lantejoulas trocando de cor e brilhando, o confete caindo
  folia: (shape, w, h) => {
    const n = NEGA_PERIOD;
    const COLORS = [
      [255, 60, 170],
      [255, 210, 40],
      [60, 220, 255],
      [120, 255, 120],
      [190, 90, 255],
      [255, 130, 40],
    ];
    const conf = Array.from({ length: 9 }, (_, i) => ({ x: hash3(i, 21), off: Math.floor(hash3(i, 22) * n), c: COLORS[i % COLORS.length], ph: hash3(i, 23) * TAU }));
    return (data, W, f, x0) => {
      for (let y = 0; y < h; y += 1)
        for (let x = 0; x < w; x += 1) {
          if (!shape.onFace(x, y) || (x + (Math.floor(y / 3) % 2) * 2) % 4 || y % 3) continue;
          const k = Math.floor((x * 3 + y * 5) / 4 + f / 2);
          const c = COLORS[((k % COLORS.length) + COLORS.length) % COLORS.length];
          const flash = (x * 7 + y * 11 + f) % 16 === 0;
          plot(data, W, x0 + x, y, flash ? [255, 255, 255] : c, flash ? 0.95 : 0.42);
        }
      for (const p of conf) {
        const k = (f + p.off) % n;
        const y = Math.round(-2 + (k / n) * (h + 4));
        const x = Math.round(p.x * (w - 1) + Math.sin(k * 0.4 + p.ph) * 2);
        const flat = (k + Math.floor(p.ph * 3)) % 4 < 2;
        for (const [dx, dy] of flat ? [[0, 0], [1, 0]] : [[0, 0], [0, 1]]) if (shape.onFace(x + dx, y + dy)) plot(data, W, x0 + x + dx, y + dy, p.c, 1);
      }
    };
  },
  // a Rainha: os veios de ouro correndo pela laca rosa, as pétalas caindo de lado e a estrela de
  // ouro piscando no fim da volta
  realeza: (shape, w, h) => {
    const n = NEGA_PERIOD;
    const petals = Array.from({ length: 6 }, (_, i) => ({ x: 0.1 + 0.8 * hash3(i, 31), off: Math.floor(hash3(i, 32) * n), ph: hash3(i, 33) * TAU, pink: i % 3 !== 2 }));
    return (data, W, f, x0) => {
      const a = (f / n) * TAU;
      // os veios de ouro: linhas finas tortas que acendem quando a luz passa por elas
      for (let y = 0; y < h; y += 1)
        for (let x = 0; x < w; x += 1) {
          if (!shape.onFace(x, y)) continue;
          const v = Math.sin(x * 0.5 + Math.sin(y * 0.33) * 2.2) + Math.sin((x + y) * 0.21 + 1.3);
          if (Math.abs(v) < 0.09) {
            const lit = 0.5 + 0.5 * Math.sin(a - (x + y) * 0.18);
            plot(data, W, x0 + x, y, lit > 0.8 ? [255, 246, 200] : [255, 200, 90], 0.35 + 0.5 * lit);
          }
          // o brilho de laca subindo em diagonal
          const band = (((x - y * 0.6 - (f / n) * (w + h)) % (w + h)) + (w + h)) % (w + h);
          if (band < 2) plot(data, W, x0 + x, y, [255, 236, 244], 0.32);
        }
      // as pétalas: losangos de 2 px, rosa e creme, caindo e balançando
      for (const p of petals) {
        const k = (f + p.off) % n;
        const y = Math.round(-2 + (k / n) * (h + 4));
        const x = Math.round(p.x * (w - 1) + Math.sin(k * 0.35 + p.ph) * 2.5);
        const c = p.pink ? [255, 120, 170] : [255, 228, 236];
        const flip = (k + Math.floor(p.ph * 2)) % 6 < 3;
        for (const [dx, dy, al] of flip ? [[0, 0, 1], [1, 0, 1], [1, 1, 0.85], [2, 1, 0.6]] : [[0, 0, 1], [0, 1, 1], [1, 1, 0.85], [1, 2, 0.6]])
          if (shape.onFace(x + dx, y + dy)) plot(data, W, x0 + x + dx, y + dy, c, al);
      }
      const st = f - 30;
      if (st >= 0 && st < 6) sparkle(data, W, shape, x0, Math.round(w * 0.72), Math.round(h * 0.2), [1, 2, 3, 3, 2, 1][st], [255, 240, 190]);
    };
  },
  // a Aurora: duas cortinas de luz (verde, ciano, violeta) ondulando, os raios finos tremendo
  // nelas, as estrelas por trás e, uma vez por volta, a primeira luz do dia cruzando em ouro
  boreal: (shape, w, h, horizontal) => {
    const n = NEGA_PERIOD;
    const top = shape.faceTop;
    const H = shape.faceBot - top + 1;
    // em pé: uma cortina e um horizonte em cada metade; deitada: uma só, comprida
    const halves = horizontal ? [[top, shape.faceBot]] : [[top, top + Math.floor(H / 2) - 2], [top + Math.ceil(H / 2) + 1, shape.faceBot]];
    const curtains = halves.map(([y0, y1], i) => ({ edge: y0 + (y1 - y0) * 0.86, amp: Math.max(1, (y1 - y0) * 0.05), len: (y1 - y0) * 0.66, ph: i * 2.1 }));
    const stars = [];
    for (let i = 0; i < Math.max(8, Math.round((w * h) / 26)); i += 1) {
      const x = Math.floor(hash3(i, w, 41) * w);
      const y = Math.floor(hash3(i, h, 42) * h);
      if (shape.onFace(x, y)) stars.push({ x, y, ph: hash3(i, 43) * TAU, big: hash3(i, 44) > 0.8 });
    }
    const lit = new Uint8Array(w * h);
    return (data, W, f, x0) => {
      const a = (f / n) * TAU;
      lit.fill(0);
      // o horizonte de cada metade: a luz quente do dia nascendo, bem rente ao pé
      for (const [, y1] of halves)
        for (let d = 0; d < 6; d += 1)
          for (let x = 0; x < w; x += 1) if (shape.onFace(x, y1 - d)) plot(data, W, x0 + x, y1 - d, [255, 170, 90], 0.2 * (1 - d / 6) * (0.8 + 0.2 * Math.sin(a)));
      for (const c of curtains) {
        for (let x = 0; x < w; x += 1) {
          const edge = c.edge + c.amp * Math.sin(x * 0.3 + a + c.ph) + c.amp * 0.7 * Math.sin(x * 0.13 - a * 2 + c.ph * 1.7);
          // os raios: as listras finas em pé, tremendo
          const ray = 0.5 + 0.5 * Math.sin(x * 1.9 + a * 2 + Math.sin(x * 0.5 - a) * 2);
          const len = c.len * (0.45 + 0.55 * ray);
          for (let k = -2; k < len; k += 1) {
            const y = Math.round(edge - k);
            if (!shape.onFace(x, y)) continue;
            const t = Math.max(0, k) / len;
            let rgb;
            let al;
            if (k < 0) [rgb, al] = [[90, 255, 160], k === -1 ? 0.22 : 0.1];
            else if (k < 1) [rgb, al] = [[215, 255, 232], 0.72];
            else if (k < 2) [rgb, al] = [[120, 255, 175], 0.55];
            else {
              if (t > 0.7 && (x + y + f) % 2) continue;
              rgb = t < 0.38 ? [80, 255, 150] : t < 0.68 ? [70, 215, 255] : [205, 125, 255];
              al = (0.3 * (1 - t) + 0.07) * (ray > 0.45 ? 1 : 0.35);
            }
            plot(data, W, x0 + x, y, rgb, al);
            lit[y * w + x] = 1;
          }
        }
      }
      // as estrelas piscando no céu (onde a cortina não cobre)
      for (const s0 of stars) {
        if (lit[s0.y * w + s0.x]) continue;
        const b = 0.5 + 0.5 * Math.sin(a * 3 + s0.ph);
        if (b < 0.25) continue;
        plot(data, W, x0 + s0.x, s0.y, [240, 250, 255], 0.35 + 0.65 * b);
        if (s0.big && b > 0.88) sparkle(data, W, shape, x0, s0.x, s0.y, 2, [205, 240, 255]);
      }
      // a primeira luz: a faixa de ouro cruzando em diagonal e a estrela de ouro no fim
      const k = f - 24;
      if (k >= 0 && k < 14) {
        const span = w + h * 0.5 + 8;
        const p = (k / 13) * span - 4;
        for (let y = 0; y < h; y += 1)
          for (let x = 0; x < w; x += 1) {
            if (!shape.onFace(x, y)) continue;
            const d = x + (h - y) * 0.5 - p;
            if (d >= 0 && d < 1.5) plot(data, W, x0 + x, y, [255, 218, 120], 0.7);
            else if (d >= -2 && d < 3) plot(data, W, x0 + x, y, [255, 170, 60], 0.28);
          }
      }
      const st = f - 38;
      if (st >= 0 && st < 7) sparkle(data, W, shape, x0, Math.round(w * (horizontal ? 0.86 : 0.74)), Math.round(top + H * 0.1), [1, 2, 3, 3, 3, 2, 1][st], [255, 232, 150]);
    };
  },
  // o Abismo: as ondas verdes saindo do meio, a névoa de veneno e o olho que acende
  vortice: (shape, w, h) => {
    const n = NEGA_PERIOD;
    const cx = (w - 1) / 2;
    const cy = (shape.faceTop + shape.faceBot) / 2;
    const R = Math.hypot(w, h) * 0.55;
    return (data, W, f, x0) => {
      const a = (f / n) * TAU;
      for (let y = 0; y < h; y += 1)
        for (let x = 0; x < w; x += 1) {
          if (!shape.onFace(x, y)) continue;
          const d = Math.hypot(x - cx, (y - cy) * 0.8);
          for (let k = 0; k < 2; k += 1) {
            const r = ((f / n + k / 2) % 1) * R;
            if (Math.abs(d - r) < 0.75) plot(data, W, x0 + x, y, [70, 255, 150], 0.5 * (1 - r / R));
          }
          const v = Math.sin(x * 0.42 + a) + Math.sin(y * 0.36 - a * 2) + Math.sin((x - y) * 0.2 + a);
          if (v > 1.7) plot(data, W, x0 + x, y, [40, 210, 120], 0.2);
          // o redemoinho escurecendo o meio
          if (d < R * 0.2) plot(data, W, x0 + x, y, [0, 0, 0], 0.18);
        }
      const k = f - 38;
      if (k >= 0 && k < 8) sparkle(data, W, shape, x0, Math.round(cx), Math.round(cy), [1, 2, 3, 3, 3, 2, 1, 1][k], k % 2 ? [160, 255, 190] : [230, 255, 235]);
    };
  },
};

/** Os halos das lendárias: (r, turn, f, x, y, hw, hh) → [rgb, alfa] (r: o anel, 1 a 3; turn: 0..1 em volta). */
const LEGEND_HALOS = {
  // fogo: amarelo rente à pedra, vermelho por fora, tremendo; mais alto em cima (a chama sobe)
  fenix: (r, turn, f, x, y, hw, hh) => {
    const up = y < hh * 0.5 ? 1 : 0.65;
    const flick = 0.55 + 0.45 * Math.sin(turn * TAU * 9 + (f / NEGA_PERIOD) * TAU * 4 + hash3(x, y) * 2);
    const c = r === 1 ? [255, 220, 90] : r === 2 ? [255, 120, 30] : [210, 30, 20];
    return [c, [0.95, 0.7, 0.42][r - 1] * flick * up];
  },
  // a galáxia girando (anil, violeta, rosa) com as estrelinhas piscando no halo
  galaxia: (r, turn, f, x, y) => {
    const t = (turn + f / NEGA_PERIOD) % 1;
    const C = [[90, 120, 255], [170, 90, 255], [255, 90, 210], [90, 220, 255], [90, 120, 255]];
    const at = t * (C.length - 1);
    const i = Math.floor(at);
    const c = C[i].map((v, k) => Math.round(v + (C[i + 1][k] - v) * (at - i)));
    if (r > 1 && hash3(x, y, Math.floor(f / 3)) > 0.93) return [[255, 255, 255], 1];
    return [c, [0.8, 0.4, 0.14][r - 1]];
  },
  // a tempestade: o azul elétrico fraco, o arco que corre em volta e o clarão do relâmpago
  raio: (r, turn, f) => {
    const flash = { 30: 1, 31: 0.7, 32: 0.4, 35: 0.95, 36: 0.5 }[f] ?? 0;
    const head = ((f / NEGA_PERIOD) * 2) % 1;
    const dist = Math.min(Math.abs(turn - head), 1 - Math.abs(turn - head));
    const arc = dist < 0.06 ? 1 - dist / 0.06 : 0;
    const a = Math.max([0.42, 0.2, 0.06][r - 1], arc * [1, 0.6, 0.25][r - 1], flash * [1, 0.75, 0.45][r - 1]);
    return [flash > 0.6 || arc > 0.5 ? [230, 250, 255] : [70, 200, 255], a];
  },
  // o carnaval: o arco-íris de bala girando depressa, respirando
  carnaval: (r, turn, f) => {
    const t = (turn * 2 + (f / NEGA_PERIOD) * 2) % 1;
    const C = [[255, 60, 170], [255, 210, 40], [120, 255, 120], [60, 220, 255], [190, 90, 255], [255, 60, 170]];
    const at = t * (C.length - 1);
    const i = Math.floor(at);
    const c = C[i].map((v, k) => Math.round(v + (C[i + 1][k] - v) * (at - i)));
    const breath = 0.8 + 0.2 * Math.cos((f / NEGA_PERIOD) * TAU * 3);
    return [c, [0.9, 0.5, 0.18][r - 1] * breath];
  },
  // a rainha: o ouro rosé respirando, as joias que correm em volta e o anel de fora em rosa
  rainha: (r, turn, f, x, y) => {
    const breath = 0.7 + 0.3 * Math.cos((f / NEGA_PERIOD) * TAU * 2);
    const head = (f / NEGA_PERIOD) % 1;
    for (const off of [0, 1 / 3, 2 / 3]) {
      const t = (head + off) % 1;
      const d = Math.min(Math.abs(turn - t), 1 - Math.abs(turn - t));
      if (d < 0.025 && r <= 2) return [[255, 250, 225], 1];
    }
    if (r > 1 && hash3(x, y, Math.floor(f / 4)) > 0.95) return [[255, 236, 160], 0.95];
    const c = r === 1 ? [255, 214, 120] : r === 2 ? [255, 150, 180] : [230, 80, 140];
    return [c, [0.9, 0.55, 0.22][r - 1] * breath];
  },
  // a aurora: as cores da cortina girando em volta e tremendo em raios, as duas luzes de ouro
  // correndo em sentidos contrários e as estrelinhas no anel de fora
  aurora: (r, turn, f, x, y) => {
    const ph = f / NEGA_PERIOD;
    for (const head of [ph % 1, (1 - ph + 0.5) % 1]) {
      const d = Math.min(Math.abs(turn - head), 1 - Math.abs(turn - head));
      if (d < 0.022 && r <= 2) return [[255, 236, 160], 1];
      if (d < 0.07 && r === 1) return [[255, 200, 110], 0.85 - d * 6];
    }
    if (r > 1 && hash3(x, y, Math.floor(f / 3)) > 0.94) return [[235, 250, 255], 0.95];
    const t = (turn + ph) % 1;
    const C = [[80, 255, 150], [70, 215, 255], [150, 120, 255], [255, 120, 220], [80, 255, 150]];
    const at = t * (C.length - 1);
    const i = Math.floor(at);
    const c = C[i].map((v, k) => Math.round(v + (C[i + 1][k] - v) * (at - i)));
    const shimmer = 0.6 + 0.4 * Math.sin(turn * TAU * 11 - ph * TAU * 3);
    return [c, [1, 0.62, 0.28][r - 1] * shimmer];
  },
  // o abismo: o verde de veneno respirando em ondas que vão de dentro para fora
  abismo: (r, turn, f, x, y, hw, hh) => {
    const wave = 0.5 + 0.5 * Math.sin((f / NEGA_PERIOD) * TAU * 2 - r * 1.6);
    const drip = y > hh - 4 && hash3(x, 1) > 0.7 ? 0.35 : 0;
    return [r === 3 ? [20, 140, 70] : [80, 255, 150], Math.min(1, [0.75, 0.45, 0.2][r - 1] * (0.55 + 0.45 * wave) + drip)];
  },
};

/** Versão 4.1: o halo de uma lendária (48 quadros, a mesma volta do efeito de dentro). */
function paintLegendHalo(kind, { w, h, horizontal, depth }) {
  const shape = tileShape(w, h, horizontal, depth);
  const { ring, hw, hh } = ringMap(shape, w, h);
  const n = NEGA_PERIOD;
  const W = hw * n;
  const data = blank(W, hh);
  const cx = (hw - 1) / 2;
  const cy = (hh - 1) / 2;
  const fn = LEGEND_HALOS[kind];
  for (let f = 0; f < n; f += 1)
    for (let y = 0; y < hh; y += 1)
      for (let x = 0; x < hw; x += 1) {
        const r = ring[y * hw + x];
        if (!r) continue;
        const turn = (Math.atan2(y - cy, x - cx) / TAU + 1) % 1;
        const [c, a] = fn(r, turn, f, x, y, hw, hh);
        if (a > 0.02) plot(data, W, f * hw + x, y, c, Math.min(1, a));
      }
  return { w: W, h: hh, data, frames: n, ms: n * 60 };
}

/** Os anéis de fora por quadro: [anel 1, anel 2, anel 3] de opacidade. */
function pulseFrames(pulse) {
  if (pulse === 'beat') {
    // duas batidas e a pausa (como o coração)
    return [
      [0.95, 0.6, 0.28],
      [0.7, 0.36, 0.12],
      [0.92, 0.55, 0.24],
      [0.55, 0.26, 0.06],
      [0.45, 0.18, 0],
      [0.4, 0.14, 0],
      [0.38, 0.12, 0],
      [0.38, 0.12, 0],
      [0.38, 0.12, 0],
      [0.4, 0.14, 0],
      [0.42, 0.16, 0],
      [0.45, 0.18, 0],
      [0.5, 0.22, 0.04],
      [0.6, 0.3, 0.1],
    ];
  }
  if (pulse === 'steady') return [[0.62, 0.3, 0.12]];
  const n = pulse === 'slow' ? 20 : 16;
  return Array.from({ length: n }, (_, i) => {
    const t = 0.5 - 0.5 * Math.cos((i / n) * Math.PI * 2);
    // em degraus de 0,08 (a luz sobe e desce de pixel em pixel, sem degradê)
    const q = (v) => Math.round(v / 0.08) * 0.08;
    return [q(0.38 + 0.4 * t), q(0.14 + 0.26 * t), q(0.1 * t)];
  });
}

/** A margem do halo, em pixels da pedra. */
export const HALO_M = 3;

/**
 * A tira do halo: a pedra (w×h) com HALO_M pixels de folga em volta; cada pixel de fora ganha a
 * distância (1 a 3) até a quina em degraus e acende conforme o anel dele no quadro.
 */
/** A distância (1 a HALO_M) de cada pixel de fora até a quina em degraus, na folga em volta. */
function ringMap(shape, w, h) {
  const M = HALO_M;
  const hw = w + M * 2;
  const hh = h + M * 2;
  const ring = new Int8Array(hw * hh);
  for (let y = 0; y < hh; y += 1) {
    for (let x = 0; x < hw; x += 1) {
      const tx = x - M;
      const ty = y - M;
      if (shape.inside(tx, ty)) continue;
      let best = 0;
      for (let r = 1; r <= M && !best; r += 1) {
        for (let dy = -r; dy <= r && !best; dy += 1) {
          for (let dx = -r; dx <= r; dx += 1) {
            if (Math.abs(dx) + Math.abs(dy) > r) continue;
            if (shape.inside(tx + dx, ty + dy)) {
              best = r;
              break;
            }
          }
        }
      }
      ring[y * hw + x] = best;
    }
  }
  return { ring, hw, hh };
}

/** Pinta os quadros de anéis: frames = [[a1, a2, a3], ...] na cor `rgb`. */
function paintRings(shape, w, h, frames, rgb) {
  const { ring, hw, hh } = ringMap(shape, w, h);
  const W = hw * frames.length;
  const data = blank(W, hh);
  frames.forEach((alphas, f) => {
    for (let y = 0; y < hh; y += 1) {
      for (let x = 0; x < hw; x += 1) {
        const r = ring[y * hw + x];
        const a = r ? (alphas[r - 1] ?? 0) : 0;
        if (a > 0) plot(data, W, f * hw + x, y, rgb, a);
      }
    }
  });
  return { w: W, h: hh, data, frames: frames.length };
}

/**
 * A tira do halo: a pedra (w×h) com HALO_M pixels de folga em volta; cada pixel de fora ganha a
 * distância (1 a 3) até a quina em degraus e acende conforme o anel dele no quadro.
 */
export function paintHaloStrip({ mat, w, h, horizontal = false, depth = 1 }) {
  const fx = TILE_FX[mat];
  if (fx.halo === 'prisma') return paintPrismHalo({ w, h, horizontal, depth });
  if (LEGEND_HALOS[fx.halo]) return paintLegendHalo(fx.halo, { w, h, horizontal, depth });
  const img = paintRings(tileShape(w, h, horizontal, depth), w, h, pulseFrames(fx.pulse), fx.halo);
  return { ...img, ms: img.frames * FRAME_MS[fx.pulse === 'steady' ? 'breath' : fx.pulse] };
}

/**
 * Versão 4.1: o halo da do criador. Cada pixel de fora pega a cor do prisma pelo ângulo em volta
 * da pedra, e o prisma gira uma volta inteira por ciclo; o brilho respira junto (2 respiros).
 */
function paintPrismHalo({ w, h, horizontal, depth }) {
  const shape = tileShape(w, h, horizontal, depth);
  const { ring, hw, hh } = ringMap(shape, w, h);
  const n = NEGA_PERIOD;
  const W = hw * n;
  const data = blank(W, hh);
  const cx = (hw - 1) / 2;
  const cy = (hh - 1) / 2;
  for (let f = 0; f < n; f += 1) {
    const breath = 0.78 + 0.22 * Math.cos((f / n) * Math.PI * 4);
    for (let y = 0; y < hh; y += 1)
      for (let x = 0; x < hw; x += 1) {
        const r = ring[y * hw + x];
        if (!r) continue;
        const turn = (Math.atan2(y - cy, x - cx) / (Math.PI * 2) + 1 + f / n) % 1;
        const at = turn * (PRISM.length - 1);
        const i = Math.floor(at);
        const t = at - i;
        const c = PRISM[i].map((v, k) => Math.round(v + (PRISM[i + 1][k] - v) * t));
        const a = [0.85, 0.42, 0.14][r - 1] * breath;
        plot(data, W, f * hw + x, y, c, a);
      }
  }
  return { w: W, h: hh, data, frames: n, ms: n * FRAME_MS.nega };
}

/**
 * As molduras de seleção em pixel, seguindo a quina: a escolhida (latão cheio), a bucha
 * escolhida (piscando), a que dá para jogar (latão fraco) e a ponta aberta da mesa (pulsando).
 */
const RINGS = {
  selected: { rgb: [240, 204, 120], frames: [[1, 0.45, 0.12]], ms: 0 },
  power: { rgb: [255, 226, 122], frames: [[1, 0.6, 0.2], [1, 0.85, 0.4], [1, 0.6, 0.2], [0.85, 0.35, 0.08]], ms: 480 },
  playable: { rgb: [240, 204, 120], frames: [[0.55, 0.16, 0]], ms: 0 },
  open: { rgb: [240, 204, 120], frames: [[0.4, 0.1, 0], [0.6, 0.2, 0], [0.8, 0.32, 0.06], [1, 0.45, 0.12], [1, 0.45, 0.12], [0.8, 0.32, 0.06], [0.6, 0.2, 0], [0.4, 0.1, 0]], ms: 1600 },
};
export function paintRingStrip({ ring, w, h, horizontal = false, depth = 1 }) {
  const R = RINGS[ring];
  const img = paintRings(tileShape(w, h, horizontal, depth), w, h, R.frames, R.rgb);
  return { ...img, ms: R.ms };
}

const strips = new Map();

function toUrl(img) {
  const canvas = document.createElement('canvas');
  canvas.width = img.w;
  canvas.height = img.h;
  const ctx = canvas.getContext('2d');
  const id = ctx.createImageData(img.w, img.h);
  id.data.set(img.data);
  ctx.putImageData(id, 0, 0);
  return `url(${canvas.toDataURL()})`;
}

/**
 * A tira pronta para o CSS: { url, frames, ms } (guardada por chave). `halo` pinta a de fora.
 * Fora do navegador devolve null.
 */
export function fxStrip({ kind, halo = false, ring = null, mat = null, w, h, horizontal = false, depth = 1 }) {
  const key = `${ring ? `ring-${ring}` : halo ? 'halo' : kind}|${mat}|${w}x${h}|${horizontal ? 'h' : 'v'}|${depth}`;
  if (strips.has(key)) return strips.get(key);
  let out = null;
  if (typeof document !== 'undefined') {
    try {
      const img = ring ? paintRingStrip({ ring, w, h, horizontal, depth }) : halo ? paintHaloStrip({ mat, w, h, horizontal, depth }) : paintFxStrip({ kind, mat, w, h, horizontal, depth });
      out = { url: toUrl(img), frames: img.frames, ms: img.ms };
    } catch {
      out = null;
    }
  }
  strips.set(key, out);
  return out;
}
