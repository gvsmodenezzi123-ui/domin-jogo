/**
 * Versão 4.1: o vento nas salas em volume. A camada do que balança (art/rooms/*.js: `sway`, as copas
 * das árvores, as palmas dos coqueiros, as bandeirinhas e as lonas) é cortada em pedaços (cada
 * árvore, cada fileira de bandeirinhas) e cada pedaço balança devagar, preso embaixo (no tronco),
 * cada um no seu tempo. Por baixo continua a sala inteira: a beirada que se mexe mostra a própria
 * copa atrás, como folhas mexendo. Só `transform` (o navegador compõe; não pesa no iPhone).
 */
const pieces = new WeakMap();

/** Os pedaços de `img`: { canvas, x, y, w, h } em px da imagem da sala (os vizinhos a 3 px juntam). */
export function swayPieces(img) {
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
    const R = 3;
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
      // (os farelos de poucos pixels ficam parados na sala)
      if (n < 40) continue;
      const w = x1 - x0 + 1;
      const h = y1 - y0 + 1;
      const pc = document.createElement('canvas');
      pc.width = w;
      pc.height = h;
      pc.getContext('2d')?.drawImage(c, x0, y0, w, h, 0, 0, w, h);
      out.push({ canvas: pc, x: x0, y: y0, w, h });
    }
  } catch {
    /* sem canvas (os testes): nada balança */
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

/**
 * Põe os pedaços que balançam em `host` (por cima da sala), na mesma escala da sala desenhada: o
 * recorte começa em `x0` da imagem, `sx` e `sy` px de tela por px da imagem. Devolve o desligar.
 */
/** As salas em que o que balança fica preso em cima (as bandeirinhas no barbante, a lona da barraca). */
const HUNG = new Set(['landarraial', 'landfeira']);

export function mountSway(host, img, x0, vis, sx, sy, scene = '') {
  const hung = HUNG.has(scene);
  const els = [];
  const anims = [];
  if (!host || !img) return () => {};
  const still = calm();
  swayPieces(img).forEach((p, i) => {
    if (p.x + p.w < x0 || p.x > x0 + vis) return;
    const el = p.canvas.cloneNode(false);
    el.getContext('2d')?.drawImage(p.canvas, 0, 0);
    el.className = 'room-sway';
    Object.assign(el.style, {
      left: `${(p.x - x0) * sx}px`,
      top: `${p.y * sy}px`,
      width: `${p.w * sx}px`,
      height: `${p.h * sy}px`,
      // preso embaixo, no meio (o tronco); ou em cima (o barbante, a armação da lona)
      transformOrigin: hung ? '50% 0%' : '50% 100%',
    });
    host.appendChild(el);
    els.push(el);
    if (still || typeof el.animate !== 'function') return;
    // as copas altas balançam mais; as lonas e bandeirinhas (largas e baixas) tremulam mais rápido
    const wide = hung || p.w > p.h * 2.2;
    const a = hung ? 2.2 : wide ? 0.5 : Math.min(1.3, 0.5 + p.h / 160);
    anims.push(
      el.animate(
        [
          { transform: `skewX(${-a}deg)` },
          { transform: `skewX(${a * 0.35}deg)`, offset: 0.55 },
          { transform: `skewX(${a}deg)` },
        ],
        { duration: (wide ? 2600 : 4600) + (i % 4) * 700, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out', delay: -i * 1100 },
      ),
    );
  });
  return () => {
    for (const a of anims) a.cancel();
    for (const el of els) el.remove();
  };
}
