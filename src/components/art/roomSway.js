/**
 * Versão 4.1: o vento nas salas em volume. A sala vem renderizada SEM o que mexe (o muro e o céu de
 * trás aparecem no lugar) e as peças soltas vêm em três camadas (art/rooms/*.js): `top`, presas em
 * cima (as bandeirinhas no barbante, a roupa no varal, a lona da barraca, a rede), que balançam como
 * pêndulo; `bottom`, presas embaixo (as copas no tronco, as palmas no coqueiro, as plantas no vaso),
 * que vão e vêm com o vento; e `flame`, o fogo, que tremula. Cada pedaço (cada bandeirinha, cada
 * camisa, cada árvore) mexe sozinho, no seu tempo. Só `transform` (o navegador compõe: 60 FPS no
 * iPhone); com animações reduzidas, tudo fica parado no lugar.
 */
const pieces = new WeakMap();

/** Os pedaços de `img` ({ canvas, x, y, w, h } em px da imagem da sala); `R`: quanto junta vizinhos. */
export function swayPieces(img, R = 2) {
  if (!img) return [];
  if (pieces.has(img)) return pieces.get(img);
  const out = [];
  try {
    const W = img.width;
    const H = img.height;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });
    if (!g) return out;
    g.drawImage(img, 0, 0);
    const data = g.getImageData(0, 0, W, H).data;
    const on = (i) => data[i * 4 + 3] > 0;
    const seen = new Uint8Array(W * H);
    for (let s = 0; s < W * H; s += 1) {
      if (seen[s] || !on(s)) continue;
      let x0 = W;
      let y0 = H;
      let x1 = 0;
      let y1 = 0;
      let n = 0;
      const stack = [s];
      seen[s] = 1;
      while (stack.length) {
        const p = stack.pop();
        const px = p % W;
        const py = (p / W) | 0;
        n += 1;
        if (px < x0) x0 = px;
        if (px > x1) x1 = px;
        if (py < y0) y0 = py;
        if (py > y1) y1 = py;
        for (let dy = -R; dy <= R; dy += 1)
          for (let dx = -R; dx <= R; dx += 1) {
            const X = px + dx;
            const Y = py + dy;
            if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
            const q = Y * W + X;
            if (seen[q] || !on(q)) continue;
            seen[q] = 1;
            stack.push(q);
          }
      }
      const w = x1 - x0 + 1;
      const h = y1 - y0 + 1;
      const pc = document.createElement('canvas');
      pc.width = w;
      pc.height = h;
      pc.getContext('2d')?.drawImage(c, x0, y0, w, h, 0, 0, w, h);
      out.push({ canvas: pc, x: x0, y: y0, w, h, n });
    }
  } catch {
    /* sem canvas (os testes) */
  }
  pieces.set(img, out);
  return out;
}

const calm = () => {
  try {
    return document.documentElement.classList.contains('reduce-motion') || (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  } catch {
    return false;
  }
};

/** Um número fixo de 0 a 1 por pedaço (cada um no seu tempo, sempre o mesmo). */
const seedOf = (p) => (((p.x * 73856093) ^ (p.y * 19349663)) >>> 0) / 4294967296;

/** O jeito de mexer de cada pedaço: { origin, frames, ms }. */
function motionOf(kind, p) {
  const r = seedOf(p);
  if (kind === 'bottom') {
    // a copa vai e vem no tronco: mais alta, mais balanço; uma rajada de vez em quando
    const a = Math.min(3.2, 1.3 + p.h / 70);
    return {
      origin: '50% 100%',
      frames: [
        { transform: `rotate(${-a}deg) skewX(${a * 0.4}deg)` },
        { transform: `rotate(${a * 0.55}deg) skewX(${-a * 0.25}deg)`, offset: 0.4 },
        { transform: `rotate(${-a * 0.2}deg)`, offset: 0.62 },
        { transform: `rotate(${a}deg) skewX(${-a * 0.4}deg)` },
      ],
      ms: 3400 + r * 1800,
    };
  }
  if (kind === 'swing') {
    // pendurado no teto ou no prego: um pêndulo lento (a lâmpada no fio, o lampião na corrente)
    const a = Math.max(1.2, Math.min(3.5, 260 / Math.max(40, p.h)));
    return { origin: '50% 0%', frames: [{ transform: `rotate(${-a}deg)` }, { transform: `rotate(${a}deg)` }], ms: 2600 + r * 1400 };
  }
  if (kind === 'flame') {
    return {
      origin: '50% 100%',
      frames: [
        { transform: 'scale(1, 1)', opacity: 1 },
        { transform: 'scale(0.9, 1.14) skewX(3deg)', opacity: 0.92, offset: 0.3 },
        { transform: 'scale(1.06, 0.9) skewX(-2deg)', opacity: 1, offset: 0.6 },
        { transform: 'scale(0.95, 1.08) skewX(1deg)', opacity: 0.95 },
      ],
      ms: 420 + r * 260,
    };
  }
  // pendurado em cima: a bandeirinha tremula rápido, a roupa no varal balança devagar, a lona larga
  // ondula só a barra (desliza de lado em vez de girar: continua presa na armação)
  if (p.w > 70) {
    const a = 2.2;
    return { origin: '50% 0%', frames: [{ transform: `skewX(${-a}deg)` }, { transform: `skewX(${a * 0.6}deg)`, offset: 0.45 }, { transform: `skewX(${a}deg)` }], ms: 1800 + r * 900 };
  }
  const small = p.w < 18 && p.h < 22;
  const a = small ? 9 : 4.5;
  return {
    origin: '50% 0%',
    frames: [{ transform: `rotate(${-a}deg) skewX(${a * 0.3}deg)` }, { transform: `rotate(${a * 0.4}deg)`, offset: 0.5 }, { transform: `rotate(${a}deg) skewX(${-a * 0.3}deg)` }],
    ms: small ? 700 + r * 500 : 1700 + r * 900,
  };
}

/**
 * Põe as peças que mexem em `host` (por cima da sala), na mesma escala da sala desenhada: o recorte
 * começa em `x0` da imagem, `sx` e `sy` px de tela por px da imagem. `layers`: { top, bottom,
 * flame } (as imagens; uma imagem só vale como `bottom`). Devolve o desligar.
 */
export function mountSway(host, layers, x0, vis, sx, sy) {
  const els = [];
  const anims = [];
  if (!host || !layers) return () => {};
  const L = typeof layers.width === 'number' ? { bottom: layers } : layers;
  const still = calm();
  for (const kind of ['bottom', 'top', 'swing', 'flame']) {
    const img = L[kind];
    if (!img) continue;
    swayPieces(img, kind === 'top' ? 1 : kind === 'swing' ? 3 : 2).forEach((p, i) => {
      if (p.x + p.w < x0 || p.x > x0 + vis || p.n < 6) return;
      const el = document.createElement('canvas');
      el.width = p.w;
      el.height = p.h;
      el.getContext('2d')?.drawImage(p.canvas, 0, 0);
      el.className = `room-sway is-${kind}`;
      const m = motionOf(kind, p);
      Object.assign(el.style, { left: `${(p.x - x0) * sx}px`, top: `${p.y * sy}px`, width: `${p.w * sx}px`, height: `${p.h * sy}px`, transformOrigin: m.origin });
      host.appendChild(el);
      els.push(el);
      if (still || typeof el.animate !== 'function') return;
      anims.push(el.animate(m.frames, { duration: m.ms, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out', delay: -((i * 977) % m.ms) }));
    });
  }
  return () => {
    for (const a of anims) a.cancel();
    for (const el of els) el.remove();
  };
}
