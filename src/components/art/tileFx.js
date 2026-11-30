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
});

/** O reflexo da pedra selecionada (as comuns também): a faixa branca de escada. */
const PLAIN_GLINT = [255, 255, 255];

/** ms por quadro de cada efeito. */
const FRAME_MS = { glint: 45, holo: 150, wisp: 140, beat: 120, breath: 140, slow: 170, ember: 110, wave: 130, nega: 60, revela: 60, prisma: 60 };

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
