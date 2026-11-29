import { useRef, useState, useSyncExternalStore } from 'react';
import { isBlackTilesUnlocked, isSilverTilesUnlocked, subscribeMeta } from '../engine/meta.js';
import DominoTile from '../components/DominoTile.jsx';
import { TileSkinContext } from '../components/tileSkin.js';
import { CHALLENGE_FRAMES, CHALLENGE_SKINS, FRAMES, SHOP_FRAMES, TILE_SKINS, getXpForNextLevel, MAX_LEVEL } from '../engine/onlineProgression.js';
import { TABLE_FACES } from '../table/seats.js';
import { RIVALS } from '../data/rivals.js';
import { OnlineAvatar } from './OnlineAvatar.jsx';
import { npcFace, updateOnlineProfile, useOnlineProfile } from './onlineProfile.js';
import { clearPhoto, importPhoto, setPhotoUse, usePhoto, usePhotoUse, useRawPhoto } from './profilePhoto.js';

const TABS = [
  { id: 'nivel', label: 'MOLDURAS' },
  { id: 'vendinha', label: 'DA LOJA' },
  { id: 'desafios', label: 'DESAFIOS' },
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
  const photo = usePhoto();
  const rawPhoto = useRawPhoto();
  const photoUse = usePhotoUse();
  const fileRef = useRef(null);
  const [photoError, setPhotoError] = useState(false);
  const pickPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      await importPhoto(file);
      setPhotoError(false);
    } catch {
      setPhotoError(true);
    }
  };
  // versão 3.4: as pedras vão de seis em seis (sem rolar a tela)
  const [tileAt, setTileAt] = useState(0);
  // versão 3.4: Marfim (todo mundo tem), Pretas (zerar a campanha), Prateadas (zerar no difícil)
  const black = useSyncExternalStore(subscribeMeta, isBlackTilesUnlocked, () => false);
  const silver = useSyncExternalStore(subscribeMeta, isSilverTilesUnlocked, () => false);
  const tileList = [
    { id: null, name: 'Peças de Marfim' },
    { id: 'onyx', name: 'Peças Pretas', locked: !black, hint: 'ZERE A CAMPANHA' },
    { id: 'silver', name: 'Peças Prateadas', locked: !silver, hint: 'ZERE NO DIFÍCIL' },
    // versão 4.0: as dos desafios (a que falta é só a silhueta)
    ...CHALLENGE_SKINS.map((t) => ({ ...t, locked: !(p.challengeSkins ?? []).includes(t.id), hint: 'DESAFIO' })),
    ...TILE_SKINS.filter((t) => p.ownedItems.includes(`pedra:${t.id}`)),
  ];
  const tilePages = Math.max(1, Math.ceil(tileList.length / 6));
  const tileP = Math.min(tileAt, tilePages - 1);
  const tilePage = tileList.slice(tileP * 6, tileP * 6 + 6);
  const ownedFrames = SHOP_FRAMES.filter((f) => p.ownedItems.includes(`moldura:${f.level}`));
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
          <OnlineAvatar face={face} photo={photo} name={faceName(face)} frame={p.equippedFrameLevel} level={p.level} size={92} badge={false} />
          {/* versão 3.8: com foto, escolhe o que usar (a foto vai para a mesa online); o personagem
              segue escolhível */}
          {rawPhoto && (
            <div className="op-use font-pixel" role="radiogroup" aria-label="O que usar">
              {[
                ['foto', 'FOTO'],
                ['personagem', 'PERSONAGEM'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={photoUse === id}
                  className={`op-use-btn ${photoUse === id ? 'is-on' : ''}`}
                  onClick={() => {
                    onTap?.();
                    setPhotoUse(id);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          <div className="op-face font-pixel" role="group" aria-label="Rosto">
              <button type="button" className="lobby-arrow" aria-label="Rosto anterior" onClick={() => cycle(-1)}>
                ◀
              </button>
              <span>{faceName(face)}</span>
              <button type="button" className="lobby-arrow" aria-label="Próximo rosto" onClick={() => cycle(1)}>
                ▶
              </button>
            </div>
          <div className="op-photo-row">
            <input ref={fileRef} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={pickPhoto} />
            <button
              type="button"
              className="op-photo-btn font-pixel"
              onClick={() => {
                onTap?.();
                fileRef.current?.click();
              }}
            >
              {photo ? 'TROCAR FOTO' : 'IMPORTAR FOTO'}
            </button>
            {photo && (
              <button
                type="button"
                className="op-photo-btn is-off font-pixel"
                onClick={() => {
                  onTap?.();
                  clearPhoto();
                }}
              >
                TIRAR
              </button>
            )}
          </div>
          {photoError && <p className="op-photo-note is-error">Não deu para abrir essa imagem.</p>}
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
                    aria-label={open ? f.name : `Moldura secreta: abre no nível ${f.level}`}
                    disabled={!open}
                    className={`op-frame ${on ? 'is-on' : ''} ${open ? '' : 'is-locked'}`}
                    onClick={() => equip(f.level)}
                  >
                    {/* versão 2.52: a que ainda não abriu é só a silhueta (sem spoiler) */}
                    {open ? (
                      <OnlineAvatar face={face} photo={photo} frame={f.level} size={52} badge={false} />
                    ) : (
                      <span className="op-secret" aria-hidden="true">
                        ?
                      </span>
                    )}
                    <span className="op-frame-name font-pixel">{open ? f.name : `NV ${f.level}`}</span>
                  </button>
                );
              })}
            </div>
          )}
          {tab === 'vendinha' &&
            (ownedFrames.length ? (
              <div className="op-grid is-one-row" role="radiogroup" aria-label="Moldura da vendinha">
                {ownedFrames.map((f) => {
                  const on = p.equippedFrameLevel === f.level;
                  return (
                    <button key={f.level} type="button" role="radio" aria-checked={on} aria-label={f.name} className={`op-frame ${on ? 'is-on' : ''}`} onClick={() => equip(f.level)}>
                      <OnlineAvatar face={face} photo={photo} frame={f.level} size={52} badge={false} />
                      <span className="op-frame-name font-pixel">{f.name}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="op-empty">Nenhuma moldura comprada ainda. A LOJA fica no canto de cima, ao lado do seu nível.</p>
            ))}
          {/* versão 3.1: as molduras dos desafios (as que faltam são só a silhueta) */}
          {tab === 'desafios' && (
            <div className="op-grid is-one-row" role="radiogroup" aria-label="Moldura de desafio">
              {CHALLENGE_FRAMES.map((f) => {
                const open = p.challengeFrames.includes(f.level);
                const on = p.equippedFrameLevel === f.level;
                return (
                  <button
                    key={f.level}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-label={open ? f.name : 'Moldura secreta: vença um desafio'}
                    disabled={!open}
                    className={`op-frame ${on ? 'is-on' : ''} ${open ? '' : 'is-locked'}`}
                    onClick={() => equip(f.level)}
                  >
                    {open ? (
                      <OnlineAvatar face={face} photo={photo} frame={f.level} size={52} badge={false} />
                    ) : (
                      <span className="op-secret" aria-hidden="true">
                        ?
                      </span>
                    )}
                    <span className="op-frame-name font-pixel">{open ? f.name : 'DESAFIO'}</span>
                  </button>
                );
              })}
            </div>
          )}
          {tab === 'pedras' && (
            <div className="op-grid is-tiles" role="radiogroup" aria-label="Pedras">
              {tilePage.map((t) => {
                const on = !t.locked && (p.equippedTileSkin ?? null) === t.id;
                return (
                  <button
                    key={t.id ?? 'padrao'}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-label={t.locked ? `${t.name}: ${t.hint.toLowerCase()}` : t.name}
                    disabled={t.locked}
                    className={`op-frame op-tile ${on ? 'is-on' : ''} ${t.locked ? 'is-locked' : ''}`}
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
                    <span className="op-frame-name font-pixel">{t.locked ? t.hint : t.name}</span>
                  </button>
                );
              })}
            </div>
          )}
          <div className="op-foot">
            {tab === 'pedras' ? (
              tilePages > 1 ? (
                <div className="osh-pager font-pixel" role="group" aria-label="Páginas das pedras">
                  <button
                    type="button"
                    className="lobby-arrow"
                    aria-label="Página anterior"
                    onClick={() => {
                      onTap?.();
                      setTileAt((tileP - 1 + tilePages) % tilePages);
                    }}
                  >
                    ◀
                  </button>
                  <span>
                    {tileP + 1}/{tilePages}
                  </span>
                  <button
                    type="button"
                    className="lobby-arrow"
                    aria-label="Próxima página"
                    onClick={() => {
                      onTap?.();
                      setTileAt((tileP + 1) % tilePages);
                    }}
                  >
                    ▶
                  </button>
                </div>
              ) : (
                <span className="op-hint">As pedras valem em todos os modos. Outras, na loja.</span>
              )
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
