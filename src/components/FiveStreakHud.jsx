import { memo, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import PixelFireCanvas from './PixelFireCanvas.jsx';
import { prefersReducedMotion } from './motion.js';
import { chromaticSplit, goldFlash, onTileLanded, pulseTable, shakeTable, shockwave } from './streakFx.js';
import { sound } from '../engine/audioSynth.js';
import { streakTier } from '../engine/fiveStreak.js';
import { juice } from '../engine/juiceBus.js';
import { playEmberOut, playSparkZap, playStreakUp, playTriumphChord } from '../engine/sfx/sequencia.js';

const OUT_MS = 260;

/**
 * Versão 1.1 (pacote de gameplay, frente SEQUÊNCIA): o contador da sequência de múltiplos de 5
 * (`fiveStreak`), ancorado em cima do dorme. Escuta o canal de efeitos ('play' e 'streak', que
 * o detector emite) e só mostra a SUA sequência. O número sobe no pouso da pedra (não antes do
 * voo terminar); zerar apaga com fade rápido e o "psssh" da brasa.
 *
 *  1x  só o contador âmbar, entrada elástica
 *  2x  fogo laranja/dourado
 *  3x  chama azul
 *  4x  + vinheta azul pulsante nas bordas da tela, brasas nos cantos, micro-pulso da mesa
 *  5x  + aberração cromática de 140 ms no pouso e arcos de luz correndo nas bordas
 *  6x  + hitstop de 90 ms, flash dourado, fagulhas subindo da base (o rival em pânico vem do detector)
 *  7x+ chama dourada prismática, selo pulsante, onda de choque, tremor pesado e acorde triunfal
 */
function FiveStreakHud({ className = '', style = undefined }) {
  const [n, setN] = useState(0);
  const [out, setOut] = useState(null); // o degrau que está apagando (fade-out)
  const layerRef = useRef(null);
  const nRef = useRef(0);
  const token = useRef(0);
  const cancels = useRef(new Set());
  const outTimer = useRef(0);

  useEffect(() => {
    const later = (tileId, fn) => {
      const cancel = onTileLanded(tileId, (el) => {
        cancels.current.delete(cancel);
        fn(el);
      });
      cancels.current.add(cancel);
    };
    const show = (next) => {
      clearTimeout(outTimer.current);
      setOut(null);
      nRef.current = next;
      setN(next);
    };
    const fade = (withSound) => {
      const prev = nRef.current;
      if (prev <= 0) return;
      nRef.current = 0;
      setN(0);
      setOut(streakTier(prev));
      clearTimeout(outTimer.current);
      outTimer.current = setTimeout(() => setOut(null), OUT_MS);
      if (withSound) playEmberOut(sound);
    };
    const impact = (tier, el) => {
      const layer = layerRef.current;
      if (tier >= 4) pulseTable(tier >= 7 ? 1.02 : 1.015);
      if (tier >= 5) {
        chromaticSplit(layer, el);
        playSparkZap(sound);
      }
      if (tier >= 6) {
        if (!prefersReducedMotion()) juice.emit('hitstop', { ms: 90 });
        goldFlash(layer);
      }
      if (tier >= 7) {
        shockwave(layer, el);
        shakeTable(8, 440);
        playTriumphChord(sound);
      }
    };

    const offPlay = juice.on('play', (ev) => {
      if (!ev?.mine) return;
      const my = (token.current += 1);
      later(ev.tileId, (el) => {
        if (my !== token.current) return; // uma jogada mais nova (ou a rodada nova) já passou na frente
        if (ev.mult5 && ev.streak > 0) {
          show(ev.streak);
          playStreakUp(sound, ev.streak);
          impact(streakTier(ev.streak), el);
        } else {
          fade(true);
        }
      });
    });
    const offStreak = juice.on('streak', (ev) => {
      if (!ev || ev.n > 0) return;
      // o passe apaga na hora, com a brasa; rodada nova e saída da tela apagam em silêncio
      if (ev.reason === 'pass' || ev.reason === 'round' || ev.reason === 'reset') {
        token.current += 1;
        fade(ev.reason === 'pass');
      }
    });
    const pending = cancels.current;
    return () => {
      offPlay();
      offStreak();
      pending.forEach((c) => c());
      pending.clear();
      clearTimeout(outTimer.current);
    };
  }, []);

  const tier = streakTier(n);
  const shownTier = tier || out || 0;
  const leaving = !tier && Boolean(out);
  const screenTier = tier >= 4 ? tier : 0;

  return (
    <>
      <div className={`fs-anchor ${className}`} style={style} aria-live="polite">
        {shownTier > 0 && (
          <div className={`fs-hud is-t${shownTier} ${leaving ? 'is-out' : ''}`} role="status" aria-label={leaving ? 'Sequência de múltiplos de 5 apagou' : `Sequência de múltiplos de 5: ${n}x`}>
            {shownTier >= 2 && <PixelFireCanvas tier={shownTier} scale={2} className="fs-fire" />}
            <span key={leaving ? 'out' : n} className="fs-badge font-pixel">
              {leaving ? '' : `${n}x`}
            </span>
          </div>
        )}
      </div>
      {typeof document !== 'undefined' &&
        createPortal(
          <div ref={layerRef} className={`fs-screen ${screenTier ? `is-t${screenTier}` : ''}`} aria-hidden="true">
            {screenTier >= 4 && (
              <>
                <i className="fs-vig is-top" />
                <i className="fs-vig is-bottom" />
                <i className="fs-vig is-left" />
                <i className="fs-vig is-right" />
                {['tl', 'tr', 'bl', 'br'].map((c) => (
                  <span key={c} className={`fs-corner is-${c}`}>
                    <i />
                    <i />
                    <i />
                  </span>
                ))}
              </>
            )}
            {screenTier >= 5 && (
              <>
                <i className="fs-arc is-top" />
                <i className="fs-arc is-bottom" />
                <i className="fs-arc is-left" />
                <i className="fs-arc is-right" />
              </>
            )}
            {screenTier >= 6 && (
              <span className="fs-rise">
                {RISE.map((s) => (
                  <i key={s.k} style={{ left: `${s.x}%`, animationDelay: `${s.d}ms`, animationDuration: `${s.t}ms` }} className={s.gold ? 'is-gold' : ''} />
                ))}
              </span>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}

/** As fagulhas da base (6x+): posições fixas (nada de RNG do jogo), tempos desencontrados. */
const RISE = Array.from({ length: 16 }, (_, k) => ({ k, x: 3 + ((k * 37) % 94), d: (k * 211) % 1700, t: 1500 + ((k * 173) % 900), gold: k % 2 === 0 }));

export default memo(FiveStreakHud);
