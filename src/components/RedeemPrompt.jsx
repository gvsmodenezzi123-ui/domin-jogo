import { useState } from 'react';
import { redeemCode } from '../pvp/redeemCodes.js';

const ERRORS = { invalid: 'Código inválido.', used: 'Esse código já foi usado neste aparelho.' };

/** Versão 3.7: a lousa do CÓDIGO DE RESGATE (das CONFIGURAÇÕES). */
export default function RedeemPrompt({ onClose, onTap }) {
  const [code, setCode] = useState('');
  const [result, setResult] = useState(null);
  const submit = (e) => {
    e.preventDefault();
    onTap?.();
    const r = redeemCode(code);
    setResult(r);
    if (r.ok) setCode('');
  };
  return (
    <div className="overlay-backdrop animate-overlay-in fixed inset-0 z-[90] flex items-center justify-center px-3" role="dialog" aria-modal="true" aria-labelledby="redeem-title">
      <form className="redeem-card chalkboard" onSubmit={submit}>
        <h2 id="redeem-title" className="font-pixel chalk-text">
          CÓDIGO DE RESGATE
        </h2>
        <input
          className="pvp-input"
          type="text"
          value={code}
          onChange={(e) => {
            setCode(e.target.value.slice(0, 32));
            setResult(null);
          }}
          placeholder="Digite o código"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          aria-invalid={result ? !result.ok : undefined}
        />
        <p className={`redeem-msg ${result ? (result.ok ? 'is-ok' : 'is-bad') : ''}`} role="status">
          {result ? (result.ok ? result.message : ERRORS[result.reason]) : 'Cada código vale uma vez.'}
        </p>
        <div className="redeem-actions">
          <button type="button" className="btn-pixel btn-mini" onClick={onClose}>
            FECHAR
          </button>
          <button type="submit" data-tone="play" className="btn-pixel btn-mini" disabled={!code.trim()}>
            RESGATAR
          </button>
        </div>
      </form>
    </div>
  );
}
