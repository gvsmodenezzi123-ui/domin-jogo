import { useEffect, useRef } from 'react';
import { createJuiceDetector } from '../engine/juiceDetector.js';
import { registerStreakSetter } from '../engine/devLabJuice.js';

/**
 * Versão 1.1 (pacote de gameplay, frente SEQUÊNCIA): liga uma tela de partida ao canal de
 * efeitos. A cada mudança do estado o detector compara com o que já leu e emite 'play',
 * 'pass', 'draw', 'round', 'streak' e 'rival-panic' (src/engine/juiceDetector.js).
 * Re-render, StrictMode e revanche não repetem jogada: o detector guarda o último `seq` lido.
 */
function useDetector() {
  const ref = useRef(null);
  if (!ref.current) ref.current = createJuiceDetector();
  // a tela saiu: a sequência apaga e o rival sai do pânico
  useEffect(() => {
    const detector = ref.current;
    return () => detector.dispose();
  }, []);
  return ref.current;
}

/** Solo, campanha e duelo 1x1 (estado do gameReducer, você na cadeira 'player'). */
export function useGameJuice(state, { scope = 'game', mode = 'buxaria', enabled = true } = {}) {
  const detector = useDetector();
  const latest = useRef(state);
  latest.current = state;
  const seq = state?.seq;
  useEffect(() => {
    if (enabled) detector.feedGame(latest.current, { scope, mode });
  }, [detector, seq, scope, mode, enabled]);
  // versão 1.1: o "COMEÇAR SEQUÊNCIA EM Nx" do LABORATÓRIO passa por este detector (só no solo)
  useEffect(() => (enabled && scope === 'solo' ? registerStreakSetter((n) => detector.setStreak(n)) : undefined), [detector, enabled, scope]);
}

/** A roda de 2 a 5 (o espelho da sua cadeira, `me`). */
export function useTableJuice(view, { me, scope = 'table', enabled = true } = {}) {
  const detector = useDetector();
  const latest = useRef(view);
  latest.current = view;
  const seq = view?.seq;
  useEffect(() => {
    if (enabled) detector.feedTable(latest.current, { me, scope });
  }, [detector, seq, me, scope, enabled]);
}
