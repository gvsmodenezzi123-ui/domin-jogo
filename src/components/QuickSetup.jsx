import { useState } from 'react';
import DominoKey from './DominoKey.jsx';
import { quickMatchReward } from '../engine/playerProgression.js';
import { readJson, writeJson } from '../engine/storage.js';

const KEY = 'buxaria:rapida:jogadores';
/** A distribuição do duplo-6 (28 pedras) para cada mesa. */
const DEALS = {
  2: '7 pedras cada · 14 no dorme',
  3: '7 pedras cada · 7 no dorme',
  4: '7 pedras cada · sem dorme',
  5: '5 pedras cada · 3 no dorme',
};

/**
 * Versão 3.0: a escolha da PARTIDA RÁPIDA (só quantos sentam: você e 1 a 4 bots). O dominó
 * clássico, sem talismã nem pedra aprimorada; o que a vitória rende aparece em cada mesa.
 */
export default function QuickSetup({ onStart, onClose, onTap }) {
  const [n, setN] = useState(() => {
    const v = readJson(KEY, 2);
    return [2, 3, 4, 5].includes(v) ? v : 2;
  });
  return (
    <div className="overlay-backdrop animate-overlay-in fixed inset-0 z-[70] flex items-center justify-center px-3" role="dialog" aria-modal="true" aria-labelledby="rapida-title">
      <div className="quick-setup chalkboard">
        <h2 id="rapida-title" className="font-pixel chalk-text">
          PARTIDA RÁPIDA
        </h2>
        <p className="qs-sub">Dominó clássico contra os bots do boteco. Sem talismã, sem loja, sem mapa: só a mesa.</p>
        <div className="qs-grid" role="radiogroup" aria-label="Quantos na mesa">
          {[2, 3, 4, 5].map((k) => {
            const r = quickMatchReward({ won: true, playerCount: k });
            return (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={n === k}
                className={`qs-opt ${n === k ? 'is-on' : ''}`}
                onClick={() => {
                  onTap?.();
                  setN(k);
                }}
              >
                <span className="qs-num font-pixel">{k}</span>
                <span className="qs-label font-pixel">JOGADORES</span>
                <span className="qs-seats" aria-hidden="true">
                  {Array.from({ length: k }, (_, i) => (
                    <i key={i} className={i === 0 ? 'is-me' : ''} />
                  ))}
                </span>
                <span className="qs-deal">{DEALS[k]}</span>
                <span className="qs-prize font-pixel">
                  +{r.xp} XP · <i className="online-coin" aria-hidden="true" />+{r.coinsDelta}
                </span>
              </button>
            );
          })}
        </div>
        <div className="qs-foot">
          <button type="button" className="qs-back font-pixel" onClick={onClose}>
            ◂ VOLTAR
          </button>
          <span className="qs-note">3 corações · a vitória paga a conta; a derrota dá +10 XP</span>
          <DominoKey
            label="SENTAR À MESA"
            pips={6}
            tone="ivory"
            w={210}
            h={46}
            onClick={() => {
              writeJson(KEY, n);
              onStart(n);
            }}
          />
        </div>
      </div>
    </div>
  );
}
