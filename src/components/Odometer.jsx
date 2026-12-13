import { memo, useLayoutEffect, useRef, useState } from 'react';
import { scaleMs } from '../engine/gameSpeed.js';
import { sound } from '../engine/audioSynth.js';
import { playOdometerTick } from '../engine/sfx/impacto.js';
import { prefersReducedMotion } from './motion.js';
import { CELLS, MAX_TICKS, TICK_GAP_MS, digitPosition, digitsOf, easeOut, lastShown, leadOpacity, odometerMs } from './odometerMath.js';

/**
 * Versão 1.1 (pacote de gameplay, frente impacto): o ODÔMETRO do placar. Quando o número muda, os
 * dígitos rolam como um contador de bomba de gasolina até o valor novo (350 a 600 ms, na velocidade
 * da partida), com um tique de catraca a cada número que passa. Cada dígito é uma fita 0..9 que
 * anda por transform (na GPU); o rAF escreve direto no DOM, sem redesenhar o React a cada quadro.
 * Na 1ª montagem, com as animações reduzidas ou com valor que não é número, mostra direto.
 *
 * `ticks`: 'loud' (o seu placar), 'soft' (o do rival) ou false (sem som).
 */
function Odometer({ value, ticks = false, delay = 0, delayDown = 0, memoKey = null, className = '' }) {
  const numeric = typeof value === 'number' && Number.isFinite(value) && value >= 0;
  const target = numeric ? Math.round(value) : 0;
  // de onde a rolagem sai: guarda a largura (10 → 9 ainda tem 2 colunas até acabar de rolar)
  const [start0] = useState(() => (memoKey != null && lastShown.has(memoKey) ? lastShown.get(memoKey) : target));
  const [cur, setCur] = useState(start0);
  const [prev, setPrev] = useState(start0);
  if (cur !== target) {
    setPrev(cur);
    setCur(target);
  }
  const width = numeric ? Math.max(digitsOf(target), digitsOf(prev)) : 0;
  const shownRef = useRef(start0);
  const stripsRef = useRef([]);
  const rafRef = useRef(0);

  useLayoutEffect(() => {
    if (!numeric) return undefined;
    stripsRef.current.length = width;
    // as fitas não têm `style` no React: só este efeito e o rAF mexem nelas
    const paint = (v) => {
      // o que está na tela (se a caixa remontar no meio, a nova sai daqui)
      if (memoKey != null) lastShown.set(memoKey, v);
      stripsRef.current.forEach((el, k) => {
        if (!el) return;
        el.style.transform = `translate3d(0, ${(-digitPosition(v, k)).toFixed(3)}em, 0)`;
        el.parentElement.style.opacity = String(leadOpacity(v, k));
      });
    };
    cancelAnimationFrame(rafRef.current);
    const from = shownRef.current;
    paint(from);
    const ms = prefersReducedMotion() ? 0 : scaleMs(odometerMs(from, target));
    if (!ms || typeof requestAnimationFrame !== 'function') {
      shownRef.current = target;
      paint(target);
      return undefined;
    }
    // `delay`: o placar espera a pedra pousar / as moedas chegarem antes de rolar (subindo);
    // `delayDown`: descendo (a compra paga sai na hora)
    const wait = scaleMs(target > from ? delay : delayDown);
    let start = 0;
    let lastInt = Math.round(from);
    let lastTick = -Infinity;
    let tickCount = 0;
    const step = (t) => {
      if (!start) start = t;
      const k = Math.min(1, Math.max(0, (t - start) / ms));
      const v = from + (target - from) * easeOut(k);
      shownRef.current = v;
      paint(v);
      const whole = Math.round(v);
      if (ticks && whole !== lastInt && t - lastTick >= TICK_GAP_MS && tickCount < MAX_TICKS) {
        playOdometerTick(sound, tickCount, { soft: ticks === 'soft' });
        tickCount += 1;
        lastTick = t;
      }
      lastInt = whole;
      if (k < 1) {
        rafRef.current = requestAnimationFrame(step);
        return;
      }
      shownRef.current = target;
      // perdeu um dígito: a coluna vazia sai
      setPrev(target);
    };
    const timer = setTimeout(() => {
      rafRef.current = requestAnimationFrame(step);
    }, wait);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(rafRef.current);
      // trocou de valor no meio: o próximo começa de onde parou, já inteiro
      shownRef.current = Math.round(shownRef.current);
    };
  }, [target, numeric, width, ticks, delay, delayDown, memoKey]);

  if (!numeric) return <span className={className}>{value}</span>;
  // as colunas da casa mais alta para a unidade (k = width - 1 … 0)
  const cols = Array.from({ length: width }, (_, i) => {
    const k = width - 1 - i;
    return (
      <span key={k} className="odo-digit" aria-hidden="true">
        <span
          ref={(el) => {
            stripsRef.current[k] = el;
          }}
          className="odo-strip"
        >
          {CELLS.map((d, i) => (
            <span key={i} className="odo-cell">
              {d}
            </span>
          ))}
        </span>
      </span>
    );
  });
  return (
    <span className={`odometer ${className}`} role="img" aria-label={String(target)}>
      {cols}
    </span>
  );
}

export default memo(Odometer);
