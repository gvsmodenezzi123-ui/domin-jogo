import { useEffect, useRef } from 'react';
import { sound } from '../engine/audioSynth.js';
import { haptic } from '../engine/progress.js';
import { HD_H, loadRoomHD, roomCrop } from './art/roomHD.js';
import { prefersReducedMotion } from './motion.js';

/** Os tempos da cena (ms): a sala racha, estoura no `swap` e os cacos caem até o `end`. */
export const SHIFT = Object.freeze({ swap: 1500, title: [1900, 3600], end: 3900 });

/** Sorteio fixo (a mesma rachadura toda vez). */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** As rachaduras: galhos que saem de `o` e se abrem pela tela (cada um com a hora em que nasce). */
function cracksOf(w, h, o, r) {
  const out = [];
  const grow = (x, y, ang, len, born, depth) => {
    const pts = [[x, y]];
    let a = ang;
    let px = x;
    let py = y;
    const steps = 6 + Math.floor(r() * 5);
    for (let i = 0; i < steps; i += 1) {
      a += (r() - 0.5) * 0.9;
      px += Math.cos(a) * (len / steps);
      py += Math.sin(a) * (len / steps);
      pts.push([px, py]);
      if (depth < 3 && r() < 0.22) grow(px, py, a + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.6), len * 0.55, born + (i / steps) * 420, depth + 1);
    }
    out.push({ pts, born, width: Math.max(1, 3.2 - depth) });
  };
  const n = 9;
  for (let k = 0; k < n; k += 1) grow(o[0], o[1], (k / n) * Math.PI * 2 + r() * 0.5, Math.hypot(w, h) * (0.45 + r() * 0.3), k * 70, 0);
  return out;
}

/** Os cacos: as células de Voronoi da tela (o polígono de cada uma, cortado pelos vizinhos). */
function shardsOf(w, h, o, r) {
  const seeds = [o];
  for (let i = 0; i < 18; i += 1) seeds.push([r() * w, r() * h]);
  return seeds.map(([sx, sy], i) => {
    let poly = [
      [0, 0],
      [w, 0],
      [w, h],
      [0, h],
    ];
    seeds.forEach(([tx, ty], j) => {
      if (i === j) return;
      // o lado do bissetor que fica com a semente i
      const nx = tx - sx;
      const ny = ty - sy;
      const c = (tx * tx + ty * ty - sx * sx - sy * sy) / 2;
      const inside = ([x, y]) => x * nx + y * ny <= c;
      const next = [];
      poly.forEach((p, k) => {
        const q = poly[(k + 1) % poly.length];
        const pi = inside(p);
        const qi = inside(q);
        if (pi) next.push(p);
        if (pi !== qi) {
          const dp = p[0] * nx + p[1] * ny - c;
          const dq = q[0] * nx + q[1] * ny - c;
          const t = dp / (dp - dq);
          next.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
        }
      });
      poly = next;
    });
    const cx = poly.reduce((a, p) => a + p[0], 0) / Math.max(1, poly.length);
    const cy = poly.reduce((a, p) => a + p[1], 0) / Math.max(1, poly.length);
    // cada caco cai do seu jeito: para longe do centro, girando
    return { poly, cx, cy, vx: (cx - o[0]) * (0.25 + r() * 0.3), vy: -60 - r() * 140, spin: (r() - 0.5) * 3, delay: r() * 160 };
  });
}

function sounds() {
  const at = [];
  const add = (ms, fn) => at.push([ms, fn]);
  add(0, () => {
    sound.playDeepBassDrop?.();
    haptic([30]);
  });
  [150, 520, 880, 1180].forEach((ms, i) =>
    add(ms, () => {
      sound.playGlassCreak?.(i);
      haptic([10]);
    }),
  );
  add(SHIFT.swap, () => {
    sound.playThunder?.();
    sound.playAbyssOpen?.();
    haptic([120, 40, 160]);
  });
  for (let i = 0; i < 4; i += 1) add(SHIFT.swap + 30 + i * 110, () => sound.playGlassShatter?.(i));
  add(SHIFT.title[0], () => sound.playDonoEyes?.());
  return at;
}

/**
 * Versão 1.0.2: o Dono da Noite chega à metade dos corações (Peças Pretas e Modo Inferno) e mostra
 * a forma verdadeira. A sala racha a partir da cabeça dele, a tela treme, tudo estoura num clarão
 * (`onSwap`: aí o App troca a sala pelo inferno, o Dono pelo demônio e a trilha) e os cacos da sala
 * velha caem, mostrando o inferno por trás. Tocar não pula (é curta); com "menos movimento", troca
 * na hora.
 */
export default function DemonShift({ onSwap, onDone }) {
  const canvasRef = useRef(null);
  const titleRef = useRef(null);
  const flashRef = useRef(null);

  useEffect(() => {
    let alive = true;
    let raf = 0;
    const timers = [];
    let swapped = false;
    const swap = () => {
      if (swapped) return;
      swapped = true;
      onSwap();
    };
    const root = document.getElementById('root');
    const cleanup = () => {
      if (root) root.style.translate = '';
    };
    if (prefersReducedMotion()) {
      swap();
      timers.push(setTimeout(onDone, 0));
      return () => timers.forEach(clearTimeout);
    }
    const canvas = canvasRef.current;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const g = canvas.getContext('2d');
    g.scale(dpr, dpr);
    // a origem: a cabeça do Dono (ou o alto do meio da tela)
    const bust = document.querySelector('.seat-bust')?.getBoundingClientRect();
    const o = bust && bust.width ? [bust.left + bust.width / 2, bust.top + bust.height * 0.3] : [w / 2, h * 0.3];
    const r = rng(1919);
    const cracks = cracksOf(w, h, o, r);
    const shards = shardsOf(w, h, o, r);
    // a sala velha, do jeito que o fundo mostra (para os cacos)
    let old = null;
    const backdrop = document.querySelector('.boteco-backdrop[data-scene="landnoite"]');
    loadRoomHD('landnoite').then((img) => {
      if (!alive || !img || !backdrop) return;
      const box = backdrop.getBoundingClientRect();
      const [x0, vis] = roomCrop(box.width, box.height);
      const c = document.createElement('canvas');
      c.width = Math.round(w);
      c.height = Math.round(h);
      const cg = c.getContext('2d');
      cg.imageSmoothingEnabled = false;
      cg.fillStyle = '#0a0406';
      cg.fillRect(0, 0, w, h);
      cg.drawImage(img, x0, 0, vis, HD_H, box.left, box.top, box.width, box.height);
      old = c;
    });

    const drawCracks = (ms, alpha) => {
      g.lineCap = 'round';
      g.lineJoin = 'round';
      for (const c of cracks) {
        const k = Math.max(0, Math.min(1, (ms - c.born) / 520));
        if (k <= 0) continue;
        const n = Math.max(2, Math.ceil(c.pts.length * k));
        const path = () => {
          g.beginPath();
          c.pts.slice(0, n).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        };
        path();
        g.strokeStyle = `rgba(255, 90, 20, ${0.35 * alpha})`;
        g.lineWidth = c.width * 4;
        g.stroke();
        path();
        g.strokeStyle = `rgba(255, 210, 120, ${alpha})`;
        g.lineWidth = c.width;
        g.stroke();
      }
    };

    const frame = (ms) => {
      g.clearRect(0, 0, w, h);
      // o tremor: cresce até o estouro e vai sumindo
      const quake = ms < SHIFT.swap ? (ms / SHIFT.swap) * 5 : Math.max(0, 9 * (1 - (ms - SHIFT.swap) / 900));
      if (root) root.style.translate = quake > 0.3 ? `${Math.round(Math.sin(ms / 23) * quake)}px ${Math.round(Math.cos(ms / 31) * quake)}px` : '';
      if (ms < SHIFT.swap) {
        // a sala escurece em vermelho e racha
        g.fillStyle = `rgba(60, 0, 0, ${(ms / SHIFT.swap) * 0.35})`;
        g.fillRect(0, 0, w, h);
        drawCracks(ms, 1);
      } else {
        swap();
        const t = (ms - SHIFT.swap) / 1000;
        for (const s of shards) {
          const tt = Math.max(0, t - s.delay / 1000);
          const dx = s.vx * tt;
          const dy = s.vy * tt + 0.5 * 1500 * tt * tt;
          if (s.cy + dy > h + 200) continue;
          g.save();
          g.translate(s.cx + dx, s.cy + dy);
          g.rotate(s.spin * tt);
          g.scale(1 - Math.min(0.3, tt * 0.25), 1 - Math.min(0.3, tt * 0.25));
          g.translate(-s.cx, -s.cy);
          g.beginPath();
          s.poly.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
          g.closePath();
          g.save();
          g.clip();
          if (old) g.drawImage(old, 0, 0, w, h);
          else {
            g.fillStyle = '#140810';
            g.fillRect(0, 0, w, h);
          }
          g.fillStyle = `rgba(60, 0, 0, 0.35)`;
          g.fillRect(0, 0, w, h);
          g.restore();
          g.strokeStyle = 'rgba(255, 150, 50, 0.95)';
          g.lineWidth = 2;
          g.stroke();
          g.restore();
        }
      }
      // o clarão do estouro
      const f = ms < SHIFT.swap - 120 ? 0 : ms < SHIFT.swap ? (ms - (SHIFT.swap - 120)) / 120 : Math.max(0, 1 - (ms - SHIFT.swap) / 420);
      if (flashRef.current) flashRef.current.style.opacity = String(Math.round(f * 20) / 20);
      // o título
      const [ta, tb] = SHIFT.title;
      const tv = ms < ta ? 0 : ms < ta + 250 ? (ms - ta) / 250 : ms < tb - 300 ? 1 : Math.max(0, (tb - ms) / 300);
      if (titleRef.current) titleRef.current.style.opacity = String(Math.round(tv * 20) / 20);
    };

    if (globalThis.__HOLD_SHIFT) {
      // para filmar: o tempo vem de fora
      globalThis.__shift = { frame };
      frame(0);
      return () => {
        alive = false;
        cleanup();
      };
    }
    const start = performance.now();
    sounds().forEach(([ms, fn]) => timers.push(setTimeout(fn, ms)));
    timers.push(setTimeout(() => {
      cleanup();
      onDone();
    }, SHIFT.end));
    const tick = () => {
      frame(Math.min(SHIFT.end, performance.now() - start));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      swap();
      cleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="demon-shift" aria-live="assertive">
      <canvas ref={canvasRef} className="demon-shift-canvas" aria-hidden="true" />
      <div ref={flashRef} className="demon-shift-flash" aria-hidden="true" />
      <div ref={titleRef} className="demon-shift-title font-pixel">
        <span className="demon-shift-kicker">O DONO DA NOITE</span>
        <span className="demon-shift-name">FORMA VERDADEIRA</span>
      </div>
    </div>
  );
}
