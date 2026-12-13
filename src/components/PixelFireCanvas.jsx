import { memo, useEffect, useRef } from 'react';
import { prefersReducedMotion } from './motion.js';
import { FIRE_H, FIRE_W, createFire } from './pixelFire.js';

/**
 * Versão 1.1 (pacote de gameplay, frente SEQUÊNCIA): o fogo em pixel art da sequência de
 * múltiplos de 5. Um "fire buffer" à moda do Doom num canvas pequeno (48x36), desenhado a 30
 * quadros por segundo e escalado com image-rendering: pixelated. Sem filtro nem desfoque.
 *
 *  tier 2:   fogo laranja/dourado (núcleo #fff7cc, meio #ffaa00, topo #d93800)
 *  tier 3-6: chama azul (núcleo #ffffff, ciano #4deeea, azul elétrico #0077ff, base #002b80),
 *            mais alta a cada degrau; 5x e 6x com faíscas elétricas
 *  tier 7+:  chama dourada/branca com as bordas prismáticas
 *
 * O motor (paletas, faíscas, prisma) fica em pixelFire.js.
 * Para quando a aba some ou o canvas sai da tela; com movimento reduzido, fica num quadro só.
 */

const FRAME_MS = 1000 / 30;

function PixelFireCanvas({ tier, scale = 2, className = '' }) {
  const canvasRef = useRef(null);
  const fireRef = useRef(null);
  if (!fireRef.current) fireRef.current = createFire();
  const fire = fireRef.current;
  fire.setTier(tier);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext?.('2d');
    if (!ctx) return undefined;
    const image = ctx.createImageData(FIRE_W, FIRE_H);
    const pixels = new Uint32Array(image.data.buffer);
    const draw = () => {
      fire.paint(pixels);
      ctx.putImageData(image, 0, 0);
    };
    // pega fogo de uma vez (não começa do zero quando aparece)
    for (let i = 0; i < 40; i += 1) fire.step();
    draw();
    if (prefersReducedMotion()) return undefined;

    let raf = 0;
    let last = 0;
    let onScreen = true;
    const loop = (now) => {
      raf = 0;
      if (now - last >= FRAME_MS) {
        // depois de uma pausa longa não tenta recuperar os quadros perdidos
        last = now - last > FRAME_MS * 4 ? now : last + FRAME_MS;
        fire.step();
        draw();
      }
      schedule();
    };
    const schedule = () => {
      if (!raf && onScreen && !document.hidden) raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };
    const onVisibility = () => (document.hidden ? stop() : schedule());
    document.addEventListener('visibilitychange', onVisibility);
    let io = null;
    if (typeof IntersectionObserver === 'function') {
      io = new IntersectionObserver((entries) => {
        onScreen = entries.some((e) => e.isIntersecting);
        if (onScreen) schedule();
        else stop();
      });
      io.observe(canvas);
    }
    schedule();
    return () => {
      stop();
      io?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [fire]);

  return (
    <canvas
      ref={canvasRef}
      width={FIRE_W}
      height={FIRE_H}
      className={`pixel-fire ${className}`}
      style={{ width: FIRE_W * scale, height: FIRE_H * scale }}
      aria-hidden="true"
    />
  );
}

export default memo(PixelFireCanvas);
