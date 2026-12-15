import { useEffect, useRef } from 'react';
import { createFx, MAX_BURSTS } from './fx/fxShader.js';
import { liteGraphics } from './motion.js';
import { roomFx } from './art/landRooms.js';
import { hasRoomHD } from './art/roomHD.js';
import { prefersReducedMotion } from './motion.js';

/** Cada pedra aprimorada vira um número no shader (fx/fxShader.js). */
const KIND = { ouro: 1, rubi: 2, cristal: 3, chumbo: 4, fantasma: 5, ambar: 6, obsidiana: 7 };
const BURST_COLOR = { ouro: [1, 0.78, 0.3], rubi: [1, 0.15, 0.2], cristal: [0.5, 0.9, 1], chumbo: [0.6, 0.62, 0.8], fantasma: [0.6, 1, 0.85], ambar: [1, 0.6, 0.2], obsidiana: [0.62, 0.3, 1] };
/** 1 px da camada = 2 px de CSS (a grade da pintura da sala). */
const PX = 2;
/** 30 quadros por segundo bastam para o tremor da luz (e poupam bateria). */
const FRAME_MS = 1000 / 30;
/**
 * Versão 2.45.1: procurar pedra nova na mesa (o clarão) lê a posição de todas as pedras, o que
 * obriga o navegador a acertar o layout: basta fazer isso de tempos em tempos, não a cada quadro.
 */
const MEASURE_MS = 120;

const enhOf = (el) => {
  for (const name of el.classList) if (name.startsWith('tile-enh-') && KIND[name.slice(9)]) return name.slice(9);
  return null;
};

/**
 * Versão 2.13: a luz viva da mesa, num shader (WebGL) por cima da sala, da mesa e das pedras,
 * somada à tela: as fontes de luz da sala piscando e tremendo, a fumaça e a poeira no facho, o
 * luar, a persiana, a aura das pedras aprimoradas (na mesa e na sua mão) e o clarão de cada pedra
 * que cai. Sem WebGL, não aparece (o jogo fica como era). Com animações reduzidas, a luz para.
 */
/** As luzes da sala sem as `n` primeiras dos corações (as de tipo 5, da esquerda para a direita). */
function heartLightsOff(lights, n) {
  let k = 0;
  return lights.filter((l) => l.kind !== 5 || (k += 1) > n);
}

export default function FxLayer({ scene, candles = false, rootRef }) {
  const ref = useRef(null);
  useEffect(() => {
    // versão 1.1.1: gráficos leves (Android): sem a luz do shader (o canvas fica escondido no CSS)
    if (liteGraphics()) return undefined;
    const canvas = ref.current;
    const root = rootRef?.current;
    if (!canvas || !root) return undefined;
    const fx = createFx(canvas);
    if (!fx) {
      canvas.style.display = 'none';
      return undefined;
    }
    let raf = 0;
    let last = 0;
    let size = { w: 0, h: 0, cssW: 0, cssH: 0 };
    let room = null;
    let tiles = [];
    let seen = null;
    let measured = -Infinity;
    const bursts = [];
    const start = performance.now();
    const reduced = () => prefersReducedMotion() || document.documentElement.classList.contains('reduce-motion') || Boolean(root.closest('.reduce-motion'));

    const resize = () => {
      const box = root.getBoundingClientRect();
      const w = Math.max(8, Math.ceil(box.width / PX));
      const h = Math.max(8, Math.ceil(box.height / PX));
      if (w === size.w && h === size.h) return;
      size = { w, h, cssW: box.width, cssH: box.height };
      canvas.width = w;
      canvas.height = h;
      // versão 4.1: nas salas em volume, as luzes presas no meio, como a imagem delas
      room = roomFx(scene, w, h, { candles, hd: hasRoomHD(scene) });
    };

    // as pedras aprimoradas (na mesa e na mão) e as pedras novas na mesa (o clarão)
    // versão 1.1.1: a caixa da sala só é lida quando aparece pedra nova (ler a cada 120 ms
    // forçava o layout da tela inteira no meio das animações da partida)
    const measure = (now) => {
      let box = null;
      let kx = 1;
      let ky = 1;
      // versão 2.15.2: o brilho das aprimoradas saiu daqui (o shader não fica na grade de pixels
      // da pedra); agora é pintado quadro a quadro na própria pedra (art/tileFx.js)
      const list = [];
      tiles = list;
      const ids = new Set();
      for (const el of root.querySelectorAll('.board-world [data-tile-id]')) {
        if (el.style.visibility === 'hidden') continue;
        const id = el.getAttribute('data-tile-id');
        ids.add(id);
        if (seen && !seen.has(id)) {
          if (!box) {
            box = root.getBoundingClientRect();
            kx = size.w / Math.max(1, box.width);
            ky = size.h / Math.max(1, box.height);
          }
          const face = el.querySelector('.domino-face');
          const r = (face ?? el).getBoundingClientRect();
          const enh = face ? enhOf(face.querySelector('.tile-enh') ?? face) : null;
          bursts.push({
            x: (r.left + r.width / 2 - box.left) * kx,
            y: (r.top + r.height / 2 - box.top) * ky,
            t0: now,
            // versão 2.29: aprimorada leva +2 no tamanho (o shader separa: comum discreta, aprimorada com a cor dela)
            k: (face?.classList.contains('tile-crosswise') ? 1.35 : 1) + (enh ? 2 : 0),
            c: enh ? BURST_COLOR[enh] : [1, 0.86, 0.62],
          });
          if (bursts.length > MAX_BURSTS) bursts.shift();
        }
      }
      seen = ids;
    };

    const draw = (now) => {
      const motion = reduced() ? 0 : 1;
      const time = motion ? (now - start) / 1000 : 0;
      for (let i = bursts.length - 1; i >= 0; i -= 1) if ((now - bursts[i].t0) / 1000 > 0.9) bursts.splice(i, 1);
      fx.draw({
        w: size.w,
        h: size.h,
        time,
        unit: size.h / 195,
        motion,
        // versão 4.0: na queda do Dono, a luz dos corações que já saíram das redomas apaga
        lights: globalThis.__buxHeartsOut ? heartLightsOff(room.lights, globalThis.__buxHeartsOut) : room.lights,
        tiles,
        bursts: motion ? bursts.map((B) => ({ ...B, age: (now - B.t0) / 1000 })) : [],
        haze: room.haze,
        hazeBand: room.hazeBand,
        moon: room.moon,
        stripe: room.stripe,
        sun: room.sun,
        glint: room.glint,
        glintMask: room.glintMask,
        dapple: room.dapple,
      });
    };

    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      // (versão 2.45.2: nem durante a tela quebrando, que esconde a mesa de verdade)
      if (document.visibilityState === 'hidden' || document.documentElement.classList.contains('death-on')) return;
      // com animações reduzidas, a luz fica parada: só redesenha devagar (pedras novas, tela)
      if (reduced() && !tiles.length && now - last < 400) return;
      // com pedra aprimorada na tela, a aura segue a pedra a cada quadro (60 por segundo);
      // sem ela, a luz da sala basta a 30
      if (!tiles.length && !bursts.length && now - last < FRAME_MS) return;
      last = now;
      if (now - measured >= MEASURE_MS) {
        measured = now;
        // versão 1.1.1: o tamanho só é relido quando a sala muda de tamanho (ResizeObserver)
        if (dirty) {
          dirty = false;
          resize();
        }
        measure(now);
      }
      draw(now);
    };
    let dirty = true;
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => (dirty = true)) : null;
    ro?.observe(root);
    const onResize = () => (dirty = true);
    if (!ro) window.addEventListener('resize', onResize);
    raf = requestAnimationFrame(loop);
    // versão 2.35.2: a tela quebrando copia este canvas; o WebGL só guarda o desenho até o fim
    // do quadro, então quem copia pede um redesenho na hora e copia em seguida
    canvas.fxRedraw = () => {
      if (size.w) draw(performance.now());
    };
    const onLost = (e) => {
      e.preventDefault();
      cancelAnimationFrame(raf);
      canvas.style.display = 'none';
    };
    canvas.addEventListener('webglcontextlost', onLost);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener('resize', onResize);
      canvas.fxRedraw = null;
      canvas.removeEventListener('webglcontextlost', onLost);
      fx.dispose();
    };
  }, [scene, candles, rootRef]);
  // trocar de sala troca o canvas (o contexto do anterior é liberado ao sair)
  return <canvas key={`${scene}-${candles ? 'velas' : 'luz'}`} ref={ref} aria-hidden="true" className="fx-layer pointer-events-none absolute inset-0" />;
}
