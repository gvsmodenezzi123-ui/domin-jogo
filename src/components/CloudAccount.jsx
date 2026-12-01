import { useEffect, useState, useSyncExternalStore } from 'react';
import { cloudConfigured } from '../cloud/cloudConfig.js';
import { changeEmail, cloudState, deleteAccount, pushIfChanged, reconcile, resolveConflict, sendCode, signOut, subscribeCloud, verifyCode } from '../cloud/cloudSync.js';

const ERRORS = {
  badEmail: 'Esse e-mail não parece certo.',
  badCode: 'Código errado ou vencido. Confira ou peça outro.',
  offline: 'Sem internet. Tente de novo quando voltar.',
  wait: 'Calma: espere um pouco para pedir outro código.',
  expired: 'A sessão acabou. Entre de novo.',
  server: 'O servidor não respondeu. Tente de novo.',
  auth: 'A sessão acabou. Entre de novo.',
  conflict: 'Outro aparelho gravou agora. Tente de novo.',
};

/** "agora", "há 5 min", "há 2 h", "há 3 dias" (fora do componente: lê o relógio). */
function ago(ms) {
  if (!ms) return '';
  const s = Math.max(0, (Date.now() - ms) / 1000);
  if (s < 60) return 'agora';
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
  const d = Math.floor(s / 86400);
  return `há ${d} ${d === 1 ? 'dia' : 'dias'}`;
}

function clock() {
  return Date.now();
}

/** g***l@gmail.com: o e-mail na tela sem expor tudo (a tela pode estar sendo gravada). */
function masked(email) {
  const [user, host] = String(email ?? '').split('@');
  if (!host) return email ?? '';
  return `${user.slice(0, 1)}${'•'.repeat(Math.max(1, Math.min(5, user.length - 2)))}${user.length > 1 ? user.slice(-1) : ''}@${host}`;
}

function SaveCard({ title, s, at, onPick, tone }) {
  return (
    <div className="cloud-save">
      <p className="cloud-save-title font-pixel">{title}</p>
      <p className="cloud-save-when">{at ? `salvo ${ago(at)}` : "o que está aberto agora"}</p>
      <ul className="cloud-save-list">
        <li>
          NÍVEL <b>{s.level}</b>
        </li>
        <li>
          MOEDAS <b>{s.coins}</b>
        </li>
        <li>
          RUNS <b>{s.runs}</b> · ZERADAS <b>{s.wins}</b>
        </li>
        <li>
          COLEÇÃO <b>{s.book}</b>
        </li>
        <li>{s.hasChar ? 'COM PERSONAGEM' : 'SEM PERSONAGEM'}</li>
      </ul>
      <button type="button" data-tone={tone} className="btn-pixel btn-mini w-full" onClick={onPick}>
        FICAR COM ESTE
      </button>
    </div>
  );
}

/**
 * Versão 4.1: a lousa da CONTA NA NUVEM (das CONFIGURAÇÕES da tela inicial). Entra por e-mail e
 * código; com a conta ligada, o progresso vai para a nuvem e volta em qualquer aparelho.
 */
export default function CloudAccount({ onClose }) {
  const st = useSyncExternalStore(subscribeCloud, cloudState, cloudState);
  const [email, setEmail] = useState(st.email ?? '');
  const [code, setCode] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [sentAt, setSentAt] = useState(0);
  const [now, setNow] = useState(clock);
  useEffect(() => {
    const id = setInterval(() => setNow(clock()), 1000);
    return () => clearInterval(id);
  }, []);
  const cooldown = Math.max(0, 60 - Math.floor((now - sentAt) / 1000));
  const error = st.error ? ERRORS[st.error] ?? ERRORS.server : null;
  const { busy } = st;

  let body;
  if (!cloudConfigured()) {
    body = <p className="cloud-text">Em breve: guardar o progresso na nuvem e jogar com a mesma conta em qualquer aparelho.</p>;
  } else if (st.status === 'conflict' && st.conflict) {
    body = (
      <>
        <p className="cloud-text">O progresso deste aparelho é diferente do que está na nuvem. Com qual você quer ficar? O outro é substituído.</p>
        <div className="cloud-saves">
          <SaveCard title="ESTE APARELHO" s={st.conflict.local} tone="brass" onPick={() => resolveConflict('local')} />
          <SaveCard title="NA NUVEM" s={st.conflict.cloud} at={st.conflict.cloudAt} tone="play" onPick={() => resolveConflict('cloud')} />
        </div>
      </>
    );
  } else if (st.status === 'code') {
    body = (
      <form
        className="cloud-form"
        onSubmit={(e) => {
          e.preventDefault();
          verifyCode(code);
        }}
      >
        <p className="cloud-text">
          Mandamos um código para <b>{masked(st.email)}</b>. Olhe também no spam.
        </p>
        <input
          className="pvp-input cloud-code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 10))}
          placeholder="CÓDIGO"
          aria-label="Código do e-mail"
          aria-invalid={st.error === 'badCode' || undefined}
        />
        <button type="submit" data-tone="play" className="btn-pixel w-full" disabled={busy || code.length < 6}>
          {busy ? 'ENTRANDO…' : 'ENTRAR'}
        </button>
        <div className="cloud-links">
          <button
            type="button"
            className="text-action font-pixel"
            disabled={busy || cooldown > 0}
            onClick={() => {
              setSentAt(clock());
              sendCode(st.email);
            }}
          >
            {cooldown > 0 ? `REENVIAR (${cooldown}s)` : 'REENVIAR'}
          </button>
          <button type="button" className="text-action font-pixel" disabled={busy} onClick={changeEmail}>
            TROCAR E-MAIL
          </button>
        </div>
      </form>
    );
  } else if (st.status === 'off') {
    body = (
      <form
        className="cloud-form"
        onSubmit={(e) => {
          e.preventDefault();
          setSentAt(clock());
          sendCode(email);
        }}
      >
        <p className="cloud-text">Guarde o seu progresso e jogue com a mesma conta no site, no Android e no iPhone. Sem senha: a gente manda um código pro seu e-mail.</p>
        <input
          className="pvp-input cloud-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          value={email}
          onChange={(e) => setEmail(e.target.value.slice(0, 120))}
          placeholder="seu@email.com"
          aria-label="E-mail"
          aria-invalid={st.error === 'badEmail' || undefined}
        />
        <button type="submit" data-tone="play" className="btn-pixel w-full" disabled={busy || !email.trim()}>
          {busy ? 'ENVIANDO…' : 'ENVIAR CÓDIGO'}
        </button>
      </form>
    );
  } else {
    body = (
      <>
        <div className="cloud-who">
          <span className="cloud-dot" data-state={st.status} aria-hidden="true" />
          <div>
            <p className="font-pixel cloud-who-mail">{masked(st.email)}</p>
            <p className="cloud-text">{busy ? 'Sincronizando…' : st.status === 'error' ? 'Não deu para salvar agora.' : `Progresso salvo na nuvem ${ago(st.lastSync)}.`}</p>
          </div>
        </div>
        {confirmDelete ? (
          <div className="cloud-danger">
            <p className="cloud-text">Apaga a conta e o save da nuvem. O progresso deste aparelho fica. Não dá para desfazer.</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="btn-pixel btn-mini" onClick={() => setConfirmDelete(false)}>
                CANCELAR
              </button>
              <button
                type="button"
                data-tone="blood"
                className="btn-pixel btn-mini"
                disabled={busy}
                onClick={async () => {
                  if (await deleteAccount()) setConfirmDelete(false);
                }}
              >
                APAGAR CONTA
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="btn-pixel btn-mini" disabled={busy} onClick={() => (st.status === 'error' ? reconcile() : pushIfChanged())}>
                {st.status === 'error' ? 'TENTAR DE NOVO' : 'SALVAR AGORA'}
              </button>
              <button type="button" className="btn-pixel btn-mini" disabled={busy} onClick={() => signOut()}>
                SAIR DA CONTA
              </button>
            </div>
            <button type="button" className="text-action font-pixel cloud-delete" onClick={() => setConfirmDelete(true)}>
              APAGAR CONTA
            </button>
          </>
        )}
      </>
    );
  }

  return (
    <div className="overlay-backdrop animate-overlay-in fixed inset-0 z-[90] flex items-center justify-center px-3" role="dialog" aria-modal="true" aria-labelledby="cloud-title">
      <div className={`redeem-card cloud-card chalkboard ${st.status === 'conflict' ? 'is-wide' : ''}`}>
        <h2 id="cloud-title" className="font-pixel chalk-text">
          <i className="px-cloud" aria-hidden="true" />
          CONTA NA NUVEM
        </h2>
        {body}
        {error && (
          <p className="redeem-msg is-bad" role="status">
            {error}
          </p>
        )}
        <button type="button" className="btn-pixel btn-mini cloud-close" onClick={onClose}>
          FECHAR
        </button>
      </div>
    </div>
  );
}
