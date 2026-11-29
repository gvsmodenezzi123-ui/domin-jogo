import { useState } from 'react';
import DominoTile from '../components/DominoTile.jsx';
import DominoKey from '../components/DominoKey.jsx';
import { TileSkinContext } from '../components/tileSkin.js';
import { SHOP_ITEMS, buyShopItem } from '../engine/onlineProgression.js';
import { sound } from '../engine/audioSynth.js';
import { haptic } from '../engine/progress.js';
import { OnlineAvatar } from './OnlineAvatar.jsx';
import { usePhoto } from './profilePhoto.js';
import { getOnlineProfile, npcFace, updateOnlineProfile, useOnlineProfile } from './onlineProfile.js';

const PER_PAGE = 5;

const TABS = [
  { id: 'pedra', label: 'PEDRAS' },
  { id: 'moldura', label: 'MOLDURAS' },
];

/** A vitrine de uma pedra: uma deitada e uma de pé, na pele dela. */
function TilePreview({ skin }) {
  return (
    <TileSkinContext.Provider value={skin}>
      <span className="osh-tiles" aria-hidden="true">
        <DominoTile values={[6, 5]} orientation="horizontal" unit={24} depth={3} still />
        <DominoTile values={[3, 3]} orientation="vertical" unit={24} depth={3} still />
      </span>
    </TileSkinContext.Provider>
  );
}

/**
 * Versão 2.52: a vendinha do online (a porta do bar, na calçada). Pedras (só a aparência, nas
 * mesas online) e molduras, de 500 a 1000 moedas das mesas apostadas. Comprar pede dois toques
 * (o segundo confirma); o que você tem fica em USAR / EM USO.
 */
export default function ShopPanel({ onClose, onTap }) {
  const p = useOnlineProfile();
  const photo = usePhoto();
  const [tab, setTab] = useState('pedra');
  const [confirm, setConfirm] = useState(null);
  const [bought, setBought] = useState(null);
  const face = npcFace(p.selectedNpcId);
  const [page, setPage] = useState(0);
  const all = SHOP_ITEMS.filter((i) => i.kind === tab);
  // versão 3.4: dez de cada: a vitrine vai de cinco em cinco (sem rolar a tela)
  const pages = Math.max(1, Math.ceil(all.length / PER_PAGE));
  const at = Math.min(page, pages - 1);
  const items = all.slice(at * PER_PAGE, at * PER_PAGE + PER_PAGE);
  const turn = (dir) => {
    tap();
    setConfirm(null);
    setPage((at + dir + pages) % pages);
  };

  const tap = () => onTap?.();
  const buy = (item) => {
    if (confirm !== item.id) {
      tap();
      setConfirm(item.id);
      return;
    }
    const res = buyShopItem(getOnlineProfile(), item.id);
    setConfirm(null);
    if (!res.ok) return;
    updateOnlineProfile(res.profile);
    setBought(item.id);
    sound.playPurchase?.();
    haptic([12, 40, 18]);
  };
  const equip = (item, on) => {
    tap();
    setConfirm(null);
    if (item.kind === 'pedra') updateOnlineProfile({ equippedTileSkin: on ? item.skin : null });
    else updateOnlineProfile({ equippedFrameLevel: on ? item.frame : 0 });
  };

  return (
    <div className="overlay-backdrop animate-overlay-in fixed inset-0 z-[70] flex items-center justify-center px-3" role="dialog" aria-modal="true" aria-labelledby="vendinha-title">
      <div className="online-shop chalkboard">
        <header className="osh-head">
          <h2 id="vendinha-title" className="font-pixel chalk-text">
            A LOJA DO TIO ZÉ
          </h2>
          <div className="osh-tabs" role="tablist" aria-label="Seção da vendinha">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                className={`osh-tab font-pixel ${tab === t.id ? 'is-on' : ''}`}
                onClick={() => {
                  tap();
                  setConfirm(null);
                  setTab(t.id);
                  setPage(0);
                }}
              >
                {t.label}
              </button>
            ))}
          </div>
          <p className="osh-wallet font-pixel" aria-label={`Você tem ${p.coins} moedas`}>
            <i className="online-coin" aria-hidden="true" />
            {p.coins}
          </p>
        </header>

        <div className="osh-grid" role="list">
          {items.map((item) => {
            const owned = p.ownedItems.includes(item.id);
            const inUse = item.kind === 'pedra' ? p.equippedTileSkin === item.skin : p.equippedFrameLevel === item.frame;
            const short = item.price - p.coins;
            const asking = confirm === item.id;
            return (
              <div key={item.id} role="listitem" className={`osh-card ${owned ? 'is-owned' : ''} ${inUse ? 'is-in-use' : ''} ${bought === item.id ? 'is-new' : ''}`}>
                <div className="osh-show">
                  {item.kind === 'pedra' ? <TilePreview skin={item.skin} /> : <OnlineAvatar face={face} photo={photo} frame={item.frame} size={60} badge={false} />}
                  {inUse && <span className="osh-in-use font-pixel">EM USO</span>}
                </div>
                <p className="osh-name font-pixel">{item.name}</p>
                <p className="osh-note">{item.kind === 'pedra' ? item.note : item.dynamic ? 'Moldura animada' : 'Moldura entalhada'}</p>
                {owned ? (
                  <button type="button" className={`osh-btn font-pixel ${inUse ? 'is-off' : 'is-use'}`} onClick={() => equip(item, !inUse)}>
                    {inUse ? 'TIRAR' : 'USAR'}
                  </button>
                ) : short > 0 ? (
                  <button type="button" className="osh-btn font-pixel is-short" disabled aria-label={`${item.name}: ${item.price} moedas, faltam ${short}`}>
                    <i className="online-coin" aria-hidden="true" />
                    {item.price}
                    <small>FALTAM {short}</small>
                  </button>
                ) : (
                  <button type="button" className={`osh-btn font-pixel ${asking ? 'is-confirm' : 'is-buy'}`} aria-label={asking ? `Confirmar a compra de ${item.name} por ${item.price} moedas` : `Comprar ${item.name} por ${item.price} moedas`} onClick={() => buy(item)}>
                    {asking ? (
                      'CONFIRMAR?'
                    ) : (
                      <>
                        <i className="online-coin" aria-hidden="true" />
                        {item.price}
                      </>
                    )}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <footer className="osh-foot">
          {pages > 1 && (
            <div className="osh-pager font-pixel" role="group" aria-label="Páginas da vitrine">
              <button type="button" className="lobby-arrow" aria-label="Página anterior" onClick={() => turn(-1)}>
                ◀
              </button>
              <span>
                {at + 1}/{pages}
              </span>
              <button type="button" className="lobby-arrow" aria-label="Próxima página" onClick={() => turn(1)}>
                ▶
              </button>
            </div>
          )}
          <p className="osh-tip">
            {tab === 'pedra' ? 'As pedras valem em todos os modos. Só a aparência: o jogo é o mesmo.' : 'A moldura aparece no seu retrato para todo mundo na mesa.'} Moedas: campanha, partida rápida e mesas apostadas.
          </p>
          <DominoKey label="FECHAR" pips={0} tone="ivory" w={140} h={42} onClick={onClose} />
        </footer>
      </div>
    </div>
  );
}
