import { useState, useSyncExternalStore } from 'react';
import { cloudConfigured } from '../cloud/cloudConfig.js';
import { claimSaveCode, cloudState, deleteAccount, reconcile, resolveConflict, subscribeCloud, turnCloudOn } from '../cloud/cloudSync.js';

const ERRORS = {
  offline: 'Sem internet agora. O progresso continua guardado neste aparelho.',
  server: 'A nuvem não respondeu. O progresso continua guardado neste aparelho.',
  disabled: 'A nuvem ainda não foi ligada no servidor. O progresso continua guardado neste aparelho.',
  auth: 'A conexão com a nuvem caiu. Toque em TENTAR DE NOVO.',
  expired: 'A conexão com a nuvem caiu. Toque em TENTAR DE NOVO.',
  conflict: 'Outro aparelho gravou agora. Tente de novo.',
  badSaveCode: 'O código tem 16 letras e números.',
  noSaveCode: 'Esse código não existe (ou já foi usado em outro aparelho).',
  sameSaveCode: 'Esse já é o código deste aparelho.',
  wait: 'Calma: espere um pouco e tente de novo.',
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

/** ABCD-EF12-3456-7890 */
const showCode = (code) => (code ? code.match(/.{1,4}/g).join('-') : '');

function copyText(text) {
  try {
    return globalThis.navigator?.clipboard?.writeText(text).then(
      () => true,
      () => false,
    ) ?? Promise.resolve(false);
  } catch {
    return Promise.resolve(false);
  }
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
 * Versão 4.1: a lousa da CONTA NA NUVEM (das CONFIGURAÇÕES da tela inicial). O progresso vai para
 * a nuvem sozinho (conta anônima, sem e-mail); aqui o jogador vê o CÓDIGO DO SAVE, recupera um
 * progresso pelo código e pode apagar a nuvem deste aparelho.
 */
export default function CloudAccount({ onClose }) {
  const st = useSyncExternalStore(subscribeCloud, cloudState, cloudState);
  const [typing, setTyping] = useState(false);
  const [code, setCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const error = st.error ? ERRORS[st.error] ?? ERRORS.server : null;
  const { busy } = st;
  const linked = Boolean(st.code) && (st.status === 'synced' || st.status === 'error');

  let body;
  if (!cloudConfigured()) {
    body = <p className="cloud-text">Em breve: o progresso guardado na nuvem.</p>;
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
  } else if (st.optout) {
    body = (
      <>
        <p className="cloud-text">A nuvem está desligada neste aparelho. O progresso fica só aqui.</p>
        <button type="button" data-tone="play" className="btn-pixel w-full" disabled={busy} onClick={() => turnCloudOn()}>
          LIGAR A NUVEM
        </button>
      </>
    );
  } else if (typing) {
    body = (
      <form
        className="cloud-form"
        onSubmit={(e) => {
          e.preventDefault();
          claimSaveCode(code);
        }}
      >
        <p className="cloud-text">Digite o código do save. O progresso deste aparelho vai ser trocado pelo do código.</p>
        <input
          className="pvp-input cloud-code"
          type="text"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          value={showCode(code)}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 16))}
          placeholder="XXXX-XXXX-XXXX-XXXX"
          aria-label="Código do save"
        />
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn-pixel btn-mini" disabled={busy} onClick={() => setTyping(false)}>
            VOLTAR
          </button>
          <button type="submit" data-tone="play" className="btn-pixel btn-mini" disabled={busy || code.length !== 16}>
            {busy ? 'TRAZENDO…' : 'RECUPERAR'}
          </button>
        </div>
      </form>
    );
  } else if (!linked) {
    body = (
      <>
        <p className="cloud-text">{busy ? 'Guardando o seu progresso na nuvem…' : 'O progresso não chegou na nuvem ainda. Ele continua guardado neste aparelho.'}</p>
        {!busy && (
          <button type="button" data-tone="play" className="btn-pixel w-full" onClick={() => (st.status === 'off' ? turnCloudOn() : reconcile())}>
            TENTAR DE NOVO
          </button>
        )}
      </>
    );
  } else {
    body = (
      <>
        <div className="cloud-who">
          <span className="cloud-dot" data-state={st.status} aria-hidden="true" />
          <p className="cloud-text">{busy ? 'Guardando…' : st.status === 'error' ? 'Não deu para guardar agora; tenta de novo sozinho.' : `Progresso guardado na nuvem ${ago(st.lastSync)}.`}</p>
        </div>
        <div className="cloud-codebox">
          <span className="font-pixel cloud-codebox-label">CÓDIGO DO SAVE</span>
          <b className="font-pixel cloud-codebox-code">{showCode(st.code)}</b>
          <button
            type="button"
            className="btn-pixel btn-mini"
            onClick={() =>
              copyText(showCode(st.code)).then((ok) => {
                if (ok) {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1600);
                }
              })
            }
          >
            {copied ? 'COPIADO!' : 'COPIAR'}
          </button>
        </div>
        <p className="cloud-text cloud-small">Anote esse código. Com ele você recupera o progresso em outro aparelho, ou neste se o navegador apagar tudo.</p>
        {confirmDelete ? (
          <div className="cloud-danger">
            <p className="cloud-text">Apaga o progresso da nuvem (o deste aparelho fica). O código para de valer.</p>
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
                APAGAR
              </button>
            </div>
          </div>
        ) : (
          <div className="cloud-links">
            <button type="button" className="text-action font-pixel" onClick={() => setTyping(true)}>
              RECUPERAR COM UM CÓDIGO
            </button>
            <button type="button" className="text-action font-pixel cloud-delete" onClick={() => setConfirmDelete(true)}>
              APAGAR DA NUVEM
            </button>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="overlay-backdrop animate-overlay-in fixed inset-0 z-[90] flex items-center justify-center px-3" role="dialog" aria-modal="true" aria-labelledby="cloud-title">
      <div className={`redeem-card cloud-card chalkboard ${st.status === 'conflict' ? 'is-wide' : ''}`}>
        <h2 id="cloud-title" className="font-pixel chalk-text">
          <i className="px-cloud" aria-hidden="true" />
          SAVE NA NUVEM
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
