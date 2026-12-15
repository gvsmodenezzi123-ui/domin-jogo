import { useState } from 'react';
import { PRIVACY, PRIVACY_EMAIL, PRIVACY_URL } from '../data/privacy.js';
import PagedBlocks from './PagedBlocks.jsx';
import RedeemPrompt from './RedeemPrompt.jsx';
import CloudAccount from './CloudAccount.jsx';
import { cloudVisible } from '../cloud/cloudConfig.js';
import MenuModal from './MenuModal.jsx';
import { NovoLogo, NovoStage, SaloonBack } from './novo/NovoKit.jsx';
import { useGameSpeed } from './useGameSpeed.js';
import { speedLabel } from '../engine/speedTiming.js';

function Slider({ id, label, value, onChange }) {
  const pct = Math.round(value * 100);
  return (
    <label htmlFor={id} className="block">
      <span className="flex items-center justify-between font-pixel text-[8px] text-bone-200">
        <span>{label}</span>
        <span className="text-brass-300">{pct}%</span>
      </span>
      <input
        id={id}
        type="range"
        min="0"
        max="100"
        step="5"
        value={pct}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        className="pixel-range mt-1.5 w-full"
        style={{ '--fill': `${pct}%` }}
      />
    </label>
  );
}

/** Um trecho da política: texto, negrito, código e o e-mail como link. */
function Rich({ chunks }) {
  return chunks.map((c, i) => {
    if (typeof c === 'string') return c;
    if (c.code) return <code key={i} className="privacy-code">{c.code}</code>;
    if (c.b === PRIVACY_EMAIL)
      return (
        <a key={i} className="privacy-link" href={`mailto:${PRIVACY_EMAIL}`}>
          {PRIVACY_EMAIL}
        </a>
      );
    return (
      <strong key={i} className="text-bone-50">
        {c.b}
      </strong>
    );
  });
}

/**
 * Patch 0.9.7: a Política de Privacidade dentro do jogo, em páginas (sem scroll), com o
 * endereço da versão pública no fim (a mesma da Google Play Console).
 */
function PrivacyPolicy({ onBack }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PagedBlocks className="privacy-pages min-h-0 flex-1" gap={8} label="Páginas da Política de Privacidade">
        <header data-keep>
          <p className="font-pixel text-[9px] leading-relaxed text-brass-300">{PRIVACY.title.toUpperCase()}</p>
          <p className="privacy-text text-bone-400">{PRIVACY.updated}</p>
        </header>
        <p className="privacy-text">
          <Rich chunks={PRIVACY.intro} />
        </p>
        {PRIVACY.sections.flatMap((section) => [
          <h3 key={section.title} className="privacy-heading" data-keep>
            {section.title}
          </h3>,
          ...(section.paragraphs ?? []).map((p, i) => (
            <p key={`${section.title}:p${i}`} className="privacy-text">
              <Rich chunks={p} />
            </p>
          )),
          ...(section.items ?? []).map((item, i) => (
            <p key={`${section.title}:i${i}`} className="privacy-text privacy-item">
              <Rich chunks={item} />
            </p>
          )),
        ])}
        <p className="privacy-text text-bone-400">
          Versão pública:{' '}
          <a className="privacy-link" href={PRIVACY_URL} target="_blank" rel="noopener noreferrer">
            {PRIVACY_URL.replace('https://', '')}
          </a>
        </p>
      </PagedBlocks>
      <button type="button" className="btn-pixel mt-3 w-full shrink-0" onClick={onBack}>
        VOLTAR ÀS OPÇÕES
      </button>
    </div>
  );
}

/**
 * Patch 0.9.3: sem scroll; em tela baixa as opções se repartem em páginas (PagedBlocks).
 * OPÇÕES: volume dos efeitos e da música, vibração, animações e resetar o progresso
 * (apaga a run salva e o Livro de Boteco; pede confirmação). Patch 0.9.7: no pé, a Política
 * de Privacidade (abre no lugar das opções, com VOLTAR).
 */
/** Versão 1.1.1: os gráficos: automático (leves só no Android), leves ou completos. */
const GRAPHICS_LABEL = { auto: 'AUTOMÁTICO', leve: 'LEVES', completo: 'COMPLETOS' };
const nextGraphics = (g) => (g === 'leve' ? 'completo' : g === 'completo' ? 'auto' : 'leve');

export default function OptionsPanel({ settings, onChange, onResetProgress, onTutorial }) {
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [redeem, setRedeem] = useState(false);
  const [cloud, setCloud] = useState(false);
  const [speed, cycleSpeed] = useGameSpeed();
  const set = (patch) => onChange({ ...settings, ...patch });
  if (privacy) return <PrivacyPolicy onBack={() => setPrivacy(false)} />;
  return (
    <PagedBlocks className="min-h-0 flex-1" gap={16} label="Páginas das opções">
      <Slider id="opt-sfx" label="EFEITOS (SFX)" value={settings.sfx} onChange={(sfx) => set({ sfx })} />
      <Slider id="opt-music" label="MÚSICA" value={settings.music} onChange={(music) => set({ music })} />
      <button
        type="button"
        className="btn-pixel w-full"
        data-tone={settings.haptics ? 'brass' : undefined}
        aria-pressed={settings.haptics}
        onClick={() => set({ haptics: !settings.haptics })}
      >
        VIBRAÇÃO: {settings.haptics ? 'LIGADA' : 'DESLIGADA'}
      </button>
      <button
        type="button"
        className="btn-pixel w-full"
        data-tone={settings.reducedMotion ? undefined : 'brass'}
        aria-pressed={!settings.reducedMotion}
        onClick={() => set({ reducedMotion: !settings.reducedMotion })}
      >
        ANIMAÇÕES: {settings.reducedMotion ? 'REDUZIDAS' : 'COMPLETAS'}
      </button>
      {/* versão 1.1.1: os gráficos (automático: leves no Android) */}
      <button type="button" className="btn-pixel w-full" data-tone={settings.graphics === 'completo' ? 'brass' : undefined} onClick={() => set({ graphics: nextGraphics(settings.graphics) })}>
        GRÁFICOS: {GRAPHICS_LABEL[settings.graphics] ?? GRAPHICS_LABEL.auto}
      </button>
      {/* versão 1.1: a velocidade da partida (a mesma do botão da mesa; guardada no aparelho) */}
      <button type="button" className="btn-pixel w-full" data-tone={speed > 1 ? 'brass' : undefined} onClick={cycleSpeed}>
        VELOCIDADE: {speedLabel(speed)}
      </button>
      {/* Versão 2.20: o visual novo (madeira) ou o clássico, para quem preferir o de antes */}
      <button
        type="button"
        className="btn-pixel w-full"
        data-tone={settings.visual === 'classico' ? undefined : 'brass'}
        aria-pressed={settings.visual !== 'classico'}
        onClick={() => set({ visual: settings.visual === 'classico' ? 'novo' : 'classico' })}
      >
        VISUAL: {settings.visual === 'classico' ? 'CLÁSSICO' : 'NOVO'}
      </button>
      {/* versão 4.1: a conta na nuvem (só na tela inicial: baixar o save no meio da run não pode) */}
      {onResetProgress && cloudVisible() && (
        <button type="button" className="btn-pixel w-full" data-tone="play" onClick={() => setCloud(true)}>
          <i className="px-cloud mr-2" aria-hidden="true" />
          SAVE NA NUVEM
        </button>
      )}
      {cloud && <CloudAccount onClose={() => setCloud(false)} />}
      {/* versão 3.7: o código de resgate */}
      <button type="button" className="btn-pixel w-full" onClick={() => setRedeem(true)}>
        CÓDIGO DE RESGATE
      </button>
      {redeem && <RedeemPrompt onClose={() => setRedeem(false)} />}
      {/* Patch 0.9.5: rever a partida de treino (só na tela inicial) */}
      {onTutorial && (
        <button type="button" className="btn-pixel w-full" onClick={onTutorial}>
          REVER O TREINO (VÔ JUCA)
        </button>
      )}
      {onResetProgress && (
        <div className="options-danger px-3 py-2.5">
          <p className="font-pixel text-[8px] leading-relaxed text-bone-300">RESETAR PROGRESSO</p>
          <p className="mt-1 font-term text-[16px] leading-tight text-bone-400">Apaga a run salva e o Livro de Boteco. As opções ficam.</p>
          {done ? (
            <p className="mt-2 font-pixel text-[8px] text-[#9fe08a]" role="status">
              PROGRESSO APAGADO.
            </p>
          ) : confirming ? (
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button type="button" className="btn-pixel btn-mini" onClick={() => setConfirming(false)}>
                CANCELAR
              </button>
              <button
                type="button"
                data-tone="blood"
                className="btn-pixel btn-mini"
                onClick={() => {
                  onResetProgress();
                  setConfirming(false);
                  setDone(true);
                }}
              >
                APAGAR TUDO
              </button>
            </div>
          ) : (
            <button type="button" data-tone="blood" className="btn-pixel btn-mini mt-2 w-full" onClick={() => setConfirming(true)}>
              RESETAR
            </button>
          )}
        </div>
      )}
      {/* Patch 0.9.7: discreto, no pé das opções */}
      <button type="button" className="text-action options-privacy font-pixel" onClick={() => setPrivacy(true)}>
        POLÍTICA DE PRIVACIDADE
      </button>
    </PagedBlocks>
  );
}


function NovoSlider({ label, value, onChange }) {
  const pct = Math.round(value * 100);
  return (
    <label className="q-sl">
      <span>{label}</span>
      <div className="q-track">
        <i style={{ width: `${pct}%` }} />
        <b style={{ left: `${pct}%` }} />
        <input type="range" min="0" max="100" step="5" value={pct} onChange={(e) => onChange(Number(e.target.value) / 100)} aria-label={label} />
      </div>
      <em>{pct}%</em>
    </label>
  );
}

function NovoSwitch({ label, text, on = true, onClick }) {
  return (
    <button type="button" className="q-tg" aria-pressed={on} onClick={onClick}>
      <span>{label}</span>
      <span className={`q-sw ${on ? '' : 'q-off'}`}>
        <span>{text}</span>
      </span>
    </button>
  );
}

/**
 * Versão 2.25, visual novo: as CONFIGURAÇÕES na placa de madeira (som, jogo, treino, política
 * de privacidade e resetar). As mesmas opções do painel antigo, mais VISUAL e PEDRAS ONLINE.
 */
export function SettingsNovo({ settings, onChange, onResetProgress, onTutorial, onClose, version }) {
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [redeem, setRedeem] = useState(false);
  const [cloud, setCloud] = useState(false);
  const [speed, cycleSpeed] = useGameSpeed();
  const set = (patch) => onChange({ ...settings, ...patch });
  return (
    <>
      <NovoStage kind="settings" bleed="#0d0805" label="Configurações" className="nvs-over">
        <SaloonBack size={896} x={0} y={-46} filter="brightness(1.32) saturate(1.45) contrast(1.06) sepia(0.16)" />
        <div className="q-dim" />
        <div className="q-topbar">
          <NovoLogo />
        </div>
        <div className="q-wood q-panel">
          <span className="q-brass q-tl" />
          <span className="q-brass q-tr" />
          <span className="q-brass q-bl" />
          <span className="q-brass q-br" />
          <div className="q-wood q-dark q-plate">CONFIGURAÇÕES</div>
          <div>
            <div className="q-inset q-group">
              <h4>SOM</h4>
              <NovoSlider label="EFEITOS" value={settings.sfx} onChange={(sfx) => set({ sfx })} />
              <NovoSlider label="MÚSICA" value={settings.music} onChange={(music) => set({ music })} />
            </div>
            <div className="q-inset q-group" style={{ marginTop: 8 }}>
              <h4>JOGO</h4>
              <NovoSwitch label="VIBRAÇÃO" text={settings.haptics ? 'LIGADA' : 'DESLIGADA'} on={settings.haptics} onClick={() => set({ haptics: !settings.haptics })} />
              <NovoSwitch label="ANIMAÇÕES" text={settings.reducedMotion ? 'REDUZIDAS' : 'COMPLETAS'} on={!settings.reducedMotion} onClick={() => set({ reducedMotion: !settings.reducedMotion })} />
              <NovoSwitch label="VELOCIDADE" text={speedLabel(speed)} on={speed > 1} onClick={cycleSpeed} />
              <NovoSwitch label="GRÁFICOS" text={GRAPHICS_LABEL[settings.graphics] ?? GRAPHICS_LABEL.auto} on={settings.graphics !== 'leve'} onClick={() => set({ graphics: nextGraphics(settings.graphics) })} />
              <NovoSwitch label="VISUAL" text={settings.visual === 'classico' ? 'CLÁSSICO' : 'NOVO'} on={settings.visual !== 'classico'} onClick={() => set({ visual: settings.visual === 'classico' ? 'novo' : 'classico' })} />
            </div>
          </div>
          <div>
            {onTutorial && (
              <button type="button" className="q-wood q-dark q-rowbtn" onClick={onTutorial}>
                <span className="q-rowico" aria-hidden="true">
                  ?
                </span>
                REVER O TREINO (VÔ JUCA)
              </button>
            )}
            {/* versão 4.1: a conta na nuvem */}
            {onResetProgress && cloudVisible() && (
              <button type="button" className="q-wood q-dark q-rowbtn" onClick={() => setCloud(true)}>
                <span className="q-rowico" aria-hidden="true">
                  <i className="px-cloud" />
                </span>
                SAVE NA NUVEM
              </button>
            )}
            {/* versão 3.7: o código de resgate */}
            <button type="button" className="q-wood q-dark q-rowbtn" onClick={() => setRedeem(true)}>
              <span className="q-rowico" aria-hidden="true">
                ★
              </span>
              CÓDIGO DE RESGATE
            </button>
            <button type="button" className="q-wood q-dark q-rowbtn" onClick={() => setPrivacy(true)}>
              <span className="q-rowico" aria-hidden="true">
                ≡
              </span>
              POLÍTICA DE PRIVACIDADE
            </button>
            {onResetProgress && (
              <div className="q-danger">
                <h5>RESETAR PROGRESSO</h5>
                <p>{done ? 'Progresso apagado.' : confirming ? 'Tem certeza? Não dá para desfazer.' : 'Apaga a run salva e a Coleção. As opções ficam.'}</p>
                {!done &&
                  (confirming ? (
                    <div className="q-two">
                      <button type="button" className="q-wood q-dark q-mini" onClick={() => setConfirming(false)}>
                        CANCELAR
                      </button>
                      <button
                        type="button"
                        className="q-blood"
                        onClick={() => {
                          onResetProgress();
                          setConfirming(false);
                          setDone(true);
                        }}
                      >
                        APAGAR TUDO
                      </button>
                    </div>
                  ) : (
                    <button type="button" className="q-blood" onClick={() => setConfirming(true)}>
                      APAGAR TUDO
                    </button>
                  ))}
              </div>
            )}
          </div>
        </div>
        <button type="button" className="q-wood q-btn q-backbtn" onClick={onClose}>
          ◀ VOLTAR
        </button>
        <p className="q-ver">v{version} · Criador: Gabriel Modenezzi</p>
      </NovoStage>
      {redeem && <RedeemPrompt onClose={() => setRedeem(false)} />}
      {cloud && <CloudAccount onClose={() => setCloud(false)} />}
      {privacy && (
        <MenuModal id="privacy-title" title="PRIVACIDADE" onClose={() => setPrivacy(false)}>
          <PrivacyPolicy onBack={() => setPrivacy(false)} />
        </MenuModal>
      )}
    </>
  );
}
