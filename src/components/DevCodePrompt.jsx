import { useState } from 'react';
import { devCodeOk } from './devCode.js';

/**
 * Versão 3.5: depois dos 3 toques no logo, o painel DEV pede o código. Certo, libera (e fica
 * liberado neste aparelho); errado, avisa e deixa tentar de novo.
 */
export default function DevCodePrompt({ onOk, onCancel }) {
  const [code, setCode] = useState('');
  const [wrong, setWrong] = useState(false);
  const submit = (e) => {
    e.preventDefault();
    if (devCodeOk(code)) onOk();
    else {
      setWrong(true);
      setCode('');
    }
  };
  return (
    <div className="overlay-backdrop animate-overlay-in fixed inset-0 z-[90] flex items-center justify-center px-3" role="dialog" aria-modal="true" aria-labelledby="dev-code-title">
      <form className="dev-card dev-code w-full max-w-[300px] px-4 py-4" onSubmit={submit}>
        <h2 id="dev-code-title" className="font-pixel text-[11px] text-[#bdf5da]">
          CÓDIGO DEV
        </h2>
        <input
          className="pvp-input mt-3 w-full"
          type="password"
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            setWrong(false);
          }}
          placeholder="Digite o código"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={wrong}
          autoFocus
        />
        {wrong && <p className="mt-2 font-term text-base leading-none text-[#ff9a8a]">Código errado.</p>}
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" className="btn-pixel btn-mini" onClick={onCancel}>
            CANCELAR
          </button>
          <button type="submit" data-tone="play" className="btn-pixel btn-mini" disabled={!code.trim()}>
            ENTRAR
          </button>
        </div>
      </form>
    </div>
  );
}
