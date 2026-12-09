import { useRef, useState, useSyncExternalStore } from 'react';
import { isBlackTilesUnlocked, isSilverTilesUnlocked, subscribeMeta } from '../engine/meta.js';
import DominoTile from '../components/DominoTile.jsx';
import { TileSkinContext } from '../components/tileSkin.js';
import { CHALLENGE_SKINS, CREATOR_SKINS, LEGEND_SKINS, TILE_SKINS, getXpForNextLevel, MAX_LEVEL } from '../engine/onlineProgression.js';
import { OnlineAvatar } from './OnlineAvatar.jsx';
import { myFace, updateOnlineProfile, useOnlineProfile } from './onlineProfile.js';
import { openCreator } from '../character/creatorStore.js';
import { ALL_FRAME_LIST, frameCaption, ownsFrame } from './frameCatalog.js';
import ProfileStats from './ProfileStats.jsx';
import { STATS_PAGES } from '../engine/accountStats.js';
import { clearPhoto, importPhoto, setPhotoUse, usePhoto, usePhotoUse, useRawPhoto } from './profilePhoto.js';

// versão 4.0: as molduras numa aba só (a legenda diz de onde veio) e as estatísticas da conta
const TABS = [
  { id: 'molduras', label: 'MOLDURAS' },
  { id: 'pedras', label: 'PEDRAS' },
  { id: 'stats', label: 'ESTATÍSTICAS' },
];
const FRAMES_PER_PAGE = 10;

/** As setas de página das abas (sem rolar a lousa). */
function Pager({ at, pages, label, onTap, onGo }) {
  const go = (dir) => {
    onTap?.();
    onGo((at + dir + pages) % pages);
  };
  return (
    <div className="osh-pager font-pixel" role="group" aria-label={label}>
      <button type="button" className="lobby-arrow" aria-label="Página anterior" onClick={() => go(-1)}>
        ◀
      </button>
      <span>
        {at + 1}/{pages}
      </span>
      <button type="button" className="lobby-arrow" aria-label="Próxima página" onClick={() => go(1)}>
        ▶
      </button>
    </div>
  );
}

/** O apelido da mesa online (o da carteirinha de sócio). */
function myNick() {
  try {
    return JSON.parse(globalThis.localStorage?.getItem('buxaria:pvp:me') ?? 'null')?.name ?? '';
  } catch {
    return '';
  }
}

/**
 * Versão 2.51: o perfil do online (a lousa do hub): o seu retrato na moldura equipada, o nível,
 * a experiência e a carteira e as molduras (as que ainda não abriram mostram o nível que falta).
 * Versão 4.0: o retrato é o seu personagem, e o botão do provador muda ele.
 */
export default function ProfilePanel({ onClose, onTap }) {
  const p = useOnlineProfile();
  const [tab, setTab] = useState('molduras');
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
    // versão 4.1: a do criador só aparece para quem tem
    ...CREATOR_SKINS.filter((t) => (p.specialSkins ?? []).includes(t.id)),
    // versão 4.1: as lendárias que saíram do baú
    ...LEGEND_SKINS.filter((t) => p.ownedItems.includes(`pedra:${t.id}`)),
  ];
  const tilePages = Math.max(1, Math.ceil(tileList.length / 6));
  const tileP = Math.min(tileAt, tilePages - 1);
  const tilePage = tileList.slice(tileP * 6, tileP * 6 + 6);
  // versão 4.0: nível, loja e desafio juntos; da loja só as compradas (sem spoiler da vitrine)
  const [frameAt, setFrameAt] = useState(0);
  // versão 4.1: as estatísticas em páginas (carreira, moedas da conta, $ das runs), sem rolar
  const [statsAt, setStatsAt] = useState(0);
  const frameList = ALL_FRAME_LIST.filter((f) => (f.source !== 'loja' && f.source !== 'bau' && !f.hidden) || ownsFrame(p, f));
  const framePages = Math.max(1, Math.ceil(frameList.length / FRAMES_PER_PAGE));
  const frameP = Math.min(frameAt, framePages - 1);
  const framePage = frameList.slice(frameP * FRAMES_PER_PAGE, frameP * FRAMES_PER_PAGE + FRAMES_PER_PAGE);
  // (o perfil muda quando o personagem muda: `p.char`)
  const face = myFace();
  const nick = myNick();
  const need = getXpForNextLevel(p.level);
  const pct = need === 0 ? 100 : Math.round((p.xp / need) * 100);
  const equip = (level) => {
    onTap?.();
    updateOnlineProfile({ equippedFrameLevel: level });
  };
  return (
    <div className="overlay-backdrop animate-overlay-in fixed inset-0 z-[70] flex items-center justify-center px-3" role="dialog" aria-modal="true" aria-labelledby="perfil-title">
      <div className="online-profile chalkboard">
        <div className="op-me">
          <h2 id="perfil-title" className="font-pixel chalk-text">SEU PERFIL</h2>
          <OnlineAvatar face={face} photo={photo} name={nick || 'Você'} frame={p.equippedFrameLevel} level={p.level} size={92} badge={false} />
          {/* versão 3.8: com foto, escolhe o que mostrar no perfil e no saguão (na mesa, versão 4.0,
              todo mundo senta com o seu personagem) */}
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
          <button
            type="button"
            className="op-edit font-pixel"
            onClick={() => {
              onTap?.();
              openCreator();
            }}
          >
            EDITAR PERSONAGEM
          </button>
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
            {p.coins.toLocaleString('pt-BR')} MOEDAS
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
          {tab === 'molduras' && (
            <div key={frameP} className="op-grid is-frames" role="radiogroup" aria-label="Molduras">
              {framePage.map((f) => {
                const open = ownsFrame(p, f);
                const on = p.equippedFrameLevel === f.level;
                return (
                  <button
                    key={f.level}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-label={open ? `${f.name} (${frameCaption(f).toLowerCase()})` : f.source === 'nivel' ? `Moldura secreta: abre no nível ${f.level}` : 'Moldura secreta: vença um desafio'}
                    disabled={!open}
                    className={`op-frame ${on ? 'is-on' : ''} ${open ? '' : 'is-locked'}`}
                    onClick={() => equip(f.level)}
                  >
                    {/* a que ainda não abriu é só a silhueta (sem spoiler) */}
                    {open ? (
                      <OnlineAvatar frame={f.level} size={52} badge={false} empty />
                    ) : (
                      <span className="op-secret" aria-hidden="true">
                        ?
                      </span>
                    )}
                    <span className="op-frame-name font-pixel">{open ? f.name : '???'}</span>
                    <span className={`op-frame-src font-pixel is-${f.source}`}>{frameCaption(f)}</span>
                  </button>
                );
              })}
            </div>
          )}
          {tab === 'stats' && <ProfileStats page={statsAt} />}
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
            {tab === 'pedras' && tilePages > 1 && <Pager at={tileP} pages={tilePages} label="Páginas das pedras" onTap={onTap} onGo={setTileAt} />}
            {tab === 'pedras' && tilePages <= 1 && <span className="op-hint">As pedras valem em todos os modos. Outras, na loja.</span>}
            {tab === 'molduras' && (
              <span className="op-foot-l">
                {framePages > 1 && <Pager at={frameP} pages={framePages} label="Páginas das molduras" onTap={onTap} onGo={setFrameAt} />}
                <button type="button" className={`op-none font-pixel ${p.equippedFrameLevel === 0 ? 'is-on' : ''}`} aria-pressed={p.equippedFrameLevel === 0} onClick={() => equip(0)}>
                  SEM MOLDURA
                </button>
              </span>
            )}
            {tab === 'stats' && (
              <span className="op-foot-l">
                <Pager at={statsAt} pages={STATS_PAGES.length} label="Páginas das estatísticas" onTap={onTap} onGo={setStatsAt} />
                <span className="op-hint ops-page font-pixel">{STATS_PAGES[statsAt].label}</span>
              </span>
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
