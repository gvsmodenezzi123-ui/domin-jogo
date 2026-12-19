import { useEffect, useRef } from 'react';
import { sound } from '../engine/audioSynth.js';
import { haptic } from '../engine/progress.js';
import { HD_H, HD_W, loadRoomHD, roomCrop } from './art/roomHD.js';
import { OUTRO_MS, T, createOutroOverlay, heartsOutAt } from './donoOutroPixel.js';
import { prefersReducedMotion } from './motion.js';

/** Os sons da cena, no tempo do desenho (donoOutroPixel.js). */
function cues() {
  const at = [];
  const add = (ms, fn) => at.push([ms, fn]);
  add(200, () => sound.playHeartbeat?.());
  add(1300, () => sound.playHeartbeat?.());
  [1100, 1550, 1900, 2200].forEach((ms, i) => add(ms, () => sound.playGlassCreak?.(i)));
  for (let i = 0; i < 5; i += 1) {
    const ms = T.shatter + i * T.shatterGap;
    add(ms, () => {
      sound.playGlassShatter?.(i);
      haptic([12]);
    });
    if (i < 4) add(ms + 200, () => sound.playSoulRelease?.(i));
  }
  add(T.fire[0], () => {
    sound.playAbyssOpen?.();
    haptic([40, 40, 80]);
  });
  add(T.sink[0], () => {
    sound.playThunder?.();
    sound.playDonoFall?.();
    haptic([120, 60, 200]);
  });
  add(T.fire[1] - 300, () => {
    sound.playAbyssShut?.();
    haptic([60]);
  });
  add(T.free[0] + 300, () => sound.playDawnChime?.());
  for (let k = 0; k < 5; k += 1) add(T.clock + k * T.clockGap, () => sound.playClockTick?.(k));
  return at;
}

/** A caixa de um elemento em px da arte da sala (o fundo mostra a sala de `x0`, na escala `s`). */
const toRoom = (r, box, x0, s) => ({ x: (r.left - box.left) / s + x0, y: (r.top - box.top) / s, w: r.width / s, h: r.height / s });

/**
 * Versão 4.0: a vitória sobre o Dono da Noite (o chefe secreto), em cima da própria sala dele.
 * As redomas da prateleira (os corações das almas que ele tomou) racham e estouram; as almas saem,
 * atravessam a sala, agarram o Dono e o arrastam para baixo, atrás da mesa, para o fogo de onde ele
 * veio; depois saem livres pela janela, para a lua, e o relógio parado na meia-noite volta a andar.
 * O desenho é um canvas na grade da arte da sala (donoOutroPixel.js); o busto do Dono é o da mesa
 * mesmo (a gente só o faz descer). Tocar pula. Com "menos movimento", ou sem a sala na tela, não
 * passa (vai direto à lousa).
 */
export default function DonoOutro({ onDone }) {
  const canvasRef = useRef(null);
  const dimRef = useRef(null);
  const doneRef = useRef(false);
  const finishRef = useRef(() => {});

  useEffect(() => {
    let alive = true;
    let raf = 0;
    const timers = [];
    let bustEl = null;
    const restore = () => {
      if (bustEl) {
        bustEl.style.translate = '';
        bustEl.style.filter = '';
      }
      globalThis.__buxHeartsOut = 0;
    };
    const finish = () => {
      if (doneRef.current) return;
      doneRef.current = true;
      restore();
      onDone();
    };
    finishRef.current = finish;
    if (prefersReducedMotion()) {
      finish();
      return undefined;
    }
    // (versão 1.0.2: na forma verdadeira, a sala é a quebrada, o inferno: o mesmo desenho por baixo)
    const backdrop = document.querySelector('.boteco-backdrop[data-scene="landnoite"], .boteco-backdrop[data-scene="landinferno"]');
    bustEl = document.querySelector('.seat-bust');
    const clip = document.querySelector('.seat-bust-clip');
    if (!backdrop || !bustEl) {
      finish();
      return undefined;
    }
    loadRoomHD(backdrop?.dataset.scene === 'landinferno' ? 'landinferno' : 'landnoite').then((img) => {
      if (!alive) return;
      if (!img) {
        finish();
        return;
      }
      // a arte da sala inteira, para tirar a parede de trás das redomas
      const off = document.createElement('canvas');
      off.width = HD_W;
      off.height = HD_H;
      const og = off.getContext('2d');
      og.drawImage(img, 0, 0);
      const room = new Uint32Array(og.getImageData(0, 0, HD_W, HD_H).data.buffer);

      const box = backdrop.getBoundingClientRect();
      const [x0, vis] = roomCrop(box.width, box.height);
      const s = box.height / HD_H;
      const canvas = canvasRef.current;
      Object.assign(canvas.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
      const overlay = createOutroOverlay(canvas, room, x0, vis);
      const bust0 = toRoom(bustEl.getBoundingClientRect(), box, x0, s);
      const table = clip ? (clip.getBoundingClientRect().bottom - box.top) / s : bust0.y + bust0.h;
      // quanto ele desce até sumir de vez atrás da mesa (em px da arte)
      const drop = table - bust0.y + 6;

      const frame = (ms) => {
        // a descida: devagar no começo, tremendo, e depois de uma vez
        const k = Math.max(0, Math.min(1, (ms - T.sink[0]) / (T.sink[1] - T.sink[0])));
        const fall = k ** 2.4 * drop;
        const fear = Math.max(0, Math.min(1, (ms - T.shatter) / 3000));
        const shake = Math.round(Math.sin(ms / 29) * (fear * 1.2 + k * 2.6));
        // (`translate`, e não `transform`: o busto tem a animação de respirar no transform)
        // (o busto já usa `translate: -50% 0` para centrar; a descida soma nisso)
        bustEl = document.querySelector('.seat-bust') ?? bustEl;
        bustEl.style.translate = fall || shake ? `calc(-50% + ${shake * s}px) ${Math.round(fall) * s}px` : '';
        // a luz do fogo de baixo nele
        const heat = ms > T.fire[0] && ms < T.fire[1] ? 1 : 0;
        bustEl.style.filter = heat ? 'brightness(1.7) sepia(0.55) saturate(2) hue-rotate(-20deg)' : '';
        globalThis.__buxHeartsOut = heartsOutAt(ms);
        // a sala escurece no começo e clareia no fim
        const dimIn = Math.min(1, ms / T.dim[1]);
        const dimOut = Math.max(0, Math.min(1, (ms - T.light[0]) / (T.light[1] - T.light[0])));
        const dim = Math.round(dimIn * (1 - dimOut) * 0.42 * 20) / 20;
        if (dimRef.current) dimRef.current.style.opacity = String(dim);
        overlay.render(ms, { bust: { ...bust0, x: bust0.x + shake, y: bust0.y + fall }, table, dim });
      };

      if (globalThis.__HOLD_OUTRO) {
        globalThis.__outro = { frame };
        frame(0);
        return;
      }
      const start = performance.now();
      cues().forEach(([ms, fn]) => timers.push(setTimeout(fn, ms)));
      timers.push(setTimeout(finish, OUTRO_MS));
      const tick = () => {
        frame(Math.min(OUTRO_MS, performance.now() - start));
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      restore();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="dono-outro" role="dialog" aria-label="As almas arrastam o Dono da Noite de volta. Toque para pular." onPointerDown={() => finishRef.current()}>
      <div ref={dimRef} className="dono-outro-dim" aria-hidden="true" />
      <canvas ref={canvasRef} className="dono-outro-canvas" aria-hidden="true" />
      <span className="dono-outro-skip font-pixel" aria-hidden="true">
        TOQUE PARA PULAR
      </span>
    </div>
  );
}
