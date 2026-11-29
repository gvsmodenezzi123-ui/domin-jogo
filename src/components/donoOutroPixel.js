// Versão 4.0: a queda do Dono da Noite, em pixel art (a cena da vitória sobre o chefe secreto).
// Tudo numa grade de 144 px de altura (a largura acompanha a tela), cores fechadas, pontilhado no
// lugar de degradê, e o canvas ampliado sem suavizar (como a entrada dele, secretPixel.js).
//
// As almas que ele juntou na mesa ("Mais uma alma na minha mesa") estão presas em frascos nas
// prateleiras dos dois lados. Vencido, o feitiço quebra:
//   0,0–0,7 s  o breu abre: o Dono no meio, ferido, os frascos brilhando
//   1,0–2,5 s  os frascos tremem e racham (as almas batendo no vidro)
//   2,5–3,3 s  estouram um a um: cacos voando e a alma solta
//   3,3–5,6 s  as almas giram em volta dele, com rastro
//   5,2–6,0 s  o círculo do chão acende e o chão abre: o buraco de fogo
//   5,6–6,3 s  as almas agarram ele (os ombros, os braços, a aba do chapéu)
//   6,3–8,6 s  ele é arrastado para baixo, tremendo, as almas puxando (os fios até o fundo)
//   8,7–9,3 s  o buraco fecha num clarão
//   9,3–12 s   as almas saem livres, sobem e somem; o céu clareia: o sol nasce
// `render(ms)` é puro: o mesmo instante dá sempre o mesmo quadro (dá para filmar).

export const OUTRO_MS = 12600;
export const T = {
  crack: [1000, 2500],
  shatter: 2500,
  shatterGap: 150,
  open: [5200, 6000],
  latch: [5600, 6300],
  sink: [6300, 8600],
  close: [8700, 9300],
  free: [9300, 11800],
  dawn: [9300, 11800],
};
const AH = 144;

// ---- cores (0xAABBGGRR) ---------------------------------------------------------------------
const C = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return (0xff000000 | ((n & 255) << 16) | (n & 0xff00) | ((n >> 16) & 255)) >>> 0;
};
const rgbOf = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const BLACK = C('#000000');
const NIGHT = ['#050203', '#0c0407', '#16060b', '#240a10'].map(rgbOf);
const DAWN = ['#2a1a4a', '#5a2a62', '#a8466a', '#ff7a5a', '#ffb070', '#ffe0a0'].map(rgbOf);
const WOOD = [C('#1a0d08'), C('#2a160c'), C('#3a2010'), C('#4a2a14')];
const DAWN_WOOD = [C('#3a2016'), C('#5a321c'), C('#7a4624'), C('#9a5e30')];
const RUNE = [C('#3c0006'), C('#8c0e14'), C('#ff3b2f'), C('#ffd9c4')];
const GLASS = [C('#1e4a50'), C('#3a8088'), C('#8ad0d8'), C('#e8ffff')];
const CORK = [C('#5a3418'), C('#8a5a2c')];
const SOUL = { w: C('#7fe0d0'), W: C('#e8fff8'), k: C('#0a2a2a'), o: C('#0a2a2a'), t: C('#3aa8a0') };
const FIRE = [C('#1a0004'), C('#5a060c'), C('#c81018'), C('#ff4a1a'), C('#ff9a2a'), C('#ffe08a')];
const WHITE = C('#ffffff');
const GOLD = [C('#fff6c8'), C('#ffd24a')];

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
const pack = (c) => (0xff000000 | (Math.round(c[2]) << 16) | (Math.round(c[1]) << 8) | Math.round(c[0])) >>> 0;

// ---- os desenhos ----------------------------------------------------------------------------
/** O frasco (15x18): rolha, gargalo e o bojo redondo de vidro. g = contorno, G = brilho. */
const JAR = [
  '.....ccccc.....',
  '.....cCCCc.....',
  '......gGg......',
  '......g.g......',
  '.....gG..g.....',
  '...ggG....gg...',
  '..gG.......g...',
  '.gG.........g..',
  '.gG..........g.',
  'gG...........g.',
  'g.............g',
  'g.............g',
  'g.............g',
  'g.............g',
  '.g...........g.',
  '.g...........g.',
  '..g.........g..',
  '...ggggggggg...',
];
const JW = 15;
const JH = JAR.length;
/** O miolo do vidro (onde a alma fica e o brilho pinta): entre o contorno de cada linha. */
const JAR_IN = JAR.map((row, y) => {
  if (y < 5) return [];
  const a = row.search(/[gG]/);
  const b = row.length - 1 - [...row].reverse().join('').search(/[gG]/);
  const out = [];
  for (let x = a + 1; x < b; x += 1) if (row[x] === '.') out.push(x);
  return out;
});
/** A alma (9x12): o rostinho (os olhos e a boca em "o") e o rabo de fumaça. */
const SOUL_ROWS = ['...www...', '..wWWWw..', '.wWWWWWw.', 'wWWkWkWWw', 'wWWkWkWWw', 'wWWWWWWWw', 'wWWWoWWWw', '.wWWWWWw.', '..wWWWw..', '...wWt...', '....wt...', '.....t...'];

/** As prateleiras: os frascos (x relativo ao centro, y do pé) e as tábuas. */
function jarsFor(W) {
  const far = Math.min(104, W / 2 - 14);
  const near = 64;
  const mid = (far + near) / 2;
  const list = [
    [-far, 58],
    [-near, 58],
    [-mid, 92],
    [near, 58],
    [far, 58],
    [mid, 92],
  ];
  return list.map(([dx, y], i) => ({ i, x: Math.round(W / 2 + dx), y }));
}
/** As rachaduras de cada frasco: três caminhos aleatórios a partir do meio do bojo. */
function cracksFor(i) {
  const out = [];
  for (let k = 0; k < 3; k += 1) {
    let x = 7;
    let y = 11;
    for (let s = 0; s < 8; s += 1) {
      x += Math.round(hash(i * 31 + k * 7 + s, 3) * 2 - 1) * (k === 1 ? 1 : 1);
      y += Math.round(hash(i * 17 + k * 5 + s, 9) * 2 - 1);
      x = Math.max(2, Math.min(12, x));
      y = Math.max(6, Math.min(16, y));
      out.push([x, y, s]);
    }
  }
  return out;
}
/** Onde cada alma agarra o Dono (no busto 88x84): ombros, braços, aba do chapéu, cintura. */
const GRAB = [
  [10, 44],
  [16, 16],
  [22, 70],
  [78, 44],
  [72, 16],
  [66, 70],
];

/**
 * O renderizador. `sprite` é o busto do Dono (ferido) em 88x84: { w, h, px: Uint32Array }.
 * Sem ele (o desenho ainda não chegou), uma silhueta de chapéu no lugar.
 */
export function createOutroRenderer(canvas, sprite) {
  const g = canvas.getContext('2d');
  let W = 0;
  let H = 0;
  let buf = null;
  let img = null;

  const fit = () => {
    const cw = Math.max(1, canvas.clientWidth || 640);
    const ch = Math.max(1, canvas.clientHeight || 360);
    const w = Math.max(240, Math.round((cw / ch) * AH));
    if (w === W && H === AH) return;
    W = w;
    H = AH;
    canvas.width = W;
    canvas.height = H;
    img = g.createImageData(W, H);
    buf = new Uint32Array(img.data.buffer);
  };
  const set = (x, y, c) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    buf[y * W + x] = c;
  };
  /** Pinta com "opacidade" em pontilhado (o pixel entra ou não, pela grade de Bayer). */
  const dset = (x, y, c, a) => {
    x = Math.round(x);
    y = Math.round(y);
    if (a <= 0 || x < 0 || y < 0 || x >= W || y >= H) return;
    if (a >= 1 || bayer(x, y) < a) buf[y * W + x] = c;
  };

  const silhouette = () => {
    const px = new Uint32Array(88 * 84);
    const ink = C('#0c0507');
    const eye = C('#ff3b3b');
    for (let y = 0; y < 84; y += 1) {
      for (let x = 0; x < 88; x += 1) {
        const hat = y < 26 && Math.abs(x - 44) < (y < 18 ? 16 : 38);
        const body = y >= 26 && Math.abs(x - 44) < 14 + (y - 26) * 0.55;
        if (hat || body) px[y * 88 + x] = ink;
      }
    }
    [36, 37, 51, 52].forEach((x) => (px[32 * 88 + x] = eye));
    return { w: 88, h: 84, px };
  };
  const dono = sprite ?? silhouette();

  function render(ms) {
    fit();
    const cx = Math.round(W / 2);
    const floorY = 108;
    const vpY = floorY - 70;
    const jars = jarsFor(W);
    const dawn = easeInOut(span(ms, T.dawn));
    const fadeIn = clamp(ms / 700);
    const openK = easeOut(span(ms, T.open));
    const closeK = easeIn(span(ms, T.close));
    const rx = 62 * openK * (1 - closeK);
    const ry = rx * 0.24;
    const hy = floorY + 7;
    const fireLight = openK * (1 - closeK);
    // as velas (uma do lado de cada frasco): apagam no sopro do frasco estourando
    const candles = jars.map((j) => {
      const x = j.x + (j.x < cx ? 11 : -11);
      const out = T.shatter + j.i * T.shatterGap + 60;
      const on = ms < out;
      const flick = 0.85 + 0.15 * Math.sin(ms / 70 + j.i * 2.3) * Math.sin(ms / 113 + j.i);
      return { x, y: j.y, on, flick, out };
    });

    // ---- o fundo: a sala dele (as cortinas de veludo, a vinheta, a luz das velas) ----
    for (let y = 0; y < H; y += 1) {
      for (let x = 0; x < W; x += 1) {
        let c;
        if (y < floorY) {
          const dx = (x - cx) / (W * 0.6);
          const dy = (y - 52) / 96;
          let v = clamp(1 - Math.sqrt(dx * dx + dy * dy)) * 2.2;
          // as dobras da cortina
          const fold = Math.sin((x + Math.sin(y / 23) * 3) / 4.2);
          v += fold * 0.35;
          // a luz das velas
          for (const cd of candles) {
            if (!cd.on) continue;
            const d = Math.hypot(x - cd.x, (y - cd.y + 8) * 1.2);
            if (d < 22) v += (1 - d / 22) * 1.4 * cd.flick;
          }
          // o fogo do buraco batendo na parede
          if (fireLight > 0) {
            const d = Math.hypot((x - cx) / 1.6, y - floorY);
            if (d < 70) v += (1 - d / 70) * 2.2 * fireLight;
          }
          const vi = Math.max(0, Math.min(3, Math.floor(v + bayer(x, y) * 0.999)));
          const night = NIGHT[vi];
          if (dawn > 0 && bayer(x + 3, y + 5) < dawn) {
            const k = (y / floorY) * (DAWN.length - 1);
            const ki = Math.min(DAWN.length - 2, Math.floor(k));
            c = pack(k - ki > bayer(x, y) ? DAWN[ki + 1] : DAWN[ki]);
          } else c = pack(night);
        } else {
          // o assoalho em perspectiva (as tábuas fogem para o meio)
          const u = ((x - cx) / (y - vpY)) * 5;
          const f = u - Math.floor(u);
          const z = 400 / (y - vpY);
          const cut = Math.floor(z + Math.floor(u) * 0.37) % 3 === 0 && (z % 1) < 0.18;
          const wood = bayer(x + 7, y) < dawn ? DAWN_WOOD : WOOD;
          let shade = Math.floor(u) % 2 === 0 ? 2 : 1;
          if (y - floorY < 3) shade = 3;
          if (fireLight > 0) {
            const d = Math.hypot((x - cx) / 2.2, (y - hy) * 1.4);
            if (d < 60 && bayer(x, y) < (1 - d / 60) * fireLight) shade = 3;
          }
          c = f < 0.07 || cut ? wood[0] : wood[shade];
        }
        buf[y * W + x] = c;
      }
    }

    // ---- o sol nascendo atrás (um disco subindo, só no fim) ----
    if (dawn > 0) {
      const sy = floorY + 14 - dawn * 30;
      const r = 18;
      for (let y = Math.floor(sy - r - 10); y < floorY; y += 1) {
        for (let x = Math.floor(cx - r - 10); x <= cx + r + 10; x += 1) {
          const d = Math.hypot(x - cx, y - sy);
          if (d < r) dset(x, y, d < r - 3 ? GOLD[0] : GOLD[1], dawn);
          else if (d < r + 10) dset(x, y, C('#ffc070'), dawn * (1 - (d - r) / 10) * 0.6);
        }
      }
      for (let k = 0; k < 11; k += 1) {
        const a = Math.PI + ((k + 0.5) / 11) * Math.PI;
        for (let s = r + 4; s < r + 80; s += 1) {
          const x = cx + Math.cos(a) * s;
          const y = sy + Math.sin(a) * s;
          if (y < floorY) dset(x, y, C('#ffe0a0'), dawn * 0.4 * (1 - (s - r) / 80));
        }
      }
    }

    // ---- o círculo de runas no chão (acende quando o chão vai abrir) ----
    if (ms < T.close[1]) {
      const glow = clamp((ms - T.open[0] + 600) / 600) * (1 - closeK);
      const rc = glow > 0.6 ? RUNE[2] : glow > 0.2 ? RUNE[1] : RUNE[0];
      for (let a = 0; a < 360; a += 1) {
        const t = (a * Math.PI) / 180;
        const x = cx + Math.cos(t) * 74;
        const y = hy + Math.sin(t) * 15;
        if (Math.floor(a / 8) % 3 !== 2 || glow > 0.5) set(x, y, rc);
        if (glow > 0.5 && a % 30 === 0) {
          // as runas acesas na volta
          set(x, y - 1, RUNE[3]);
          set(x + 1, y - 1, RUNE[3]);
        }
      }
    }

    // ---- o buraco de fogo ----
    if (rx > 0.5) {
      for (let y = Math.floor(hy - ry); y <= hy + ry; y += 1) {
        for (let x = Math.floor(cx - rx); x <= cx + rx; x += 1) {
          const e = ((x - cx) / rx) ** 2 + ((y - hy) / ry) ** 2;
          if (e > 1) continue;
          const swirl = hash(Math.floor(x / 2) + Math.floor(ms / 90) * 13, Math.floor(y / 2)) * 0.35;
          const depth = clamp(1 - e + swirl * (1 - e));
          const idx = e > 0.82 ? 5 - Math.floor(bayer(x, y) * 2) : Math.min(4, Math.floor((1 - depth) * 4 + bayer(x, y)));
          set(x, y, FIRE[idx]);
        }
      }
    }

    // ---- as prateleiras, as velas e os frascos ----
    const crackK = span(ms, T.crack);
    const woodNow = dawn > 0.5 ? DAWN_WOOD : WOOD;
    jars.forEach((j) => {
      const cd = candles[j.i];
      const b0 = Math.min(j.x - 10, cd.x - 3);
      const b1 = Math.max(j.x + 10, cd.x + 3);
      for (let x = b0; x <= b1; x += 1) {
        set(x, j.y + 1, woodNow[3]);
        set(x, j.y + 2, woodNow[2]);
        set(x, j.y + 3, woodNow[0]);
      }
      // as mãos-francesas
      for (let k = 0; k < 4; k += 1) {
        set(b0 + 2 + k * 0.5, j.y + 4 + k, woodNow[1]);
        set(b1 - 2 - k * 0.5, j.y + 4 + k, woodNow[1]);
      }
      // a vela (o toco derretido e a chama, ou a fumacinha depois do sopro)
      for (let y = 0; y < 5; y += 1) for (let x = -1; x <= 1; x += 1) set(cd.x + x, j.y - y, y === 4 ? C('#d8c8a0') : C('#b8a880'));
      set(cd.x - 1, j.y - 2, C('#e8dcc0'));
      if (cd.on) {
        const tip = Math.round(Math.sin(ms / 60 + j.i) * 0.8);
        set(cd.x, j.y - 5, FIRE[4]);
        set(cd.x, j.y - 6, FIRE[5]);
        set(cd.x + tip, j.y - 7, FIRE[5]);
        set(cd.x + tip, j.y - 8, FIRE[4]);
        if (cd.flick > 0.9) set(cd.x + tip, j.y - 9, FIRE[3]);
      } else {
        const st = (ms - cd.out) / 1400;
        if (st < 1) for (let k = 0; k < 5; k += 1) dset(cd.x + Math.sin(st * 8 + k) * 1.5, j.y - 6 - st * 18 - k * 2, C('#5a5058'), (1 - st) * (1 - k / 6));
      }

      const breakAt = T.shatter + j.i * T.shatterGap;
      if (ms >= breakAt) {
        // o fundo quebrado que sobra na prateleira, com os cacos em pé
        for (let x = 2; x < 13; x += 1) set(j.x - 7 + x, j.y, GLASS[1]);
        [[2, 1], [3, 3], [5, 2], [9, 1], [11, 4], [12, 2]].forEach(([x, h]) => {
          for (let y = 1; y <= h; y += 1) set(j.x - 7 + x, j.y - y, y === h ? GLASS[3] : GLASS[2]);
        });
        return;
      }
      const shake = crackK > 0 ? Math.round(Math.sin(ms / (24 - crackK * 14) + j.i * 2) * crackK * 1.6) : 0;
      const x0 = j.x - 7 + shake;
      const y0 = j.y - JH + 1;
      // o vidro escuro e o brilho da alma lá dentro
      const pulse = 0.5 + 0.3 * Math.sin(ms / 260 + j.i) + crackK * 0.3;
      JAR_IN.forEach((xs, y) => xs.forEach((x) => {
        const d = Math.hypot(x - 7, y - 11) / 7;
        set(x0 + x, y0 + y, GLASS[0]);
        dset(x0 + x, y0 + y, C('#2a6a70'), pulse * (1 - d));
      }));
      // a alma presa (batendo no vidro: sobe e desce)
      const bob = Math.round(Math.sin(ms / (300 - crackK * 220) + j.i * 1.7) * (1 + crackK * 1.5));
      drawSoul(x0 + 3, y0 + 5 + bob, 1, false);
      for (let y = 0; y < JH; y += 1) for (let x = 0; x < JW; x += 1) {
        const ch = JAR[y][x];
        if (ch === 'c') set(x0 + x, y0 + y, CORK[0]);
        else if (ch === 'C') set(x0 + x, y0 + y, CORK[1]);
        else if (ch === 'g') set(x0 + x, y0 + y, GLASS[1]);
        else if (ch === 'G') set(x0 + x, y0 + y, GLASS[3]);
      }
      // o reflexo
      set(x0 + 3, y0 + 9, GLASS[3]);
      set(x0 + 3, y0 + 10, GLASS[2]);
      // as rachaduras crescendo
      if (crackK > 0) {
        const show = crackK * (1 + j.i * 0.05) * 8;
        cracksFor(j.i).forEach(([x, y, s]) => {
          if (s < show) set(x0 + x, y0 + y, WHITE);
        });
      }
    });

    // ---- o Dono (afundando no buraco, cortado no chão) ----
    const sinkK = span(ms, T.sink);
    const sinkY = easeIn(sinkK) * 92;
    const fear = clamp((ms - T.shatter) / 3000);
    const shake = Math.round(Math.sin(ms / 31) * (fear * 1.2 + sinkK * 2.5));
    const dx0 = Math.round(cx - dono.w / 2) + shake;
    const dy0 = floorY - dono.h + 6 + Math.round(sinkY);
    for (let y = 0; y < dono.h; y += 1) {
      const Y = dy0 + y;
      // com o buraco aberto, o que passa da linha do meio do buraco já está dentro do fogo
      if (Y >= (rx > 0.5 ? hy : floorY + 4) || Y < 0) continue;
      // a luz do fogo de baixo (mais forte embaixo)
      const heat = fireLight * clamp((y / dono.h - 0.5) * 2.2) * 0.38;
      for (let x = 0; x < dono.w; x += 1) {
        const c = dono.px[y * dono.w + x];
        if (!(c >>> 24)) continue;
        const X = dx0 + x;
        if (fadeIn < 1 && bayer(X, Y) > fadeIn) continue;
        set(X, Y, heat > 0 ? warm(c, heat) : c);
      }
    }
    // as labaredas lambendo o corte (onde ele entra no fogo)
    if (rx > 0.5) {
      for (let x = dx0; x < dx0 + dono.w; x += 1) {
        const k = (x - cx) / rx;
        if (k * k >= 1) continue;
        const h = Math.floor(hash(Math.floor(x / 2), Math.floor(ms / 80)) * 6 * openK * (1 - closeK) + 1);
        for (let y = 0; y < h; y += 1) {
          const idx = y === h - 1 ? 3 : y > h / 2 ? 4 : 5;
          set(x, hy - 1 - y, FIRE[idx]);
        }
      }
    }

    // ---- os cacos de vidro (física simples: sai, cai, some) ----
    jars.forEach((j) => {
      const t0 = T.shatter + j.i * T.shatterGap;
      const t = (ms - t0) / 1000;
      if (t < 0 || t > 1.2) return;
      const jy = j.y - 9;
      // o clarão do estouro (um anel que abre)
      if (t < 0.12) {
        const r = 4 + t * 90;
        for (let a = 0; a < 48; a += 1) {
          const ang = (a / 48) * Math.PI * 2;
          dset(j.x + Math.cos(ang) * r, jy + Math.sin(ang) * r, WHITE, 1 - t / 0.12);
        }
        for (let y = -5; y <= 5; y += 1) for (let x = -5; x <= 5; x += 1) if (x * x + y * y < 26) dset(j.x + x, jy + y, WHITE, 1 - t / 0.12);
      }
      for (let k = 0; k < 22; k += 1) {
        const ang = hash(k, j.i * 3) * Math.PI * 2;
        const v = 30 + hash(k, j.i * 5) * 70;
        let x = j.x + Math.cos(ang) * v * t;
        let y = jy + Math.sin(ang) * v * t * 0.8 + 140 * t * t;
        // quicando no chão
        if (y > floorY + 6 + (k % 5)) {
          y = floorY + 6 + (k % 5);
          x = j.x + Math.cos(ang) * v * Math.min(t, 0.9);
        }
        const c = (k + Math.floor(ms / 50)) % 5 === 0 ? WHITE : k % 2 ? GLASS[2] : GLASS[3];
        dset(x, y, c, 1.15 - t * 0.9);
        if (k % 3 === 0) dset(x + 1, y + (k % 2), GLASS[1], 1.1 - t);
      }
    });

    // ---- as almas ----
    const latchK = easeInOut(span(ms, T.latch));
    const freeK = span(ms, T.free);
    const orbit = (i, t0, tt) => {
      const a = ((tt - t0) / 1000) * (2.4 + (i % 3) * 0.35) + (i / 6) * Math.PI * 2;
      return [cx - 4 + Math.cos(a) * (52 + (i % 2) * 14), 58 + Math.sin(a) * (22 + (i % 3) * 5) + Math.sin(tt / 170 + i) * 2];
    };
    const path = (j, t0, tt) => {
      const [ox, oy] = orbit(j.i, t0, tt);
      const k = easeOut(clamp((tt - t0) / 700));
      const sx = j.x - 4;
      const sy = j.y - 16;
      // sai pela boca do frasco subindo um pouco e vai até a órbita
      return [sx + (ox - sx) * k, sy - Math.sin(k * Math.PI) * 10 + (oy - sy) * k];
    };
    jars.forEach((j) => {
      const t0 = T.shatter + j.i * T.shatterGap;
      if (ms < t0) return;
      const i = j.i;
      if (ms > T.close[0]) {
        if (ms < T.close[1]) return;
        // livres: saem do chão fechado, sobem em zigue-zague e viram luz
        const k = freeK;
        const x = cx - 4 + (i - 2.5) * 20 + Math.sin(ms / 240 + i * 1.3) * 6 * k;
        const y = hy - 8 - easeInOut(k) * (hy + 16) - (i % 2) * 8 * k;
        drawSoul(x, y, 1 - k * 0.6, true, k);
        return;
      }
      let [x, y] = path(j, t0, ms);
      const [gx, gy] = GRAB[i];
      if (latchK > 0) {
        x += (dx0 + gx - 4 - x) * latchK;
        y += (dy0 + gy - 5 - y) * latchK;
        // quem agarrou embaixo fica na beira do buraco, puxando
        if (rx > 4) y = Math.min(y, hy - 9 - (i % 3) * 2);
      }
      // o rastro (as posições de antes)
      if (latchK < 1) {
        for (let s = 1; s <= 14; s += 1) {
          const tt = ms - s * 24;
          if (tt < t0 + 60) break;
          const [px, py] = path(j, t0, tt);
          dset(px + 4, py + 6, s < 5 ? SOUL.w : SOUL.t, (1 - s / 15) * (1 - latchK));
          if (s < 4) dset(px + 4, py + 7, SOUL.t, (1 - s / 5) * (1 - latchK));
        }
      }
      // os fios de fumaça puxando para o fundo do buraco
      if (latchK > 0.5 && rx > 4) {
        const steps = 30;
        for (let s = 0; s < steps; s += 1) {
          const k = s / steps;
          const fx = x + 4 + (cx + (i - 2.5) * 7 - x - 4) * k + Math.sin(k * 10 + ms / 80 + i) * 2.2 * (1 - k);
          const fy = y + 8 + (hy + 2 - y - 8) * k;
          dset(fx, fy, s % 3 ? SOUL.t : SOUL.w, (latchK - 0.5) * 2 * (1 - k * 0.3));
        }
      }
      drawSoul(x, y, 1, false);
    });

    // ---- as brasas subindo do buraco ----
    if (rx > 2 || (ms > T.close[0] && ms < T.close[1] + 900)) {
      const fade = ms > T.close[1] ? 1 - (ms - T.close[1]) / 900 : 1;
      for (let k = 0; k < 48; k += 1) {
        const life = 900 + hash(k, 1) * 700;
        const t = ((ms + hash(k, 2) * life) % life) / life;
        const x = cx + (hash(k, 3) - 0.5) * 2 * Math.max(rx, 30) * 0.9 + Math.sin(t * 6 + k) * 3;
        const y = hy - t * (50 + hash(k, 4) * 50);
        dset(x, y, t < 0.3 ? FIRE[5] : t < 0.6 ? FIRE[4] : FIRE[3], (1 - t) * fade);
      }
    }

    // ---- o clarão quando fecha (do chão para fora) ----
    const flash = ms > T.close[1] ? clamp(1 - (ms - T.close[1]) / 600) : 0;
    if (flash > 0) {
      for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
        const d = Math.hypot((x - cx) / 1.8, y - hy) / 140;
        const a = flash * (1.2 - d);
        if (bayer(x, y) < a) buf[y * W + x] = a > 0.7 ? WHITE : C('#ffe8c0');
      }
    }

    // ---- a abertura (o breu saindo) e o fim (o breu voltando para a lousa) ----
    const outK = clamp((ms - (OUTRO_MS - 700)) / 700);
    const veil = Math.max(1 - fadeIn, outK * 0.85);
    if (veil > 0) for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) if (bayer(x, y) < veil) buf[y * W + x] = BLACK;

    g.putImageData(img, 0, 0);
  }

  /** O pixel puxado para a luz do fogo (`k` do caminho até o laranja). */
  function warm(c, k) {
    const r = c & 255;
    const gg = (c >> 8) & 255;
    const b = (c >> 16) & 255;
    return pack([r + (255 - r) * k, gg + (90 - gg) * k * 0.8, b * (1 - k * 0.7)]);
  }

  /** A alma em (x, y). Com `free`, ela vai virando luz (fica menor e mais clara). */
  function drawSoul(x, y, alpha, free = false, k = 0) {
    x = Math.round(x);
    y = Math.round(y);
    if (free && k > 0.55) {
      // já é só uma luzinha
      dset(x + 4, y + 5, SOUL.W, alpha);
      dset(x + 4, y + 4, SOUL.w, alpha * 0.8);
      dset(x + 3, y + 5, SOUL.w, alpha * 0.8);
      dset(x + 5, y + 5, SOUL.w, alpha * 0.8);
      dset(x + 4, y + 6, SOUL.w, alpha * 0.8);
      if (k < 0.85) {
        dset(x + 4, y + 3, SOUL.t, alpha * 0.5);
        dset(x + 4, y + 7, SOUL.t, alpha * 0.5);
        dset(x + 2, y + 5, SOUL.t, alpha * 0.5);
        dset(x + 6, y + 5, SOUL.t, alpha * 0.5);
      }
      return;
    }
    for (let r = 0; r < SOUL_ROWS.length; r += 1) {
      const row = SOUL_ROWS[r];
      for (let c = 0; c < row.length; c += 1) {
        const ch = row[c];
        if (ch === '.') continue;
        const col = free && (ch === 'k' || ch === 'o') ? SOUL.W : SOUL[ch];
        dset(x + c, y + r, col, alpha);
      }
    }
  }

  return { render, fit };
}

/** O busto do Dono (176x168, o dobro) reduzido para 88x84 a partir de um quadro de castFront. */
export function spriteFromBoard(board) {
  const w = board.w / 2;
  const h = board.h / 2;
  const px = new Uint32Array(w * h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = (y * 2 * board.w + x * 2) * 4;
      const a = board.data[i + 3];
      if (a < 128) continue;
      px[y * w + x] = (0xff000000 | (board.data[i + 2] << 16) | (board.data[i + 1] << 8) | board.data[i]) >>> 0;
    }
  }
  return { w, h, px };
}
