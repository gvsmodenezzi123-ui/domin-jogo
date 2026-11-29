import { useEffect, useRef, useState } from 'react';
import { sound } from '../engine/audioSynth.js';
import { haptic } from '../engine/progress.js';
import { castFront } from './art/castHD.js';
import { OUTRO_MS, T, createOutroRenderer, spriteFromBoard } from './donoOutroPixel.js';
import { prefersReducedMotion } from './motion.js';

/** Os sons da cena, no tempo do desenho (donoOutroPixel.js). */
function cues() {
  const at = [];
  const add = (ms, fn) => at.push([ms, fn]);
  add(250, () => sound.playHeartbeat?.());
  [1150, 1600, 1950, 2250].forEach((ms, i) => add(ms, () => sound.playGlassCreak?.(i)));
  for (let i = 0; i < 6; i += 1) {
    const ms = T.shatter + i * T.shatterGap;
    add(ms, () => {
      sound.playGlassShatter?.(i);
      haptic([12]);
    });
    if (i % 2 === 0) add(ms + 180, () => sound.playSoulRelease?.(i));
  }
  add(T.open[0], () => {
    sound.playRuneIgnite?.(8, 0.05);
    sound.playAbyssOpen?.();
    haptic([40, 40, 80]);
  });
  add(T.sink[0], () => {
    sound.playThunder?.();
    sound.playDonoFall?.();
    haptic([120, 60, 200]);
  });
  add(T.close[1], () => {
    sound.playAbyssShut?.();
    haptic([60]);
  });
  add(T.free[0] + 400, () => sound.playDawnChime?.());
  return at;
}

/**
 * Versão 4.0: a vitória sobre o Dono da Noite (o chefe secreto). Antes da lousa da vitória, a
 * cena em pixel art (donoOutroPixel.js): as almas presas nos frascos das prateleiras racham o
 * vidro, estouram os frascos, giram em volta dele, o chão abre num buraco de fogo e elas o
 * arrastam de volta para lá; o buraco fecha, as almas sobem livres e o sol nasce no boteco.
 * Tocar na tela pula para o fim. Com "menos movimento", não passa (vai direto à lousa).
 */
export default function DonoOutro({ onDone }) {
  const canvasRef = useRef(null);
  const doneRef = useRef(false);
  const [sprite, setSprite] = useState(undefined);

  // o busto do Dono em volume, ferido (sem ele em 1 s, segue com a silhueta)
  useEffect(() => {
    let alive = true;
    const give = setTimeout(() => alive && setSprite((s) => (s === undefined ? null : s)), 1000);
    import('./art/cast/donoDaNoite.js')
      .then((m) => alive && setSprite(spriteFromBoard(castFront(m.default, 'hurt', false))))
      .catch(() => alive && setSprite(null));
    return () => {
      alive = false;
      clearTimeout(give);
    };
  }, []);

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone();
  };

  useEffect(() => {
    if (prefersReducedMotion()) {
      finish();
      return undefined;
    }
    if (sprite === undefined) return undefined;
    const canvas = canvasRef.current;
    const r = createOutroRenderer(canvas, sprite);
    // para filmar: o tempo na mão (globalThis.__outroAt)
    if (globalThis.__HOLD_OUTRO) {
      globalThis.__outro = r;
      r.render(0);
      return undefined;
    }
    const start = performance.now();
    const timers = cues().map(([ms, fn]) => setTimeout(fn, ms));
    timers.push(setTimeout(finish, OUTRO_MS));
    let raf = 0;
    const tick = () => {
      r.render(Math.min(OUTRO_MS, performance.now() - start));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sprite]);

  return (
    <div className="dono-outro" role="dialog" aria-label="O Dono da Noite é arrastado de volta pelas almas. Toque para pular." onPointerDown={finish}>
      <canvas ref={canvasRef} className="dono-outro-canvas" aria-hidden="true" />
      <span className="dono-outro-skip font-pixel" aria-hidden="true">
        TOQUE PARA PULAR
      </span>
    </div>
  );
}
