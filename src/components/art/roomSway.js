/**
 * Versão 4.1: o vento nas salas em volume. A sala vem renderizada SEM o que mexe (o muro e o céu de
 * trás aparecem no lugar) e as peças soltas vêm em três camadas (art/rooms/*.js): `top`, presas em
 * cima (as bandeirinhas no barbante, a roupa no varal, a lona da barraca, a rede), que balançam como
 * pêndulo; `bottom`, presas embaixo (as copas no tronco, as palmas no coqueiro, as plantas no vaso),
 * que vão e vêm com o vento; `swing`, penduradas no teto (a lâmpada, o lampião), em pêndulo lento;
 * `flame`, o fogo, que tremula; e `glow`, o neon, a TV e a lâmpada, que piscam no lugar. Cada pedaço (cada bandeirinha, cada
 * camisa, cada árvore) mexe sozinho, no seu tempo. Só `transform` (o navegador compõe: 60 FPS no
 * iPhone); com animações reduzidas, tudo fica parado no lugar.
 */
import { FIRE_FRAMES, FIRE_MS, paintFireStrip } from './fireArt.js';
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
    // (só a opção do jogo para: o vento nas salas é parte do cenário)
    return document.documentElement.classList.contains('reduce-motion');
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
  if (kind === 'glow') {
    // o neon, a TV, a lâmpada fluorescente: a luz mais acesa por cima, piscando do jeito dela
    // (versão 4.1: TV é a tela no formato de TV; antes todo brilho grande piscava como TV: o
    // luminoso do boteco, a placa de SAÍDA, os LANCHES e as luminárias da rodoviária e até o abajur
    // do bicho chiavam sem parar; agora a placa comprida pisca como neon e a cúpula alta respira)
    const ratio = p.w / Math.max(1, p.h);
    const tv = p.w > 24 && p.h > 16 && ratio > 1.05 && ratio < 1.9;
    if (!tv && p.w > 24 && ratio <= 1.05) {
      return { origin: '50% 50%', frames: [{ opacity: 0.72 }, { opacity: 0.95, offset: 0.55 }, { opacity: 0.82 }], ms: 2800 + r * 1600 };
    }
    return {
      origin: '50% 50%',
      frames: tv
        ? [{ opacity: 0.15 }, { opacity: 0.7, offset: 0.2 }, { opacity: 0.3, offset: 0.35 }, { opacity: 0.85, offset: 0.55 }, { opacity: 0.2, offset: 0.75 }, { opacity: 0.6 }]
        : // (versão 4.1: a volta termina onde começa; antes acabava em 0,55 e pulava para 0,85 a cada volta)
          [{ opacity: 0.85 }, { opacity: 0.85, offset: 0.7 }, { opacity: 0.1, offset: 0.72 }, { opacity: 0.9, offset: 0.75 }, { opacity: 0.2, offset: 0.78 }, { opacity: 0.8, offset: 0.82 }, { opacity: 0.6, offset: 0.92 }, { opacity: 0.85 }],
      ms: tv ? 900 + r * 500 : 2600 + r * 2600,
      linear: true,
    };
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
 * flame } (as imagens; uma imagem só vale como `bottom`). `dev` (versão 4.1, art/roomHD.js
 * roomScale): a escala inteira em que a sala foi desenhada; as peças vão na mesma, para a borda
 * delas casar com a sala embaixo. Devolve o desligar.
 */
export function mountSway(host, layers, x0, vis, sx, sy, dev = null) {
  const els = [];
  const anims = [];
  if (!host || !layers) return () => {};
  const L = typeof layers.width === 'number' ? { bottom: layers } : layers;
  const still = calm();
  const k = L.scale || 1;
  // quantos pixels do canvas por pixel da camada (inteiro: a camada vem em k×, a sala em dev.n×)
  const f = dev ? Math.max(1, Math.round(dev.n / k)) : 1;
  const soft = Boolean(dev && !dev.exact);
  const sharpen = (el, src, w, h) => {
    el.width = w * f;
    el.height = h * f;
    const g = el.getContext('2d');
    if (g) {
      g.imageSmoothingEnabled = false;
      g.drawImage(src, 0, 0, w, h, 0, 0, w * f, h * f);
    }
    if (soft) el.style.imageRendering = 'auto';
  };
  for (const kind of ['bottom', 'top', 'swing', 'flame', 'glow']) {
    const img = L[kind];
    if (!img) continue;
    swayPieces(img, (kind === 'top' ? 1 : kind === 'swing' ? 3 : 2) * k).forEach((q, i) => {
      // as medidas em px da sala (a camada pode vir em 2×: o canvas fica com os pixels dela)
      const p = k === 1 ? q : { ...q, x: q.x / k, y: q.y / k, w: q.w / k, h: q.h / k, n: q.n / (k * k) };
      if (p.x + p.w < x0 || p.x > x0 + vis || p.n < 6) return;
      const el = document.createElement('canvas');
      sharpen(el, q.canvas, q.w, q.h);
      el.className = `room-sway is-${kind}`;
      const m = motionOf(kind, p);
      Object.assign(el.style, { left: `${(p.x - x0) * sx}px`, top: `${p.y * sy}px`, width: `${p.w * sx}px`, height: `${p.h * sy}px`, transformOrigin: m.origin });
      host.appendChild(el);
      els.push(el);
      if (still || typeof el.animate !== 'function') return;
      anims.push(el.animate(m.frames, { duration: m.ms, iterations: Infinity, direction: m.linear ? 'normal' : 'alternate', easing: m.linear ? 'linear' : 'ease-in-out', delay: -((i * 977) % m.ms) }));
    });
  }
  // versão 4.1: `fire`, as fogueiras vivas (art/fireArt.js): [{ x, y, w, h }] em px da sala (x, y:
  // o pé do fogo, no meio); a tira passa em degraus e a luz em volta tremula junto
  const dpr = typeof window !== 'undefined' && window.devicePixelRatio > 0 ? window.devicePixelRatio : 1;
  const snap = (v) => Math.round(v * dpr) / dpr;
  for (const [i, fire] of (L.fire ?? []).entries()) {
    if (fire.x + fire.w < x0 || fire.x - fire.w > x0 + vis) continue;
    const glow = document.createElement('span');
    glow.className = 'room-fire-glow';
    const gr = (fire.fw ?? fire.w) * 1.6;
    Object.assign(glow.style, { left: `${(fire.x - gr - x0) * sx}px`, top: `${(fire.y - (fire.fh ?? fire.h) * 0.55 - gr) * sy}px`, width: `${gr * 2 * sx}px`, height: `${gr * 2 * sy}px` });
    host.appendChild(glow);
    els.push(glow);
    const box = document.createElement('div');
    box.className = 'room-fire';
    // versão 4.1: o quadro do fogo com largura inteira em pixels do aparelho: cada degrau da tira
    // anda um número inteiro de pixels e o desenho de um quadro não treme em relação ao outro
    const fwc = Math.max(1 / dpr, snap(fire.w * sx));
    const fhc = Math.max(1 / dpr, snap(fire.h * sy));
    Object.assign(box.style, { left: `${snap((fire.x - fire.w / 2 - x0) * sx)}px`, top: `${snap((fire.y - fire.h) * sy)}px`, width: `${fwc}px`, height: `${fhc}px` });
    const strip = paintFireStrip(fire.w, fire.h, i + 1, { w: fire.fw, h: fire.fh });
    const el = document.createElement('canvas');
    el.width = strip.w;
    el.height = strip.h;
    el.getContext('2d')?.putImageData(new ImageData(strip.data, strip.w, strip.h), 0, 0);
    Object.assign(el.style, { width: `${FIRE_FRAMES * fwc}px`, height: `${fhc}px` });
    box.appendChild(el);
    host.appendChild(box);
    els.push(box);
    if (still || typeof el.animate !== 'function') continue;
    anims.push(el.animate([{ transform: 'translateX(0)' }, { transform: `translateX(-${FIRE_FRAMES * fwc}px)` }], { duration: FIRE_FRAMES * FIRE_MS, iterations: Infinity, easing: `steps(${FIRE_FRAMES}, end)` }));
    anims.push(glow.animate([{ opacity: 0.75, transform: 'scale(1)' }, { opacity: 1, transform: 'scale(1.04)', offset: 0.18 }, { opacity: 0.7, transform: 'scale(0.98)', offset: 0.35 }, { opacity: 0.95, transform: 'scale(1.03)', offset: 0.6 }, { opacity: 0.8, transform: 'scale(1)', offset: 0.8 }, { opacity: 0.9, transform: 'scale(1.02)' }], { duration: 1300, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' }));
  }
  // versão 4.1: `pulse`, a luz que respira (o halo da lâmpada e a poça de luz no chão): a camada
  // inteira, somada por cima, ficando mais e menos acesa
  if (L.pulse) {
    const el = document.createElement('canvas');
    el.width = Math.round(vis * k);
    el.height = L.pulse.height;
    const g = el.getContext('2d');
    if (g) {
      g.imageSmoothingEnabled = false;
      g.drawImage(L.pulse, Math.round(x0 * k), 0, el.width, el.height, 0, 0, el.width, el.height);
    }
    el.className = 'room-sway is-pulse';
    Object.assign(el.style, { left: '0px', top: '0px', width: `${vis * sx}px`, height: `${(L.pulse.height / k) * sy}px`, mixBlendMode: 'screen' });
    host.appendChild(el);
    els.push(el);
    if (!still && typeof el.animate === 'function') {
      anims.push(el.animate([{ opacity: 0.55 }, { opacity: 0.95, offset: 0.45 }, { opacity: 0.7, offset: 0.6 }, { opacity: 1 }], { duration: 4200, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' }));
    }
  }
  return () => {
    for (const a of anims) a.cancel();
    for (const el of els) el.remove();
  };
}

/** Versão 4.1: decodifica as camadas de um módulo de sala ou de tela ({ top, bottom, flame, swing, glow }). */
export function decodeSwayLayers(m) {
  const keys = { top: 'swayTop', bottom: 'swayBottom', flame: 'swayFlame', swing: 'swaySwing', glow: 'swayGlow', pulse: 'swayPulse' };
  if (typeof Image === 'undefined' || !Object.values(keys).some((k) => m[k])) return Promise.resolve(null);
  const one = (url) =>
    new Promise((ok) => {
      if (!url) {
        ok(null);
        return;
      }
      const img = new Image();
      img.onload = () => ok(img);
      img.onerror = () => ok(null);
      img.src = url;
    });
  // versão 4.1: `swayScale` (a sala desenhada em 2×: as camadas vêm no tamanho da imagem dela)
  return Promise.all(Object.values(keys).map((k) => one(m[k]))).then((imgs) => ({ ...Object.fromEntries(Object.keys(keys).map((k, i) => [k, imgs[i]])), scale: m.swayScale ?? 1, fire: m.swayFire ?? null }));
}
