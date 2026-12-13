import { memo, useLayoutEffect, useRef, useState } from 'react';
import { scaleMs } from '../engine/gameSpeed.js';
import { sound } from '../engine/audioSynth.js';
import { playOdometerTick } from '../engine/sfx/impacto.js';
import { prefersReducedMotion } from './motion.js';

/**
 * Versão 1.1 (pacote de gameplay, frente impacto): o ODÔMETRO do placar. Quando o número muda, os
 * dígitos rolam como um contador de bomba de gasolina até o valor novo (350 a 600 ms, na velocidade
 * da partida), com um tique de catraca a cada número que passa. Cada dígito é uma fita 0..9 que
 * anda por transform (na GPU); o rAF escreve direto no DOM, sem redesenhar o React a cada quadro.
 * Na 1ª montagem, com as animações reduzidas ou com valor que não é número, mostra direto.
 *
 * `ticks`: 'loud' (o seu placar), 'soft' (o do rival) ou false (sem som).
 */
export const ODOMETER_MIN_MS = 350;
export const ODOMETER_MAX_MS = 600;
/** No máximo um tique a cada tanto (ms), e no máximo tantos por rolagem. */
const TICK_GAP_MS = 38;
const MAX_TICKS = 12;

/** Quanto dura a rolagem de `from` até `to` (ms, antes da velocidade da partida). */
export function odometerMs(from, to) {
  const d = Math.abs(to - from);
  if (!d) return 0;
  return Math.round(Math.min(ODOMETER_MAX_MS, ODOMETER_MIN_MS + Math.log2(d + 1) * 45));
}

/**
 * A posição da fita do dígito `k` (0 = unidade) para o valor contínuo `v`, de 0 a 10: a unidade
 * gira solta; as outras só andam quando a de baixo passa do 9 para o 0 (o "vai um" do odômetro).
 */
export function digitPosition(v, k) {
  const p = 10 ** k;
  const whole = Math.floor(v / p) % 10;
  if (k === 0) return v % 10;
  const below = v % p;
  const carry = Math.max(0, below - (p - 1));
  return whole + carry;
}

/** A coluna `k` é zero à esquerda? Some (e aparece aos poucos quando o "vai um" chega nela). */
export const leadOpacity = (v, k) => (k === 0 || v >= 10 ** k ? 1 : Math.min(1, Math.max(0, digitPosition(v, k))));

const digitsOf = (n) => Math.max(1, String(Math.floor(Math.abs(n))).length);
const easeOut = (t) => 1 - (1 - t) ** 3;
const CELLS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0];

function Odometer({ value, ticks = false, delay = 0, delayDown = 0, className = '' }) {
  const numeric = typeof value === 'number' && Number.isFinite(value) && value >= 0;
  const target = numeric ? Math.round(value) : 0;
  // de onde a rolagem sai: guarda a largura (10 → 9 ainda tem 2 colunas até acabar de rolar)
  const [cur, setCur] = useState(target);
  const [prev, setPrev] = useState(target);
  if (cur !== target) {
    setPrev(cur);
    setCur(target);
  }
  const width = numeric ? Math.max(digitsOf(target), digitsOf(prev)) : 0;
  const shownRef = useRef(target);
  const stripsRef = useRef([]);
  const rafRef = useRef(0);

  useLayoutEffect(() => {
    if (!numeric) return undefined;
    stripsRef.current.length = width;
    // as fitas não têm `style` no React: só este efeito e o rAF mexem nelas
    const paint = (v) => {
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
  }, [target, numeric, width, ticks, delay, delayDown]);

  if (!numeric) return <span className={className}>{value}</span>;
  const cols = [];
  for (let k = width - 1; k >= 0; k -= 1) {
    cols.push(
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
      </span>,
    );
  }
  return (
    <span className={`odometer ${className}`} role="img" aria-label={String(target)}>
      {cols}
    </span>
  );
}

export default memo(Odometer);
