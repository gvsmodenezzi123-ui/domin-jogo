// Versão 4.0: a queda do Dono da Noite, desenhada POR CIMA da própria sala dele (landnoite), na
// grade da arte da sala (1 px da arte = 1 px deste canvas), para casar pixel com pixel.
//
// As almas que ele tomou na mesa são os corações nas redomas da prateleira da esquerda (quatro
// acesos e a quinta vazia, esperando o seu). Vencido, o feitiço quebra:
//   0,0–0,9 s  a sala escurece; os corações batem cada vez mais rápido
//   0,9–2,4 s  as redomas tremem e racham
//   2,4–3,1 s  estouram uma a uma (a vazia também): cacos e, de cada coração, sai uma alma
//   3,1–5,6 s  as almas atravessam a sala e giram em volta dele, com rastro
//   5,0–8,9 s  atrás da mesa o chão pega fogo (labaredas por cima da borda da mesa)
//   5,6–6,3 s  as almas agarram ele (os ombros e as abas do chapéu)
//   6,3–8,6 s  e o arrastam para baixo, atrás da mesa, tremendo (o busto desce: DonoOutro.jsx)
//   8,5–9,8 s  o fogo apaga num último estouro de brasas
//   9,2–11,4 s as almas voltam livres por trás da mesa e saem pela janela, para a lua
//   11,0–12,7 s o relógio parado na meia-noite volta a andar
// `render(ms, scene)` é puro no tempo: o mesmo instante dá sempre o mesmo quadro.

export const OUTRO_MS = 13000;
export const T = {
  dim: [0, 900],
  crack: [900, 2400],
  shatter: 2400,
  shatterGap: 170,
  fire: [5000, 8900],
  latch: [5600, 6300],
  sink: [6300, 8600],
  free: [9200, 11400],
  moon: [10600, 12000],
  clock: 11000,
  clockGap: 340,
  light: [9200, 12200],
};

/** As redomas na arte da sala (x do vidro, de cada uma) e a altura do vidro e dos corações. */
export const DOMES = [
  [145, 165],
  [179, 199],
  [214, 234],
  [248, 268],
  [282, 302],
];
const GLASS_Y = [116, 147];
const HEART_Y = 136;
/** O tijolo da parede se repete a cada 34 px na vertical: é dali que vem a parede atrás da redoma. */
const BRICK = 34;
/** A janela (a lua) e o relógio parado. */
const MOON = [520, 52];
const CLOCK = [755, 82];
const RW = 1040;
const RH = 414;

// ---- cores (0xAABBGGRR) ---------------------------------------------------------------------
const C = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return (0xff000000 | ((n & 255) << 16) | (n & 0xff00) | ((n >> 16) & 255)) >>> 0;
};
const WHITE = C('#ffffff');
const GLASS = [C('#5a6478'), C('#8e9ab4'), C('#c8d4ec')];
const HEART = [C('#7a0a14'), C('#d0182a'), C('#ff3b4a'), C('#ff9aa0')];
const SOUL = { w: C('#7fd8e0'), W: C('#e8fcff'), k: C('#0a2030'), o: C('#0a2030'), r: C('#ff3b4a'), R: C('#ff9aa0'), t: C('#3a90a8') };
const FREE = { ...SOUL, r: C('#ffffff'), R: C('#ffffff') };
const FIRE = [C('#3c0006'), C('#8c0e14'), C('#e0301a'), C('#ff7a2a'), C('#ffc050'), C('#fff0b0')];
const MOONLIGHT = [C('#b8c4ff'), C('#e8ecff')];
const HAND = C('#1a1010');

const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21].map((v) => (v + 0.5) / 64);
const bayer = (x, y) => BAYER[((y & 7) << 3) | (x & 7)];
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const easeOut = (k) => 1 - (1 - k) ** 3;
const easeIn = (k) => k * k * k;
const easeInOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const span = (ms, [a, b]) => clamp((ms - a) / (b - a));
const hash = (i, s = 0) => {
  const x = Math.sin(i * 127.1 + s * 311.7 + 74.7) * 43758.5453;
  return x - Math.floor(x);
};

// ---- os desenhos ----------------------------------------------------------------------------
/** O coração solto (9x8), o mesmo da redoma. */
const HEART_ROWS = ['.rr...rr.', 'rRRr.rRrr', 'rRrrrrrrr', 'rrrrrrrrr', '.rrrrrrr.', '..rrrrr..', '...rrr...', '....r....'];
/** A alma (13x16): o rostinho, o coração aceso no peito e o rabo de fumaça. */
const SOUL_ROWS = [
  '....wwwww....',
  '..wwWWWWWww..',
  '.wWWWWWWWWWw.',
  '.wWWkWWWkWWw.',
  '.wWWkWWWkWWw.',
  'wWWWWWWWWWWWw',
  'wWWWWWoWWWWWw',
  'wWWWrRWrrWWWw',
  'wWWWrrrrrWWWw',
  'wWWWWrrrWWWWw',
  '.wWWWWrWWWWw.',
  '.wWWWWWWWWWw.',
  '.wWwWWWWWwWw.',
  '.ww.wWWWw.ww.',
  '.w...wWw...w.',
  '......w......',
];
/** Onde cada alma agarra o Dono (fração da caixa do busto): ombros e as duas abas do chapéu. */
const GRAB = [
  [0.12, 0.62],
  [0.06, 0.2],
  [0.94, 0.2],
  [0.88, 0.62],
];
/** As rachaduras de cada redoma (caminhos a partir de um ponto do vidro). */
function cracksFor(i) {
  const out = [];
  for (let k = 0; k < 3; k += 1) {
    let x = 4 + Math.floor(hash(i, k) * 12);
    let y = 6 + Math.floor(hash(i, k + 9) * 10);
    for (let s = 0; s < 9; s += 1) {
      x += Math.round(hash(i * 31 + k * 7 + s, 3) * 2 - 1);
      y += Math.round(hash(i * 17 + k * 5 + s, 9) * 2 - 1);
      out.push([Math.max(1, Math.min(19, x)), Math.max(2, Math.min(28, y)), s]);
    }
  }
  return out;
}

/** Quantos corações já saíram das redomas (para o FxLayer parar de acender a luz deles). */
export const heartsOutAt = (ms) => (ms < T.shatter ? 0 : Math.min(4, 1 + Math.floor((ms - T.shatter) / T.shatterGap)));

/**
 * O desenho em cima da sala. `room` é a arte da sala inteira (Uint32Array 1040x414) e `x0`/`vis`
 * o recorte dela que está na tela (a mesma conta do fundo, roomCrop).
 */
export function createOutroOverlay(canvas, room, x0, vis) {
  const W = vis;
  const H = RH;
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  const img = g.createImageData(W, H);
  const buf = new Uint32Array(img.data.buffer);

  // tudo em coordenadas da arte da sala; o canvas começa em x0
  const set = (x, y, c) => {
    x = Math.round(x) - x0;
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    buf[y * W + x] = c;
  };
  const dset = (x, y, c, a) => {
    if (a <= 0) return;
    const X = Math.round(x);
    const Y = Math.round(y);
    if (a >= 1 || bayer(X, Y) < a) set(X, Y, c);
  };
  // a sala está escurecida por baixo (DonoOutro.jsx): o que a gente copia dela escurece igual
  let shade = 1;
  const roomAt = (x, y) => {
    const c = room[Math.max(0, Math.min(RH - 1, y)) * RW + Math.max(0, Math.min(RW - 1, x))];
    if (shade >= 1) return c;
    return (0xff000000 | (Math.round(((c >> 16) & 255) * shade) << 16) | (Math.round(((c >> 8) & 255) * shade) << 8) | Math.round((c & 255) * shade)) >>> 0;
  };
  const isGlass = (c) => {
    const r = c & 255;
    const gg = (c >> 8) & 255;
    const b = (c >> 16) & 255;
    return (b > 120 && r > 90 && Math.abs(r - gg) < 30 && b > r) || (r > 150 && gg < 90);
  };

  /** A parede atrás da redoma (o tijolo de cima), para apagar o vidro e o coração. */
  const eraseDome = (i) => {
    const [a, b] = DOMES[i];
    for (let y = GLASS_Y[0]; y <= GLASS_Y[1]; y += 1) for (let x = a - 2; x <= b + 2; x += 1) set(x, y, roomAt(x, y - BRICK));
  };
  /** A redoma (o vidro e o coração da arte) redesenhada com `dx` de tremida. */
  const shakeDome = (i, dx) => {
    const [a, b] = DOMES[i];
    eraseDome(i);
    for (let y = GLASS_Y[0]; y <= GLASS_Y[1]; y += 1) for (let x = a - 1; x <= b + 1; x += 1) {
      const raw = room[y * RW + x];
      if (isGlass(raw)) set(x + dx, y, roomAt(x, y));
    }
  };

  /** Um desenho de linhas de texto, em `z` px por pixel (as almas vão em dobro), cortado em `clipY`. */
  function drawSprite(rows, x, y, pal, alpha = 1, clipY = Infinity, z = 1) {
    x = Math.round(x);
    y = Math.round(y);
    for (let r = 0; r < rows.length; r += 1) {
      const row = rows[r];
      for (let c = 0; c < row.length; c += 1) {
        const ch = row[c];
        if (ch === '.') continue;
        for (let yy = 0; yy < z; yy += 1) {
          const Y = y + r * z + yy;
          if (Y >= clipY) continue;
          for (let xx = 0; xx < z; xx += 1) dset(x + c * z + xx, Y, pal[ch], alpha);
        }
      }
    }
  }

  /**
   * O quadro do instante `ms`. `scene`: a caixa do busto do Dono AGORA (em px da arte:
   * { x, y, w, h }, já com a descida) e a borda de cima da mesa (`table`, em px da arte).
   */
  function render(ms, scene) {
    buf.fill(0);
    const { bust, table } = scene;
    shade = 1 - (scene.dim ?? 0);
    const bcx = bust.x + bust.w / 2;
    const bcy = bust.y + bust.h * 0.42;

    // ---- as redomas: batendo, tremendo, rachando e estourando ----
    const crackK = span(ms, T.crack);
    DOMES.forEach(([a, b], i) => {
      const t0 = T.shatter + i * T.shatterGap;
      const cx = (a + b) / 2;
      if (ms >= t0) {
        eraseDome(i);
        // o que sobra: o pé da redoma com cacos em pé
        [[-9, 2], [-6, 4], [-2, 1], [2, 3], [6, 2], [9, 5]].forEach(([dx, h]) => {
          for (let y = 0; y < h; y += 1) set(cx + dx, GLASS_Y[1] - y, y === h - 1 ? GLASS[2] : GLASS[1]);
        });
        return;
      }
      const shake = crackK > 0 ? Math.round(Math.sin(ms / (26 - crackK * 16) + i * 2) * crackK * 1.6) : 0;
      if (shake) shakeDome(i, shake);
      // o coração batendo (cada vez mais rápido): o brilho em volta e o coração aceso
      if (i < 4) {
        const rate = 620 - span(ms, [0, T.shatter]) * 420;
        const beat = Math.max(0, Math.sin(((ms + i * 90) / rate) * Math.PI * 2)) ** 3;
        for (let y = -10; y <= 10; y += 1) for (let x = -10; x <= 10; x += 1) {
          const d = Math.hypot(x, y) / 10;
          if (d < 1 && d > 0.55) dset(cx + x + shake, HEART_Y + y, HEART[2], beat * (1 - d) * 1.2);
        }
        if (beat > 0.55) drawSprite(HEART_ROWS, cx - 4 + shake, HEART_Y - 4, { r: HEART[2], R: HEART[3] });
      }
      // as rachaduras
      if (crackK > 0) {
        const show = crackK * (1 + i * 0.06) * 9;
        cracksFor(i).forEach(([x, y, s]) => {
          if (s < show) set(a + x + shake, GLASS_Y[0] + y, WHITE);
        });
      }
    });

    // ---- os cacos (saem, caem na prateleira e no chão) e o clarão do estouro ----
    DOMES.forEach(([a, b], i) => {
      const t = (ms - (T.shatter + i * T.shatterGap)) / 1000;
      if (t < 0 || t > 1.4) return;
      const cx = (a + b) / 2;
      const cy = (GLASS_Y[0] + GLASS_Y[1]) / 2;
      if (t < 0.12) {
        const r = 5 + t * 120;
        for (let k = 0; k < 56; k += 1) {
          const ang = (k / 56) * Math.PI * 2;
          dset(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r * 0.9, WHITE, 1 - t / 0.12);
        }
        for (let y = -7; y <= 7; y += 1) for (let x = -7; x <= 7; x += 1) if (x * x + y * y < 50) dset(cx + x, cy + y, WHITE, 1 - t / 0.12);
      }
      for (let k = 0; k < 26; k += 1) {
        const ang = hash(k, i * 3) * Math.PI * 2;
        const v = 30 + hash(k, i * 5) * 90;
        let x = cx + Math.cos(ang) * v * t;
        let y = cy + Math.sin(ang) * v * t * 0.8 + 160 * t * t;
        // a prateleira segura os que caem em cima dela; os outros vão até o chão
        const onShelf = Math.abs(Math.cos(ang) * v * 0.4) < 14;
        const stop = onShelf ? GLASS_Y[1] + 1 : 214 + (k % 7);
        if (y > stop) {
          y = stop;
          x = cx + Math.cos(ang) * v * Math.min(t, 0.5);
        }
        const c = (k + Math.floor(ms / 50)) % 5 === 0 ? WHITE : k % 2 ? GLASS[2] : GLASS[1];
        dset(x, y, c, 1.4 - t);
        if (k % 3 === 0) dset(x + 1, y, GLASS[0], 1.4 - t);
      }
    });

    // ---- o fogo atrás da mesa (as labaredas por cima da borda) ----
    const fireIn = easeOut(span(ms, [T.fire[0], T.fire[0] + 700]));
    const fireOut = 1 - easeIn(span(ms, [T.fire[1] - 400, T.fire[1]]));
    const fire = fireIn * fireOut;
    if (fire > 0) {
      const fx0 = Math.round(bust.x - 30);
      const fx1 = Math.round(bust.x + bust.w + 30);
      // a luz vermelha na parede atrás
      for (let y = Math.round(table - 120); y < table; y += 1) {
        for (let x = Math.round(bcx - 210); x < bcx + 210; x += 1) {
          const d = Math.hypot((x - bcx) / 1.7, (y - table) * 1.1) / 120;
          if (d < 1 && bayer(x, y) < (1 - d) ** 2 * 0.3 * fire) set(x, y, d < 0.45 ? FIRE[2] : FIRE[1]);
        }
      }
      for (let x = fx0; x <= fx1; x += 1) {
        const edge = Math.min(x - fx0, fx1 - x) / 30;
        const n = hash(Math.floor(x / 3), Math.floor(ms / 70)) * 0.6 + hash(Math.floor(x / 7), Math.floor(ms / 130) + 5) * 0.6;
        const h = Math.round((6 + n * 24) * fire * clamp(edge));
        for (let y = 0; y < h; y += 1) {
          const k = y / Math.max(1, h);
          const idx = k < 0.2 ? 5 : k < 0.45 ? 4 : k < 0.7 ? 3 : k < 0.9 ? 2 : 1;
          set(x, table - 1 - y, FIRE[idx]);
        }
      }
    }
    // as brasas subindo (e o último estouro quando o fogo apaga)
    const burst = span(ms, [T.fire[1] - 400, T.fire[1] + 900]);
    if (fire > 0 || (burst > 0 && burst < 1)) {
      const n = fire > 0 ? 60 : 90;
      for (let k = 0; k < n; k += 1) {
        const life = 900 + hash(k, 1) * 800;
        const t = fire > 0 ? ((ms + hash(k, 2) * life) % life) / life : burst;
        const x = bcx + (hash(k, 3) - 0.5) * (bust.w + 80) + Math.sin(t * 6 + k) * 4;
        const y = table - t * (60 + hash(k, 4) * (fire > 0 ? 90 : 160));
        dset(x, y, t < 0.3 ? FIRE[5] : t < 0.6 ? FIRE[4] : FIRE[3], (1 - t) * (fire > 0 ? fire : 1));
      }
    }

    // ---- as almas ----
    const latchK = easeInOut(span(ms, T.latch));
    const freeK = span(ms, T.free);
    const orbit = (i, tt) => {
      const a = (tt / 1000) * 2.2 + (i / 4) * Math.PI * 2;
      return [bcx - 6 + Math.cos(a) * (bust.w * 0.62 + (i % 2) * 12), bcy - 8 + Math.sin(a) * (bust.h * 0.32) + Math.sin(tt / 170 + i) * 2];
    };
    /** Da redoma até a órbita: sobe um pouco, vira alma e atravessa a sala em curva. */
    const path = (i, tt) => {
      const t0 = T.shatter + i * T.shatterGap;
      const [a, b] = DOMES[i];
      const sx = (a + b) / 2 - 6;
      const sy = HEART_Y - 8;
      const rise = easeOut(clamp((tt - t0) / 450));
      const k = easeInOut(clamp((tt - t0 - 400) / 1100));
      const [ox, oy] = orbit(i, tt);
      return [sx + (ox - sx) * k, sy - rise * 12 + (oy - sy + 12) * k - Math.sin(k * Math.PI) * 40];
    };
    /** Livres: de trás da mesa até a lua. */
    const flight = (i, f) => {
      const k = easeInOut(clamp((f - i * 0.06) / 0.85));
      const sx = bcx - 30 + i * 20;
      const sy = table - 6;
      return [sx + (MOON[0] - 6 - sx) * k + Math.sin(k * 9 + i) * 10 * (1 - k), sy + (MOON[1] - 8 - sy) * k - Math.sin(k * Math.PI) * 24, k];
    };
    for (let i = 0; i < 4; i += 1) {
      const t0 = T.shatter + i * T.shatterGap;
      if (ms < t0) continue;
      if (ms >= T.free[0]) {
        const [x, y, k] = flight(i, freeK);
        const a = 1 - clamp((k - 0.75) / 0.25);
        if (a <= 0) continue;
        for (let s = 1; s <= 10; s += 1) {
          const [px, py] = flight(i, freeK - s * 0.012);
          dset(px + 6, py + 9, s < 4 ? SOUL.W : SOUL.w, (1 - s / 11) * a);
          dset(px + 7, py + 9, SOUL.w, (1 - s / 11) * a);
          dset(px + 6, py + 10, SOUL.w, (1 - s / 11) * a);
        }
        drawSprite(SOUL_ROWS, x - 7, y - 8, FREE, a, k < 0.15 ? table : Infinity, 2);
        continue;
      }
      let [x, y] = path(i, ms);
      if (latchK > 0) {
        const [gx, gy] = GRAB[i];
        x += (bust.x + gx * bust.w - 6 - x) * latchK;
        y += (bust.y + gy * bust.h - 8 - y) * latchK;
      }
      // o rastro
      if (latchK < 1) {
        for (let s = 1; s <= 16; s += 1) {
          const tt = ms - s * 24;
          if (tt < t0 + 200) break;
          const [px, py] = path(i, tt);
          const ta = (1 - s / 17) * (1 - latchK) * 0.9;
          dset(px + 6, py + 12, s < 6 ? SOUL.w : SOUL.t, ta);
          dset(px + 7, py + 12, s < 6 ? SOUL.w : SOUL.t, ta);
          dset(px + 6, py + 13, SOUL.t, ta);
          if (s < 6) dset(px + 7, py + 13, SOUL.w, ta);
        }
      }
      // o coração virando alma (nos primeiros 400 ms)
      const morph = clamp((ms - t0) / 400);
      if (morph < 1) {
        const [a, b] = DOMES[i];
        drawSprite(HEART_ROWS, (a + b) / 2 - 4, HEART_Y - 4 - morph * 8, { r: HEART[2], R: HEART[3] }, 1 - morph);
      }
      // a mão de fumaça puxando para baixo da mesa
      if (latchK > 0.5) {
        for (let s = 0; s < 22; s += 1) {
          const k = s / 22;
          const fx = x + 6 + Math.sin(k * 10 + ms / 80 + i) * 2 * (1 - k);
          const fy = y + 22 + (table + 4 - y - 22) * k;
          if (fy < table) {
            dset(fx, fy, s % 3 ? SOUL.t : SOUL.w, (latchK - 0.5) * 2 * (1 - k * 0.3));
            dset(fx + 1, fy, SOUL.t, (latchK - 0.5) * 2 * (1 - k * 0.3));
          }
        }
      }
      drawSprite(SOUL_ROWS, x - 7, y - 8, SOUL, morph, table, 2);
    }

    // ---- a lua acendendo quando as almas chegam ----
    const moonK = span(ms, T.moon);
    if (moonK > 0 && moonK < 1) {
      const a = Math.sin(moonK * Math.PI);
      for (let y = -46; y <= 46; y += 1) for (let x = -46; x <= 46; x += 1) {
        const d = Math.hypot(x, y);
        if (d > 18 && d < 46) dset(MOON[0] + x, MOON[1] + y, d < 28 ? MOONLIGHT[1] : MOONLIGHT[0], a * (1 - (d - 18) / 28) * 0.7);
      }
    }

    // ---- o relógio voltando a andar (o ponteiro dos minutos sai da meia-noite) ----
    if (ms >= T.clock) {
      const ticks = Math.min(5, 1 + Math.floor((ms - T.clock) / T.clockGap));
      const [cx, cy] = CLOCK;
      // apaga os ponteiros pintados (com o mostrador do lado)
      for (let y = cy - 14; y <= cy + 3; y += 1) for (let x = cx - 2; x <= cx + 2; x += 1) set(x, y, roomAt(x + 5, y));
      for (let s = 0; s <= 8; s += 1) set(cx, cy - s, HAND);
      const ang = -Math.PI / 2 + (ticks * 6 * Math.PI) / 180;
      for (let s = 0; s <= 12; s += 1) set(cx + Math.cos(ang) * s, cy + Math.sin(ang) * s, HAND);
      set(cx, cy, C('#c89a40'));
    }

    g.putImageData(img, 0, 0);
  }

  return { render };
}
