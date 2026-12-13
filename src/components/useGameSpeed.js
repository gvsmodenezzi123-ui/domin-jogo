import { useSyncExternalStore } from 'react';
import { cycleGameSpeed, getGameSpeed, onGameSpeed } from '../engine/gameSpeed.js';

/**
 * Versão 1.1: a velocidade da partida para os componentes (o botão da mesa e as opções). Todos
 * leem o mesmo valor (gameSpeed.js) e redesenham quando ele muda, em qualquer tela.
 */
export function useGameSpeed() {
  const speed = useSyncExternalStore(onGameSpeed, getGameSpeed, () => 1);
  return [speed, cycleGameSpeed];
}
