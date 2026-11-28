import { useState } from 'react';
import DominoTile from '../components/DominoTile.jsx';
import { TileSkinContext } from '../components/tileSkin.js';
import { FRAMES, SHOP_FRAMES, TILE_SKINS, getXpForNextLevel, MAX_LEVEL } from '../engine/onlineProgression.js';
import { TABLE_FACES } from '../table/seats.js';
import { RIVALS } from '../data/rivals.js';
import { OnlineAvatar } from './OnlineAvatar.jsx';
import { npcFace, updateOnlineProfile, useOnlineProfile } from './onlineProfile.js';

const TABS = [
  { id: 'nivel', label: 'MOLDURAS' },
  { id: 'vendinha', label: 'DA VENDINHA' },
  { id: 'pedras', label: 'PEDRAS' },
];

const faceName = (id) => String(RIVALS[id]?.name ?? id).toUpperCase();

/**
 * Versão 2.51: o perfil do online (a lousa do hub): o seu retrato na moldura equipada, o nível,
 * a experiência e a carteira; o seletor de rosto (um personagem do jogo, até chegar o criador de
 * personagem) e as 10 molduras (as que ainda não abriram mostram o nível que falta).
 */
export default function ProfilePanel({ onClose, onTap }) {
  const p = useOnlineProfile();
  const [tab, setTab] = useState('nivel');
  const face = npcFace(p.selectedNpcId);
  const need = getXpForNextLevel(p.level);
  const pct = need === 0 ? 100 : Math.round((p.xp / need) * 100);
  const unlocked = new Set(p.unlockedFrames);
  const cycle = (dir) => {
    onTap?.();
    const at = TABLE_FACES.indexOf(face);
    updateOnlineProfile({ selectedNpcId: TABLE_FACES[(at + dir + TABLE_FACES.length) % TABLE_FACES.length] });
  };
  const equip = (level) => {
    onTap?.();
    updateOnlineProfile({ equippedFrameLevel: level });
  };
  return (
    <div className="overlay-backdrop animate-overlay-in fixed inset-0 z-[70] flex items-center justify-center px-3" role="dialog" aria-modal="true" aria-labelledby="perfil-title">
      <div className="online-profile chalkboard">
        <div className="op-me">
          <h2 id="perfil-title" className="font-pixel chalk-text">SEU PERFIL</h2>
          <OnlineAvatar face={face} name={faceName(face)} frame={p.equippedFrameLevel} level={p.level} size={92} badge={false} />
          <div className="op-face font-pixel" role="group" aria-label="Rosto">
            <button type="button" className="lobby-arrow" aria-label="Rosto anterior" onClick={() => cycle(-1)}>
              ◀
            </button>
            <span>{faceName(face)}</span>
            <button type="button" className="lobby-arrow" aria-label="Próximo rosto" onClick={() => cycle(1)}>
              ▶
            </button>
          </div>
          <p className="op-lv font-pixel">NV {p.level}</p>
          <div className="local-xp-track" aria-hidden="true">
            <div className="local-xp-fill" style={{ width: `${pct}%` }} />
          </div>
          <p className="op-xp font-pixel">{p.level >= MAX_LEVEL ? 'NV 50 · NO TOPO' : `${p.xp} / ${need} XP`}</p>
          <p className="op-coins font-pixel">
            <i className="online-coin" aria-hidden="true" />
            {p.coins} MOEDAS
          </p>
        </div>
        <div className="op-frames">
          {/* versão 2.52: as molduras de nível, as da vendinha e as pedras, em abas */}
          <div className="op-tabs" role="tablist" aria-label="O que equipar">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                className={`op-tab font-pixel ${tab === t.id ? 'is-on' : ''}`}
                onClick={() => {
                  onTap?.();
                  setTab(t.id);
                }}
              >
                {t.label}
              </button>
            ))}
          </div>
          {tab === 'nivel' && (
            <div className="op-grid" role="radiogroup" aria-label="Moldura de nível">
              {FRAMES.map((f) => {
                const open = unlocked.has(f.level);
                const on = p.equippedFrameLevel === f.level;
                return (
                  <button
                    key={f.level}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-label={open ? f.name : `${f.name}: abre no nível ${f.level}`}
                    disabled={!open}
                    className={`op-frame ${on ? 'is-on' : ''} ${open ? '' : 'is-locked'}`}
                    onClick={() => equip(f.level)}
                  >
                    <OnlineAvatar face={face} frame={f.level} size={52} badge={false} />
                    <span className="op-frame-name font-pixel">{open ? f.name : `NV ${f.level}`}</span>
                  </button>
                );
              })}
            </div>
          )}
          {tab === 'vendinha' && (
            <div className="op-grid is-one-row" role="radiogroup" aria-label="Moldura da vendinha">
              {SHOP_FRAMES.map((f) => {
                const open = p.ownedItems.includes(`moldura:${f.level}`);
                const on = p.equippedFrameLevel === f.level;
                return (
                  <button
                    key={f.level}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-label={open ? f.name : `${f.name}: na vendinha, ${f.price} moedas`}
                    disabled={!open}
                    className={`op-frame ${on ? 'is-on' : ''} ${open ? '' : 'is-locked'}`}
                    onClick={() => equip(f.level)}
                  >
                    <OnlineAvatar face={face} frame={f.level} size={52} badge={false} />
                    <span className="op-frame-name font-pixel">{open ? f.name : `VENDINHA · ${f.price}`}</span>
                  </button>
                );
              })}
            </div>
          )}
          {tab === 'pedras' && (
            <div className="op-grid is-tiles" role="radiogroup" aria-label="Pedras">
              {[{ id: null, name: 'Padrão (das opções)' }, ...TILE_SKINS].map((t) => {
                const open = t.id === null || p.ownedItems.includes(`pedra:${t.id}`);
                const on = (p.equippedTileSkin ?? null) === t.id;
                return (
                  <button
                    key={t.id ?? 'padrao'}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-label={open ? t.name : `${t.name}: na vendinha, ${t.price} moedas`}
                    disabled={!open}
                    className={`op-frame op-tile ${on ? 'is-on' : ''} ${open ? '' : 'is-locked'}`}
                    onClick={() => {
                      onTap?.();
                      updateOnlineProfile({ equippedTileSkin: t.id });
                    }}
                  >
                    <TileSkinContext.Provider value={t.id ?? 'bone'}>
                      <span className="op-tile-show" aria-hidden="true">
                        <DominoTile values={[6, 5]} orientation="horizontal" unit={18} depth={3} still />
                        <DominoTile values={[2, 2]} orientation="vertical" unit={18} depth={3} still />
                      </span>
                    </TileSkinContext.Provider>
                    <span className="op-frame-name font-pixel">{open ? t.name : `VENDINHA · ${t.price}`}</span>
                  </button>
                );
              })}
            </div>
          )}
          <div className="op-foot">
            {tab === 'pedras' ? (
              <span className="op-hint">As pedras valem nas mesas online.</span>
            ) : (
              <button type="button" className={`op-none font-pixel ${p.equippedFrameLevel === 0 ? 'is-on' : ''}`} aria-pressed={p.equippedFrameLevel === 0} onClick={() => equip(0)}>
                SEM MOLDURA
              </button>
            )}
            <button type="button" data-tone="play" className="btn-pixel op-close" onClick={onClose}>
              FECHAR
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
