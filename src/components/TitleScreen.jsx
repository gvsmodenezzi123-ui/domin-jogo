import { useState, useSyncExternalStore } from 'react';
import { REGIONS } from '../data/campaign.js';
import { generateCampaign } from '../engine/campaignMap.js';
import { getRival } from '../data/rivals.js';
import { maletaOf } from '../data/maletas.js';
import { challengeOf } from '../data/meta.js';
import { loadChallenges, loadMetaProgress, loadSeenMaletas, loadUnlockedMaletas, subscribeMeta } from '../engine/meta.js';
import BotecoBackdrop from './BotecoBackdrop.jsx';
import BuxariaLogo from './BuxariaLogo.jsx';
import CaseCounter from './CaseCounter.jsx';
import ChallengesModal from './ChallengesModal.jsx';
import CollectionBook, { CollectionNovo } from './CollectionBook.jsx';
import MenuModal from './MenuModal.jsx';
import OptionsPanel, { SettingsNovo } from './OptionsPanel.jsx';
import LampRig from './LampRig.jsx';
import PagedBlocks from './PagedBlocks.jsx';
import AccountStatsModal from './AccountStatsModal.jsx';
import TitleLand from './TitleLand.jsx';
import GlobalProfileHud from './GlobalProfileHud.jsx';
import { useLandscape } from './useLandscape.js';
import { BookIcon, GearIcon, LedgerIcon } from './art/SceneArt.jsx';
import { sound } from '../engine/audioSynth.js';
import { haptic } from '../engine/progress.js';

function isStandalone() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function isIOS() {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

const AFTER_STOP = { shop: 'saiu da loja', black: 'saiu do beco', coins: 'passou pelo Seu Tião', event: 'passou por um imprevisto' };

/** "Região 2 · andar 3 · Loja do Valtinho · 4♥ · $17" a partir do save (a teia sai da semente). */
function saveSummary(save) {
  const node = save.node ? generateCampaign(save.seed ?? 0, save.map ?? 1).byId.get(save.node) : null;
  const loop = save.loop > 0 ? `Volta ${save.loop + 1} · ` : '';
  const where = node ? `${loop}Região ${node.region}/${REGIONS.length} · andar ${node.floor}` : save.loop > 0 ? `Volta ${save.loop + 1} · entrada` : 'Entrada do boteco';
  let what = '';
  if (save.resume === 'shop') what = 'na loja';
  else if (save.resume === 'blackMarket') what = 'no Mercado Negro';
  else if (node?.rivalId && !save.cleared.includes(node.id)) what = getRival(node.rivalId).name;
  else if (node && node.type !== 'combat' && node.type !== 'boss') what = AFTER_STOP[node.type] ?? '';
  else if (node) what = `${getRival(node.rivalId).name} vencido`;
  const kit = [save.maleta && save.maleta !== 'classica' ? maletaOf(save.maleta).short.toLowerCase() : null, save.mode === 'hard' ? 'Peças Pretas' : save.mode === 'inferno' ? 'Peças Prateadas' : null, challengeOf(save.challenge)?.name]
    .filter(Boolean)
    .join(', ');
  return [kit || null, where, what, `${save.hearts}♥`, `$${save.coins}`].filter(Boolean).join(' · ');
}

/** O resumo curto da run salva, na pedra do CONTINUAR deitado (o rival já aparece sentado na mesa). */
function landSummary(save) {
  const node = save.node ? generateCampaign(save.seed ?? 0, save.map ?? 1).byId.get(save.node) : null;
  const where = node ? `Região ${node.region} · andar ${node.floor}` : 'Entrada do boteco';
  return [where, `${save.hearts}♥`, `$${save.coins}`].join(' · ');
}

/** Quem espera você na mesa da tela inicial: o rival da run salva, ou o Tio Zé. */
function waitingRival(save) {
  const node = save?.node ? generateCampaign(save.seed ?? 0, save.map ?? 1).byId.get(save.node) : null;
  return getRival(node?.rivalId ?? 'tioZe');
}

/** A versão do jogo, no rodapé e nos créditos. */
// versão 1.0: o lançamento (a contagem recomeça do 1.0; o versionCode do Android segue subindo)
const GAME_VERSION = '1.0.1';

/** Chave das maletas e desafios liberados (muda quando a meta muda). */
function metaSnapshot() {
  return `${loadUnlockedMaletas().join(',')}|${loadChallenges().unlocked.join(',')}`;
}

/**
 * Escolha depois do JOGAR, no mesmo lugar, só em texto: CONTINUAR (dourado se há run
 * salva, apagado se não), NOVO JOGO, DESAFIOS (Patch 0.8.0) e VOLTAR. Com run salva, o
 * NOVO JOGO pede confirmação ali mesmo, também em texto.
 */
function PlayChoices({ save, onNewGame, onContinue, onChallenges, hasChallenges, onBack, onTap, onOnline, onQuick = null, quickLocked = false, onShop = null }) {
  const [confirm, setConfirm] = useState(false);
  const summary = save ? saveSummary(save) : null;
  if (confirm) {
    return (
      <div className="title-choices">
        <p className="title-confirm">Começar do zero apaga a run salva.</p>
        <button type="button" className="case-bone-tab case-bone-danger" onClick={onNewGame}>
          APAGAR E COMEÇAR
        </button>
        <button
          type="button"
          className="case-close-tab"
          onClick={() => {
            onTap?.();
            setConfirm(false);
          }}
        >
          VOLTAR
        </button>
      </div>
    );
  }
  return (
    <div className="title-choices">
      <button type="button" className={`case-bone-tab ${save ? 'case-bone-gold' : ''}`} disabled={!save} onClick={onContinue}>
        CONTINUAR
        <span className="title-choice-note">{summary ?? 'Nenhuma run salva'}</span>
      </button>
      <button
        type="button"
        className={`case-bone-tab ${save ? '' : 'case-bone-gold'}`}
        onClick={
          save
            ? () => {
                onTap?.();
                setConfirm(true);
              }
            : onNewGame
        }
      >
        {save ? 'NOVA CAMPANHA' : 'CAMPANHA'}
      </button>
      {/* versão 3.0: a partida rápida (libera no NV 5) */}
      {onQuick && (
        <button type="button" className={`case-bone-tab ${quickLocked ? 'menu-btn-locked' : ''}`} aria-disabled={quickLocked || undefined} onClick={onQuick}>
          PARTIDA RÁPIDA
          {quickLocked && <span className="title-choice-note">Desbloqueia no Nível 5</span>}
        </button>
      )}
      {/* Patch PvP: a mesa online (sala privada com ID) */}
      {onOnline && (
        <button type="button" className="case-bone-tab title-choice-online" onClick={onOnline}>
          MESA ONLINE
        </button>
      )}
      {onShop && (
        <button type="button" className="case-bone-tab" onClick={onShop}>
          LOJA
        </button>
      )}
      <button type="button" className={`case-bone-tab ${hasChallenges ? '' : 'title-choice-dim'}`} onClick={onChallenges}>
        DESAFIOS
      </button>
      <button type="button" className="case-close-tab" onClick={onBack}>
        FECHAR
      </button>
    </div>
  );
}

/**
 * Versão 1.5: a caixa de madeira na mesa. Fechada, é o JOGAR entalhado na tampa, com o fecho
 * de latão; tocar estala o fecho e a tampa sobe, mostrando o forro de veludo com as escolhas em
 * plaquinhas de osso. FECHAR baixa a tampa de novo.
 */
function PlayCase({ open, onOpen, children }) {
  return (
    <div className={`play-case ${open ? 'is-open' : ''}`}>
      <div className="play-case-inside" inert={!open}>
        {children}
      </div>
      <button type="button" className="play-case-lid" onClick={onOpen} inert={open}>
        <span className="play-case-corner play-case-corner-tl" aria-hidden="true" />
        <span className="play-case-corner play-case-corner-tr" aria-hidden="true" />
        <span className="play-case-title">JOGAR</span>
        <span className="play-case-latch" aria-hidden="true" />
      </button>
    </div>
  );
}

function Credits() {
  // Patch 0.9.3: um parágrafo por bloco; o que não cabe vai para a página seguinte
  return (
    <PagedBlocks className="min-h-0 flex-1 text-center font-term text-[18px] leading-tight text-bone-200" gap={12} label="Páginas dos créditos">
      <p>
        <span className="block font-pixel text-[9px] text-brass-300">BUXARIA · VERSÃO {GAME_VERSION}</span>
        Dominó de boteco, um contra um, até alguém zerar os corações.
      </p>
      <p>
        <span className="block font-pixel text-[8px] text-bone-400">CRIADOR</span>
        Gabriel Modenezzi
      </p>
      <p>
        <span className="block font-pixel text-[8px] text-bone-400">NA MESA</span>
        Tio Zé, Seu Arlindo, Beto Cigano, o Comendador, a Dona Odete e mais 23 figuras da noite. Quem ensina os novatos é o Vô Juca. A cada run, 15 deles sentam à mesa, numa teia de caminhos que muda sempre. No beco, o Corvo da Madrugada; no engradado, o Seu Tião das Moedas. E dizem que, para quem carrega almas demais, a noite tem mais uma mesa.
      </p>
      <p>
        <span className="block font-pixel text-[8px] text-bone-400">SOM</span>
        Quase tudo sintetizado na hora (Web Audio); a respiração do dano é gravada.
      </p>
      <p>
        <span className="block font-pixel text-[8px] text-bone-400">FEITO COM</span>
        React, Vite, Tailwind e muita pedra batida.
      </p>
      <p className="text-bone-400">Jogue com moderação. O boteco fecha às 2h.</p>
    </PagedBlocks>
  );
}

/**
 * Tela inicial (Patch 0.5.5): limpa e de cinema. Lâmpada balançando, o logo BUXARIA em
 * SVG e, no centro, só a palavra JOGAR. O crédito do criador fica discreto no canto de
 * baixo, ao lado da versão (Patch 0.8.0).
 * Tocar em JOGAR troca a palavra, no mesmo lugar, por CONTINUAR / NOVO JOGO / VOLTAR.
 * Coleções (livro) e Opções (engrenagem) viram ícones nos cantos de cima.
 * O primeiro toque também destrava o áudio no iOS. 3 toques no logo liberam o painel DEV.
 */
/** Versão 2.0: onde o vidro das garrafas da prateleira pisca (x %, y %, atraso em s). */
const TITLE_GLINTS = [
  [4, 36.5, 0],
  [13, 37.2, 1.4],
  [24, 36, 2.6],
  [7, 48, 0.8],
  [17, 47, 2.1],
  [27, 47.6, 3.3],
];

export default function TitleScreen({
  save,
  onNewGame,
  onContinue,
  settings,
  onSettings,
  onResetProgress,
  collection,
  onSecretTap,
  onTap,
  devUnlocked = false,
  blackUnlocked = false,
  silverUnlocked = false,
  startPicking = false,
  tutorialPending = false,
  onTutorial,
  onOnline = null,
  onQuick = null,
  quickLocked = false,
  onProfile = null,
  onShop = null,
}) {
  const [modal, setModal] = useState(null);
  const [choosing, setChoosing] = useState(Boolean(startPicking));
  // Patch 0.8.0: NOVO JOGO abre o Balcão de Maletas ({ challenge } ou false)
  const [picking, setPicking] = useState(startPicking || false);
  // maletas e desafios liberados (relidos quando a meta muda)
  const metaKey = useSyncExternalStore(subscribeMeta, metaSnapshot, () => '');
  // versão 2.11: deitada, a tela inicial é o salão do boteco (TitleLand)
  const landscape = useLandscape();
  const showInstallHint = isIOS() && !isStandalone();
  const open = (id) => {
    onTap?.();
    setModal(id);
  };
  const close = () => {
    onTap?.();
    setModal(null);
  };
  const startChoosing = () => {
    onTap?.();
    // o fecho de latão estala e a tampa sobe
    sound.playCaseOpen();
    haptic([12, 40, 12]);
    setChoosing(true);
  };
  const back = () => {
    onTap?.();
    sound.playCaseClose();
    setChoosing(false);
  };
  const openCases = () => {
    onTap?.();
    setPicking({ challenge: null });
  };
  // Patch 0.9.5: o 1º NOVO JOGO senta direto na mesa de treino do Vô Juca (o Balcão vem depois)
  const newGame = tutorialPending && onTutorial ? () => onTutorial({ replay: false }) : openCases;
  const replayTutorial = onTutorial
    ? () => {
        setModal(null);
        onTutorial({ replay: true });
      }
    : null;
  const playChallenge = (challenge) => {
    onTap?.();
    setModal(null);
    setPicking({ challenge });
  };
  const closeCases = () => {
    onTap?.();
    setPicking(false);
  };

  // versão 2.25: no visual novo, deitado, as CONFIGURAÇÕES e a COLEÇÃO são telas inteiras
  const novoLand = landscape && settings?.visual !== 'classico';
  const modals = (
    <>
      {modal === 'options' && novoLand && <SettingsNovo settings={settings} onChange={onSettings} onResetProgress={onResetProgress} onTutorial={replayTutorial} onClose={close} version={GAME_VERSION} />}
      {modal === 'options' && !novoLand && (
        <MenuModal id="options-title" title="OPÇÕES" onClose={close}>
          <OptionsPanel settings={settings} onChange={onSettings} onResetProgress={onResetProgress} onTutorial={replayTutorial} />
        </MenuModal>
      )}
      {/* deitado, o livro abre inteiro na mesa (com o FECHAR dele) */}
      {modal === 'book' && novoLand && <CollectionNovo collection={collection} onClose={close} />}
      {modal === 'book' && landscape && !novoLand && <CollectionBook collection={collection} onClose={close} />}
      {modal === 'book' && !landscape && (
        <MenuModal id="book-title" title="LIVRO DE BOTECO" onClose={close} wide variant="leather">
          <CollectionBook collection={collection} />
        </MenuModal>
      )}
      {modal === 'stats' && <AccountStatsModal onClose={close} />}
      {modal === 'credits' && (
        <MenuModal id="credits-title" title="CRÉDITOS DA MESA" onClose={close}>
          <Credits />
        </MenuModal>
      )}
      {modal === 'challenges' && (
        <MenuModal id="challenges-title" title="DESAFIOS" onClose={close}>
          <ChallengesModal onPlay={playChallenge} />
        </MenuModal>
      )}
      {picking && (
        <CaseCounter
          unlocked={loadUnlockedMaletas()}
          seen={loadSeenMaletas()}
          blackUnlocked={blackUnlocked}
          silverUnlocked={silverUnlocked}
          progress={loadMetaProgress()}
          challenge={picking.challenge ?? null}
          onStart={onNewGame}
          onBack={closeCases}
        />
      )}
    </>
  );

  if (landscape) {
    return (
      <>
        <TitleLand
          save={save}
          summary={save ? landSummary(save) : null}
          rival={waitingRival(save)}
          onNewGame={newGame}
          onContinue={onContinue}
          onChallenges={() => open('challenges')}
          hasChallenges={metaKey.split('|')[1] !== ''}
          onOnline={onOnline}
          onQuick={onQuick}
          quickLocked={quickLocked}
          onProfile={onProfile}
          onShop={onShop}
          onTap={onTap}
          onOpen={open}
          onSecretTap={onSecretTap}
          devUnlocked={devUnlocked}
          showInstallHint={showInstallHint}
          version={GAME_VERSION}
          visual={settings?.visual}
        />
        {modals}
      </>
    );
  }

  return (
    <main
      className="title-screen relative flex h-full flex-col items-center overflow-hidden px-6 text-center"
      style={{
        paddingTop: 'max(env(safe-area-inset-top), 0px)',
        paddingBottom: 'max(env(safe-area-inset-bottom), 16px)',
      }}
    >
      {/* Versão 1.5: o boteco pintado atrás (azulejo, garrafas, janela com chuva e a mesa) */}
      <BotecoBackdrop scene="title" className="absolute inset-0 z-0" />
      <div aria-hidden="true" className="title-rain pointer-events-none absolute z-[1]" />
      <div aria-hidden="true" className="title-dust pointer-events-none absolute inset-0 z-[4]" />
      {/* Versão 2.0: o vidro das garrafas brilha quando o facho da lâmpada passa */}
      <div aria-hidden="true" className="title-glints pointer-events-none absolute inset-0 z-[4]">
        {TITLE_GLINTS.map(([x, y, delay]) => (
          <i key={`${x}-${y}`} style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${delay}s` }} />
        ))}
      </div>
      {/* candeeiro preso no teto: balança de verdade (pivô no fio) e o facho varre
          o logo; quando a lâmpada falha, o salão inteiro escurece */}
      <LampRig part="light" lamp={120} cord={40} beamWidth={380} className="z-[4]" />
      <div aria-hidden="true" className="room-flicker pointer-events-none absolute inset-0 z-[2]" />
      <LampRig part="body" lamp={120} cord={40} beamWidth={380} className="z-[3]" />

      {/* ícones nos cantos: Coleções (livro), Estatísticas da Conta (caderno de fiado,
          Patch 0.9.1) e Opções (engrenagem de latão) */}
      <div className="title-corners" aria-label="Atalhos">
        <div className="title-corner-group title-plank">
          <button type="button" className="icon-btn title-icon title-pinned" onClick={() => open('book')} aria-label="Coleções: Livro de Boteco">
            <BookIcon className="h-10 w-10" />
          </button>
          <button type="button" className="icon-btn title-icon title-pinned title-pinned-b" onClick={() => open('stats')} aria-label="Estatísticas da conta: Caderno de Fiado">
            <LedgerIcon className="h-10 w-10" />
          </button>
        </div>
        <div className="title-plank">
          <button type="button" className="icon-btn title-icon" onClick={() => open('options')} aria-label="Opções">
            <GearIcon className="h-10 w-10" />
          </button>
        </div>
      </div>

      {/* espaço da lâmpada no topo (ela fica por cima, fora do fluxo) */}
      <div aria-hidden="true" className="title-lamp-space shrink-0" />

      <div className={`title-head relative z-[5] flex w-full flex-col items-center ${choosing ? 'is-dim' : ''}`}>
        <h1 className="w-full">
          <BuxariaLogo skin="wood" className="title-logo-svg mx-auto" onClick={onSecretTap} />
        </h1>
        <p className="title-tagline">
          DOMINÓ DE <span className="title-tagline-mark">BOTECO</span> · UM CONTRA UM
        </p>
      </div>

      {/* o terço de baixo é a mesa: a caixa JOGAR repousa nela e abre como menu */}
      <nav className="title-deck relative z-[5] flex w-full flex-1 flex-col items-center justify-end" aria-label="Menu principal">
        <PlayCase open={choosing} onOpen={startChoosing}>
          {choosing && (
            <PlayChoices
              save={save}
              onNewGame={newGame}
              onContinue={onContinue}
              onChallenges={() => open('challenges')}
              hasChallenges={metaKey.split('|')[1] !== ''}
              onBack={back}
              onTap={onTap}
              onOnline={onOnline}
              onQuick={onQuick}
              quickLocked={quickLocked}
              onShop={onShop}
            />
          )}
        </PlayCase>
      </nav>

      {/* versão 3.0: a conta no canto de cima à direita */}
      {onProfile && <GlobalProfileHud onProfile={onProfile} className="is-fixed" />}
      <footer className="relative z-[5] flex w-full flex-col items-center gap-1">
        {showInstallHint && <p className="font-term text-base text-bone-400">Tela cheia: Compartilhar → Adicionar à Tela de Início.</p>}
        {/* o crédito do criador mora discreto no canto de baixo; tocar abre os créditos */}
        <div className="title-footer-row">
          <button type="button" className="text-action title-credit" onClick={() => open('credits')}>
            Criador: Gabriel Modenezzi
          </button>
          <p className="title-version">
            VERSÃO {GAME_VERSION}{devUnlocked && <span className="text-[#8fd6b4]"> · DEV</span>}
          </p>
        </div>
      </footer>

      {modals}
    </main>
  );
}
