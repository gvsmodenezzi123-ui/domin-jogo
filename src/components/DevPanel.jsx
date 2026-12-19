import { CREATOR_FRAME_IDS, CREATOR_SKIN_IDS, LEGEND_FRAME_IDS, LEGEND_SKIN_IDS, MAX_LEVEL, WEARABLE_IDS } from '../engine/playerProgression.js';
import { updateOnlineProfile, useOnlineProfile } from '../pvp/onlineProfile.js';
import { useState } from 'react';
import { ENHANCEMENTS, ENHANCEMENT_IDS } from '../data/enhancedTiles.js';
import { getRarity } from '../data/rarities.js';
import { RELICS, RELIC_IDS } from '../data/relics.js';
import { modeOf } from '../data/difficulty.js';
import { maletaOf } from '../data/maletas.js';
import { challengeOf } from '../data/meta.js';
import { relicSlotsFor } from '../engine/loadout.js';
import { REGIONS } from '../data/campaign.js';
import { RIVALS } from '../data/rivals.js';
import { ENCOUNTERS, ENCOUNTER_IDS } from '../data/encounters.js';
import { TABLE_MODIFIERS, TABLE_MODIFIER_IDS } from '../data/tableModifiers.js';
import DominoTile from './DominoTile.jsx';
import { ACHIEVEMENT_IDS } from '../engine/achievements.js';
import RelicIcon from './RelicIcon.jsx';
import DevLab from './DevLab.jsx';

const PIPS = [0, 1, 2, 3, 4, 5, 6];

function PipPicker({ label, value, onChange }) {
  return (
    <div>
      <span className="dev-label">{label}</span>
      <div className="mt-1 grid grid-cols-7 gap-1" role="group" aria-label={label}>
        {PIPS.map((n) => (
          <button key={n} type="button" className="dev-num" aria-pressed={value === n} onClick={() => onChange(n)}>
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Painel de testes (secreto). Abre com 3 toques em "VOCÊ" (ou no título da tela
 * inicial, que libera o botão DEV ao lado da sua hotbar). O rival espera
 * enquanto o painel está aberto.
 */
export default function DevPanel({ state, onAction, onClose, blackUnlocked = false, onToggleBlack, silverUnlocked = false, onToggleSilver }) {
  const [a, setA] = useState(6);
  const [b, setB] = useState(6);
  const [enhancement, setEnhancement] = useState('nenhuma');
  const playing = state.phase === 'playing';
  const dev = (op, extra = {}) => onAction({ type: 'DEV', op, ...extra });
  const mine = state.relics.player;
  const slots = relicSlotsFor(state);
  const full = mine.length >= slots;
  // versão 3.5: a conta (nível e moedas)
  const account = useOnlineProfile();
  const [levelDraft, setLevelDraft] = useState(String(account.level));
  const [coinsDraft, setCoinsDraft] = useState(String(account.coins));
  const setLevel = (n) => {
    const level = Math.min(MAX_LEVEL, Math.max(1, Math.floor(Number.isFinite(n) ? n : account.level)));
    updateOnlineProfile({ level, xp: 0 });
    setLevelDraft(String(level));
  };
  const creatorOwned = (account.specialFrames ?? []).includes(CREATOR_FRAME_IDS[0]);
  const toggleCreator = () =>
    updateOnlineProfile(
      creatorOwned
        ? { specialFrames: [], equippedFrameLevel: account.equippedFrameLevel === CREATOR_FRAME_IDS[0] ? 0 : account.equippedFrameLevel }
        : { specialFrames: [...CREATOR_FRAME_IDS], equippedFrameLevel: CREATOR_FRAME_IDS[0] },
    );
  const creatorSkinOwned = (account.specialSkins ?? []).includes(CREATOR_SKIN_IDS[0]);
  const toggleCreatorSkin = () =>
    updateOnlineProfile(
      creatorSkinOwned
        ? { specialSkins: (account.specialSkins ?? []).filter((t) => t !== CREATOR_SKIN_IDS[0]), equippedTileSkin: account.equippedTileSkin === CREATOR_SKIN_IDS[0] ? null : account.equippedTileSkin }
        : { specialSkins: [...new Set([...(account.specialSkins ?? []), CREATOR_SKIN_IDS[0]])], equippedTileSkin: CREATOR_SKIN_IDS[0] },
    );
  // versão 1.2: a Pedra da Aurora (a exclusiva do desafio), para conferir no aparelho
  const auroraOwned = (account.specialSkins ?? []).includes('aurora');
  const toggleAurora = () =>
    updateOnlineProfile(
      auroraOwned
        ? { specialSkins: (account.specialSkins ?? []).filter((t) => t !== 'aurora'), equippedTileSkin: account.equippedTileSkin === 'aurora' ? null : account.equippedTileSkin }
        : { specialSkins: [...new Set([...(account.specialSkins ?? []), 'aurora'])], equippedTileSkin: 'aurora' },
    );
  // versão 4.1: as lendárias e as roupas da loja (para conferir sem abrir baú)
  const LEGEND_ALL = [...LEGEND_SKIN_IDS.map((t) => `pedra:${t}`), ...LEGEND_FRAME_IDS.map((l) => `moldura:${l}`), ...WEARABLE_IDS];
  const legendOwned = LEGEND_ALL.every((id) => account.ownedItems.includes(id));
  const toggleLegend = () =>
    updateOnlineProfile({ ownedItems: legendOwned ? account.ownedItems.filter((id) => !LEGEND_ALL.includes(id)) : [...new Set([...account.ownedItems, ...LEGEND_ALL])] });
  const setCoins = (n) => {
    const coins = Math.min(9999999, Math.max(0, Math.floor(Number.isFinite(n) ? n : account.coins)));
    updateOnlineProfile({ coins });
    setCoinsDraft(String(coins));
  };

  return (
    <div className="overlay-backdrop fixed inset-0 z-[80] flex items-end justify-center" role="dialog" aria-modal="true" aria-labelledby="dev-title">
      <div
        className="dev-card w-full max-w-[460px] overflow-y-auto px-4 pt-4"
        style={{ maxHeight: '90%', paddingBottom: 'max(env(safe-area-inset-bottom), 14px)' }}
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 id="dev-title" className="font-pixel text-[12px] text-[#bdf5da]">
              PAINEL DEV
            </h2>
            <p className="mt-1 font-term text-base leading-none text-bone-400">
              nó {state.run.node ?? '—'} · partida {state.run.match} · rodada {state.round} · vez: {state.turn === 'player' ? 'você' : 'rival'} · {state.phase}
            </p>
          </div>
          <button type="button" className="btn-pixel btn-mini" onClick={onClose}>
            FECHAR
          </button>
        </div>

        {/* Versão 1.1: o laboratório das mecânicas novas (só na partida offline) */}
        <DevLab state={state} onAction={onAction} onClose={onClose} />

        <section className="dev-section mt-3 pt-3" aria-labelledby="dev-tiles">
          <h3 id="dev-tiles" className="dev-label">
            GERAR PEDRA
          </h3>
          <div className="mt-2 flex gap-3">
            <div className="grid flex-1 gap-2">
              <PipPicker label="LADO A" value={a} onChange={setA} />
              <PipPicker label="LADO B" value={b} onChange={setB} />
            </div>
            <div className="flex w-[64px] shrink-0 items-center justify-center">
              <DominoTile
                values={[a, b]}
                unit={26}
                depth={3}
                enhancement={enhancement === 'nenhuma' ? null : enhancement}
              />
            </div>
          </div>
          <label className="mt-2 block">
            <span className="dev-label">APRIMORAMENTO</span>
            <select className="dev-select mt-1" value={enhancement} onChange={(e) => setEnhancement(e.target.value)}>
              <option value="nenhuma">Nenhuma</option>
              {ENHANCEMENT_IDS.map((id) => (
                <option key={id} value={id}>
                  {ENHANCEMENTS[id].name}
                </option>
              ))}
            </select>
          </label>
          {enhancement !== 'nenhuma' && (
            <p className="mt-1 font-term text-[15px] leading-tight text-bone-300">{ENHANCEMENTS[enhancement].description}</p>
          )}
          <button
            type="button"
            data-tone="brass"
            className="btn-pixel mt-2 w-full"
            disabled={!playing}
            onClick={() => dev('addTile', { a, b, enhancement })}
          >
            ADICIONAR À MÃO
          </button>
        </section>

        <section className="dev-section mt-3 pt-3" aria-labelledby="dev-relics">
          <h3 id="dev-relics" className="dev-label">
            TALISMÃS {mine.length}/{slots}
          </h3>
          <div className="mt-2 grid grid-cols-3 gap-1.5">
            {RELIC_IDS.map((id) => {
              const relic = RELICS[id];
              const on = mine.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  className="dev-relic"
                  style={{ '--rarity': getRarity(relic.rarity).color }}
                  aria-pressed={on}
                  disabled={!on && full}
                  title={relic.description}
                  onClick={() => dev('toggleRelic', { id })}
                >
                  <RelicIcon relic={relic} size={24} className="shrink-0" />
                  <span className="min-w-0">{relic.short}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="dev-section mt-3 pt-3" aria-labelledby="dev-rival">
          <h3 id="dev-rival" className="dev-label">
            PULAR PARA O NÓ (RIVAL)
          </h3>
          <label className="mt-1 block">
            <span className="sr-only">Trocar rival</span>
            <select
              className="dev-select"
              value={state.rivalId}
              onChange={(e) => onAction({ type: 'DEV', op: 'setRival', rivalId: e.target.value })}
            >
              {/* versão 1.4: os candidatos da teia v3 e os chefes sorteados de cada região */}
              {REGIONS.map((region) => (
                <optgroup key={region.id} label={`${region.id}. ${region.name}`}>
                  {[...region.pool, ...region.bosses].map((id, i) => (
                    <option key={id} value={id}>
                      {i + 1}. {RIVALS[id].name} — {RIVALS[id].title}
                      {RIVALS[id].boss ? ' (CHEFE)' : ''}
                    </option>
                  ))}
                </optgroup>
              ))}
              {/* versão 2.13: o chefe secreto também (para ver a mesa das velas) */}
              <optgroup label="SEGREDO">
                <option value="donoDaNoite">{RIVALS.donoDaNoite.name} — {RIVALS.donoDaNoite.title}</option>
              </optgroup>
              <optgroup label="Secreto">
                <option value="donoDaNoite">19. {RIVALS.donoDaNoite.name} — {RIVALS.donoDaNoite.title}</option>
              </optgroup>
            </select>
          </label>
          <button type="button" data-tone="brass" className="btn-pixel mt-2 w-full" disabled={!playing} onClick={() => dev('winMatch')}>
            VENCER O NÓ (VOLTA AO MAPA)
          </button>
          {/* Patch 0.9.4: regra de mesa na partida em andamento */}
          <label className="mt-2 block">
            <span className="dev-label">REGRA DA MESA</span>
            <select
              className="dev-select mt-1"
              value={state.tableMod ?? ''}
              disabled={!playing}
              onChange={(e) => dev('setTableMod', { id: e.target.value || null })}
            >
              <option value="">Nenhuma</option>
              {TABLE_MODIFIER_IDS.map((id) => (
                <option key={id} value={id}>
                  {TABLE_MODIFIERS[id].name}
                </option>
              ))}
            </select>
          </label>
        </section>

        <section className="dev-section mt-3 pt-3" aria-labelledby="dev-stops">
          <h3 id="dev-stops" className="dev-label">
            ENTRAR DIRETO (REGIÃO ATUAL)
          </h3>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <button type="button" data-tone="shop" className="btn-pixel btn-mini" onClick={() => dev('openStop', { kind: 'shop' })}>
              LOJA DO VALTINHO
            </button>
            <button type="button" data-tone="blood" className="btn-pixel btn-mini" onClick={() => dev('openStop', { kind: 'black' })}>
              MERCADO NEGRO
            </button>
            <button type="button" data-tone="play" className="btn-pixel btn-mini" onClick={() => dev('openStop', { kind: 'coins' })}>
              SEU TIÃO
            </button>
          </div>
          {/* Patch 0.9.4: os dilemas do nó [?] (só nas runs da teia nova) */}
          <div className="mt-2 grid grid-cols-2 gap-2">
            {ENCOUNTER_IDS.map((id) => (
              <button key={id} type="button" data-tone="brass" className="btn-pixel btn-mini" onClick={() => dev('openStop', { kind: 'event', encounter: id })}>
                [?] {ENCOUNTERS[id].title.toUpperCase()}
              </button>
            ))}
          </div>
        </section>

        <section className="dev-section mt-3 pt-3" aria-labelledby="dev-mode">
          <h3 id="dev-mode" className="dev-label">
            ESTA RUN: {maletaOf(state.maleta).short} · {modeOf(state.mode).name}
            {state.challenge ? ` · ${challengeOf(state.challenge).name.toUpperCase()}` : ''}
          </h3>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" data-tone={blackUnlocked ? 'blood' : 'brass'} className="btn-pixel btn-mini" onClick={onToggleBlack}>
              {blackUnlocked ? 'TRANCAR PEÇAS PRETAS' : 'LIBERAR PEÇAS PRETAS'}
            </button>
            <button type="button" data-tone={silverUnlocked ? 'blood' : 'brass'} className="btn-pixel btn-mini" onClick={onToggleSilver}>
              {silverUnlocked ? 'TRANCAR PEÇAS PRATEADAS' : 'LIBERAR PEÇAS PRATEADAS'}
            </button>
            <button type="button" data-tone="brass" className="btn-pixel btn-mini" onClick={() => onAction({ op: 'capsAdd' })}>
              +10 TAMPINHAS
            </button>
            <button type="button" data-tone="play" className="btn-pixel btn-mini" onClick={() => onAction({ op: 'metaUnlockAll' })}>
              LIBERAR MALETAS E DESAFIOS
            </button>
            <button type="button" data-tone="blood" className="btn-pixel btn-mini" onClick={() => onAction({ op: 'metaReset' })}>
              ZERAR TAMPINHAS E META
            </button>
          </div>
          <button type="button" data-tone="blood" className="btn-pixel btn-mini mt-2 w-full" onClick={() => dev('secretReveal')}>
            REVELAR O DONO DA NOITE (NÓ 19)
          </button>
          {/* versão 1.0.2 */}
          <button type="button" data-tone="blood" className="btn-pixel btn-mini mt-2 w-full" onClick={() => dev('donoDemon')}>
            DONO: FORMA VERDADEIRA (NA MESA DELE)
          </button>
          <button type="button" data-tone="brass" className="btn-pixel btn-mini mt-2 w-full" onClick={() => dev('endlessLoop')}>
            MODO INFINITO: PRÓXIMA VOLTA
          </button>
          {/* Patch 0.9.5: o próximo NOVO JOGO senta com o Vô Juca de novo */}
          <button type="button" data-tone="brass" className="btn-pixel btn-mini mt-2 w-full" onClick={() => onAction({ op: 'tutorialAgain' })}>
            TREINO DO VÔ JUCA NO PRÓXIMO NOVO JOGO
          </button>
        </section>

        <section className="dev-section mt-3 pt-3" aria-labelledby="dev-ach">
          <h3 id="dev-ach" className="dev-label">
            CONQUISTAS · {state.unlocks.length}/{ACHIEVEMENT_IDS.length} TALISMÃS LIBERADOS
          </h3>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" data-tone="brass" className="btn-pixel btn-mini" disabled={state.unlocks.length >= ACHIEVEMENT_IDS.length} onClick={() => onAction({ op: 'achievementNext' })}>
              LIBERAR A PRÓXIMA
            </button>
            <button type="button" data-tone="blood" className="btn-pixel btn-mini" onClick={() => onAction({ op: 'achievementReset' })}>
              ZERAR CONQUISTAS
            </button>
          </div>
        </section>

        {/* versão 3.5: a conta (nível e moedas da conta, as do perfil/online/loja) */}
        <section className="dev-section mt-3 pt-3" aria-labelledby="dev-conta">
          <h3 id="dev-conta" className="dev-label">
            CONTA · NÍVEL E MOEDAS
          </h3>
          <div className="dev-conta mt-2">
            <span className="dev-label">NÍVEL</span>
            <div className="dev-stepper">
              <button type="button" className="btn-pixel btn-mini" onClick={() => setLevel(account.level - 1)} disabled={account.level <= 1}>
                −
              </button>
              <input className="dev-select dev-num-input" type="number" min={1} max={MAX_LEVEL} value={levelDraft} onChange={(e) => setLevelDraft(e.target.value)} onBlur={() => setLevel(Number(levelDraft))} onKeyDown={(e) => e.key === 'Enter' && setLevel(Number(levelDraft))} aria-label="Nível" />
              <button type="button" className="btn-pixel btn-mini" onClick={() => setLevel(account.level + 1)} disabled={account.level >= MAX_LEVEL}>
                +
              </button>
              {[1, 5, 10, 25, 50].map((n) => (
                <button key={n} type="button" className="dev-num" aria-pressed={account.level === n} onClick={() => setLevel(n)}>
                  {n}
                </button>
              ))}
            </div>
            <span className="dev-label mt-2 block">MOEDAS</span>
            <div className="dev-stepper">
              <input className="dev-select dev-num-input is-wide" type="number" min={0} max={9999999} value={coinsDraft} onChange={(e) => setCoinsDraft(e.target.value)} onBlur={() => setCoins(Number(coinsDraft))} onKeyDown={(e) => e.key === 'Enter' && setCoins(Number(coinsDraft))} aria-label="Moedas" />
              {[0, 500, 1000, 5000, 20000].map((n) => (
                <button key={n} type="button" className="dev-num" aria-pressed={account.coins === n} onClick={() => setCoins(n)}>
                  {n}
                </button>
              ))}
            </div>
            {/* versão 4.1: a Moldura do Criador só sai daqui */}
            <span className="dev-label mt-2 block">MOLDURA DO CRIADOR</span>
            <div className="dev-stepper">
              <button type="button" className="btn-pixel btn-mini" aria-pressed={creatorOwned} onClick={toggleCreator}>
                {creatorOwned ? 'TIRAR DA CONTA' : 'DAR E EQUIPAR'}
              </button>
            </div>
            {/* versão 4.1: a Pedra do Criador também */}
            <span className="dev-label mt-2 block">PEDRA DO CRIADOR</span>
            <div className="dev-stepper">
              <button type="button" className="btn-pixel btn-mini" aria-pressed={creatorSkinOwned} onClick={toggleCreatorSkin}>
                {creatorSkinOwned ? 'TIRAR DA CONTA' : 'DAR E EQUIPAR'}
              </button>
            </div>
            {/* versão 1.2: a Pedra da Aurora (a do desafio) */}
            <span className="dev-label mt-2 block">PEDRA DA AURORA</span>
            <div className="dev-stepper">
              <button type="button" className="btn-pixel btn-mini" aria-pressed={auroraOwned} onClick={toggleAurora}>
                {auroraOwned ? 'TIRAR DA CONTA' : 'DAR E EQUIPAR'}
              </button>
            </div>
            <span className="dev-label mt-2 block">LENDÁRIAS E ROUPAS DA LOJA</span>
            <div className="dev-stepper">
              <button type="button" className="btn-pixel btn-mini" aria-pressed={legendOwned} onClick={toggleLegend}>
                {legendOwned ? 'TIRAR DA CONTA' : 'DAR TUDO'}
              </button>
            </div>
          </div>
        </section>

        <section className="dev-section mt-3 pt-3" aria-labelledby="dev-res">
          <h3 id="dev-res" className="dev-label">
            RECURSOS E MESA
          </h3>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" className="btn-pixel" onClick={() => dev('addCoins', { amount: 10 })}>
              +10 MOEDAS
            </button>
            <button type="button" className="btn-pixel" onClick={() => dev('resetHearts')}>
              RESETAR VIDAS
            </button>
            <button type="button" data-tone="blood" className="btn-pixel" disabled={!playing} onClick={() => dev('damageTioZe')}>
              −1 VIDA RIVAL
            </button>
            <button type="button" data-tone="blood" className="btn-pixel" disabled={!playing} onClick={() => dev('damagePlayer')}>
              −1 VIDA EM VOCÊ
            </button>
            <button type="button" data-tone="blood" className="btn-pixel" disabled={!playing} onClick={() => dev('killPlayer')}>
              SE MATAR
            </button>
            <button type="button" className="btn-pixel" disabled={!playing} onClick={() => dev('emptyTioZeHand')}>
              ESVAZIAR MÃO DO RIVAL
            </button>
            <button type="button" className="btn-pixel" disabled={!playing} onClick={() => dev('fillBoard', { count: 24 })}>
              ENCHER A MESA
            </button>
            <button type="button" className="btn-pixel" disabled={!playing} onClick={() => dev('clearBoard')}>
              LIMPAR MESA
            </button>
            <button type="button" data-tone="blood" className="btn-pixel" disabled={!playing} onClick={() => dev('forceTranca')}>
              FORÇAR TRANCA
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
