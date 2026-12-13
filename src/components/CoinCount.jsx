import { memo } from 'react';
import { CoinGlyph } from './UiGlyphs.jsx';
import Odometer from './Odometer.jsx';

/** Versão 1.1: ganhando, o odômetro espera as moedas voarem da pedra até o contador. */
const ROLL_DELAY_MS = 1000;

// Versão 1.1: `roll` liga o odômetro (os dígitos rolam até o valor novo): 'loud' com o tique de
// catraca (o seu placar), 'soft' (o do rival) ou true (sem som)
function CoinCount({ value, className = '', target, size = 14, roll = false }) {
  return (
    <span data-coin-target={target} className={`inline-flex items-center gap-1 font-pixel text-[10px] text-brass-300 ${className}`}>
      <CoinGlyph size={size} />
      {roll ? (
        <span aria-label={`${value} moedas`}>
          ${<Odometer value={value} ticks={roll === true ? false : roll} delay={ROLL_DELAY_MS} memoKey={target ? `coins:${target}` : null} />}
        </span>
      ) : (
        <span aria-label={`${value} moedas`}>${value}</span>
      )}
    </span>
  );
}

// Patch 0.5.4: só redesenha quando as props mudam (não a cada moeda/dica/fala da mesa)
export default memo(CoinCount);
