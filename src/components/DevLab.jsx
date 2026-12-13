import { useEffect, useState } from 'react';
import { labBlock, labScenario } from '../engine/devLab.js';
import { devFakePlay, devHitstop, devNoTalo, devRivalPanic, devRivalTilt, devSetStreak, devStreakStep, hasStreakSetter } from '../engine/devLabJuice.js';
import { GAME_SPEEDS, getGameSpeed, onGameSpeed, setGameSpeed } from '../engine/gameSpeed.js';
import { setDevLab, useDevLabModes } from './useDevLab.js';

/** Quanto o gatilho direto espera o painel fechar antes de disparar (ms). */
const FIRE_AFTER_MS = 320;
const STREAKS = [1, 2, 3, 4, 5, 6, 7];

/** O que dizer quando o cenário não deu para montar. */
const WHY = {
  five: 'NÃO ACHEI PEDRA QUE FECHE MÚLTIPLO DE 5 NO DORME',
  chain: 'NÃO DEU PARA MONTAR A MESA 5/5',
  talo: 'NÃO DEU PARA ESVAZIAR AS SUAS JOGADAS',
  bucha: 'NÃO DEU PARA MONTAR A BATIDA DE BUCHA',
  cruzada: 'NÃO DEU PARA MONTAR A BATIDA CRUZADA',
  critical: 'VOCÊ JÁ ESTÁ COM 1 CORAÇÃO',
  lastTile: 'A SUA MÃO JÁ TEM UMA PEDRA SÓ',
};

/** Dispara depois que o painel fechar (o timer não depende do painel montado). */
const later = (fn) => setTimeout(fn, FIRE_AFTER_MS);

/**
 * Versão 1.1 (pacote de gameplay, frente DEV): a seção LABORATÓRIO 1.1 do painel DEV. Cenários
 * de verdade na partida offline (src/engine/devLab.js) e os gatilhos diretos dos efeitos novos
 * (src/engine/devLabJuice.js), para testar sem depender da sorte.
 */
export default function DevLab({ state, onAction, onClose }) {
  const modes = useDevLabModes();
  const [note, setNote] = useState(null);
  const [speed, setSpeed] = useState(getGameSpeed);
  useEffect(() => onGameSpeed(setSpeed), []);

  const block = labBlock(state);
  const myTurn = state.turn === 'player';
  const sceneBlock = block ?? (myTurn ? null : 'ESPERE A SUA VEZ');
  const live = !block;

  /** Monta o cenário; se não mudar nada, avisa e o painel fica aberto. */
  const scene = (scenario, after = null) => {
    const action = { type: 'DEV', op: 'lab', scenario };
    if (labScenario(state, action) === state) {
      // a mão já estava pronta: o modo contínuo liga mesmo assim
      if (scenario === 'five') {
        after?.();
        setNote('A MÃO JÁ TEM AS JOGADAS DE MÚLTIPLO DE 5 · SEMPRE: LIGADO');
        return;
      }
      setNote(WHY[scenario] ?? 'NADA A MUDAR AGORA');
      return;
    }
    setNote(null);
    onAction(action);
    after?.();
    onClose();
  };
  /** Gatilho direto: fecha o painel e dispara por cima da mesa. */
  const fire = (fn) => {
    setNote(null);
    onClose();
    later(fn);
  };

  const fiveOn = modes.five;
  const toggleFive = () => {
    setDevLab({ five: !fiveOn });
    setNote(fiveOn ? 'SEMPRE TEM MÚLTIPLO DE 5: DESLIGADO' : 'SEMPRE TEM MÚLTIPLO DE 5: LIGADO');
  };
  const armRivalDraw = () => {
    setDevLab({ rivalDraw: !modes.rivalDraw });
    if (!modes.rivalDraw) onClose();
    else setNote('RIVAL COMPRA 3: DESARMADO');
  };
  const handTile = state.hands?.player?.[0]?.id ?? null;

  return (
    <section className="dev-section dev-lab mt-3 pt-3" aria-labelledby="dev-lab">
      <h3 id="dev-lab" className="dev-label">
        LABORATÓRIO 1.1
      </h3>
      <p className="dev-lab-status mt-1 font-term" role="status">
        {note ?? (sceneBlock ? `CENÁRIOS: ${sceneBlock.toLowerCase()}` : 'Cenários mexem nesta partida; efeitos diretos só disparam o visual.')}
      </p>

      <h4 className="dev-label dev-lab-sub mt-2">CENÁRIOS NA PARTIDA</h4>
      <div className="dev-lab-grid mt-1">
        <button type="button" data-tone="brass" className="btn-pixel dev-lab-btn" disabled={Boolean(sceneBlock)} onClick={() => scene('five', () => setDevLab({ five: true }))}>
          MÃO DE MÚLTIPLOS DE 5
        </button>
        <button type="button" data-tone={fiveOn ? 'play' : undefined} className="btn-pixel dev-lab-btn" aria-pressed={fiveOn} onClick={toggleFive}>
          {fiveOn ? 'SEMPRE MÚLT. DE 5: LIGADO' : 'SEMPRE MÚLT. DE 5: DESLIGADO'}
        </button>
        <button type="button" data-tone="brass" className="btn-pixel dev-lab-btn" disabled={Boolean(sceneBlock)} onClick={() => scene('chain')}>
          TALISMÃS DE CADEIA
        </button>
        <button type="button" data-tone="brass" className="btn-pixel dev-lab-btn" disabled={Boolean(sceneBlock)} onClick={() => scene('talo')}>
          COMPRA NO TALO
        </button>
        <button type="button" data-tone={modes.rivalDraw ? 'play' : 'brass'} className="btn-pixel dev-lab-btn" aria-pressed={modes.rivalDraw} disabled={!live && !modes.rivalDraw} onClick={armRivalDraw}>
          {modes.rivalDraw ? 'RIVAL COMPRA 3: ARMADO' : 'RIVAL COMPRA 3'}
        </button>
        <button type="button" data-tone="brass" className="btn-pixel dev-lab-btn" disabled={Boolean(sceneBlock)} onClick={() => scene('bucha')}>
          BATIDA DE BUCHA
        </button>
        <button type="button" data-tone="brass" className="btn-pixel dev-lab-btn" disabled={Boolean(sceneBlock)} onClick={() => scene('cruzada')}>
          BATIDA CRUZADA
        </button>
        <button type="button" data-tone="blood" className="btn-pixel dev-lab-btn" disabled={!live} onClick={() => scene('critical')}>
          VIDA CRÍTICA
        </button>
        <button type="button" data-tone="blood" className="btn-pixel dev-lab-btn" disabled={Boolean(sceneBlock)} onClick={() => scene('lastTile')}>
          ÚLTIMA PEDRA
        </button>
      </div>

      <span className="dev-label mt-2 block">COMEÇAR SEQUÊNCIA EM</span>
      <div className="dev-lab-row mt-1" role="group" aria-label="Começar sequência em">
        {STREAKS.map((n) => (
          <button key={n} type="button" className="dev-num dev-lab-num" disabled={!live} onClick={() => fire(() => devSetStreak(n))}>
            {n}x
          </button>
        ))}
      </div>
      {!hasStreakSetter() && <p className="dev-lab-hint mt-1 font-term">sem a frente sequência ligada: só o efeito (a próxima jogada não continua daqui)</p>}

      <h4 className="dev-label dev-lab-sub mt-3">EFEITOS DIRETOS (NÃO MEXEM NA PARTIDA)</h4>
      <span className="dev-label mt-1 block">SEQUÊNCIA</span>
      <div className="dev-lab-row mt-1" role="group" aria-label="Sequência de teste">
        {STREAKS.map((n) => (
          <button key={n} type="button" className="dev-num dev-lab-num" onClick={() => fire(() => devStreakStep(n))}>
            {n}x
          </button>
        ))}
        <button type="button" className="dev-num dev-lab-num is-off" onClick={() => fire(() => devSetStreak(0))}>
          0
        </button>
      </div>
      <span className="dev-label mt-2 block">JOGADA DE</span>
      <div className="dev-lab-grid is-3 mt-1">
        {[15, 20, 30].map((p) => (
          <button key={p} type="button" className="btn-pixel dev-lab-btn" onClick={() => fire(() => devFakePlay({ points: p }))}>
            {p} PONTOS
          </button>
        ))}
      </div>
      <div className="dev-lab-grid mt-2">
        <button type="button" className="btn-pixel dev-lab-btn" onClick={() => fire(() => devHitstop(55))}>
          HITSTOP 55 MS
        </button>
        <button type="button" className="btn-pixel dev-lab-btn" onClick={() => fire(() => devHitstop(90))}>
          HITSTOP 90 MS
        </button>
        <button type="button" data-tone="blood" className="btn-pixel dev-lab-btn" onClick={() => fire(devRivalTilt)}>
          TILT DO RIVAL
        </button>
        <button type="button" data-tone="blood" className="btn-pixel dev-lab-btn" onClick={() => fire(() => devRivalPanic(true))}>
          PÂNICO: LIGA
        </button>
        <button type="button" className="btn-pixel dev-lab-btn" onClick={() => fire(() => devRivalPanic(false))}>
          PÂNICO: DESLIGA
        </button>
        <button type="button" data-tone="brass" className="btn-pixel dev-lab-btn" disabled={!live} onClick={() => scene('fakeChain')}>
          CADEIA DE TESTE
        </button>
        <button type="button" data-tone="brass" className="btn-pixel dev-lab-btn" disabled={!handTile} onClick={() => fire(() => devNoTalo(handTile))}>
          NO TALO DE TESTE
        </button>
      </div>
      <span className="dev-label mt-2 block">VELOCIDADE DA PARTIDA</span>
      <div className="dev-lab-grid is-3 mt-1" role="group" aria-label="Velocidade da partida">
        {GAME_SPEEDS.map((v) => (
          <button key={v} type="button" className="dev-num dev-lab-num" aria-pressed={speed === v} onClick={() => setGameSpeed(v)}>
            {v}x
          </button>
        ))}
      </div>
    </section>
  );
}
