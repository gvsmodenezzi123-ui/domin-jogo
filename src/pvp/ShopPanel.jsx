import { useMemo, useState } from 'react';
import DominoTile from '../components/DominoTile.jsx';
import DominoKey from '../components/DominoKey.jsx';
import RarityTag from '../components/RarityTag.jsx';
import { TileSkinContext } from '../components/tileSkin.js';
import { SHOP_ITEMS, frameRarity, skinRarity, wearableOf } from '../engine/onlineProgression.js';
import { CHESTS, DUP_REFUND, chestOdds, pityLeft } from '../engine/lootChest.js';
import { sound } from '../engine/audioSynth.js';
import { haptic } from '../engine/progress.js';
import { DEFAULT_CHAR, applyPatch, decodeChar } from '../character/charModel.js';
import { CROP } from '../character/creatorParts.js';
import { FW, useThumbs } from '../character/useCreatorRender.js';
import { OnlineAvatar } from './OnlineAvatar.jsx';
import ChestRoulette from './ChestRoulette.jsx';
import { WearIcon } from './wearIcons.jsx';
import { buyItem, getOnlineProfile, openChestNow, updateOnlineProfile, useOnlineProfile } from './onlineProfile.js';
import PixCanvas from './PixCanvas.jsx';

const PER_PAGE = 6;

/** As abas: as placas penduradas na lateral da loja. */
const TABS = [
  { id: 'pedra', label: 'PEDRAS' },
  { id: 'moldura', label: 'MOLDURAS' },
  { id: 'veste', label: 'VISUAL' },
  { id: 'bau', label: 'BAÚS', hot: true },
];

/** De onde sai o recorte do seu personagem para cada tipo de peça (os mesmos do provador). */
const WEAR_CROP = { roupa: 'bust', chapeu: 'hat', oculos: 'head', pescoco: 'bust', brincos: 'ear', fumo: 'face' };

const rarityOf = (item) => (item.kind === 'pedra' ? skinRarity(item.skin) : item.kind === 'moldura' ? frameRarity(item.frame) : (wearableOf(item.id)?.rarity ?? 'comum'));

/** A vitrine de uma pedra: uma deitada e uma de pé, na pele dela. */
function TilePreview({ skin, unit = 22 }) {
  return (
    <TileSkinContext.Provider value={skin}>
      <span className="lj-tiles" aria-hidden="true">
        <DominoTile values={[6, 5]} orientation="horizontal" unit={unit} depth={3} still />
        <DominoTile values={[3, 3]} orientation="vertical" unit={unit} depth={3} still />
      </span>
    </TileSkinContext.Provider>
  );
}

/** O seu personagem (ou o padrão) — o estado do provador. */
function myState() {
  return decodeChar(getOnlineProfile().char) ?? { ...DEFAULT_CHAR };
}

/** O recorte `crop` do quadro (W de largura), transparente fora do desenho e apertado nele. */
function cropTight(img, W, [x0, y0, x1, y1]) {
  let a = x1;
  let b = y1;
  let c = x0 - 1;
  let d = y0 - 1;
  for (let y = y0; y < y1; y += 1)
    for (let x = x0; x < x1; x += 1)
      if (img[(y * W + x) * 4 + 3]) {
        if (x < a) a = x;
        if (y < b) b = y;
        if (x > c) c = x;
        if (y > d) d = y;
      }
  if (c < a) return null;
  const w = c - a + 1;
  const h = d - b + 1;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y += 1) data.set(img.subarray(((b + y) * W + a) * 4, ((b + y) * W + a + w) * 4), y * w * 4);
  return { data, w, h };
}

/** A peça vestida em você: o recorte do seu personagem com a peça (o motor do provador). */
function WearShot({ it, img }) {
  // versão 4.1: só o personagem (sem a parede do retrato), recortado no que tem desenho: encaixa
  // no nicho de veludo, apoiado no pé dele
  const pic = useMemo(() => (img ? cropTight(img, FW, it.crop) : null), [img, it]);
  return (
    <span className="lj-wear-shot" data-id={it.id}>
      {pic ? <PixCanvas img={pic.data} w={pic.w} h={pic.h} /> : <WearIcon id={it.id} size={40} />}
    </span>
  );
}

/**
 * Versão 4.1: a LOJA DO TIO ZÉ refeita: o toldo listrado, a placa e as prateleiras de madeira
 * com as peças no nicho, a etiqueta de preço pendurada e a raridade. As abas são placas na lateral:
 * PEDRAS, MOLDURAS, VISUAL (as roupas e os acessórios, vestidos no seu personagem) e BAÚS (a
 * roleta). Comprar pede dois toques (o segundo confirma).
 */
export default function ShopPanel({ onClose, onTap }) {
  const p = useOnlineProfile();
  const [tab, setTab] = useState('pedra');
  const [confirm, setConfirm] = useState(null);
  const [bought, setBought] = useState(null);
  const [page, setPage] = useState(0);
  const [spin, setSpin] = useState(null);
  const [chestId, setChestId] = useState(CHESTS[0].id);
  const all = tab === 'bau' ? [] : SHOP_ITEMS.filter((i) => i.kind === tab);
  const pages = Math.max(1, Math.ceil(all.length / PER_PAGE));
  const at = Math.min(page, pages - 1);
  const items = all.slice(at * PER_PAGE, at * PER_PAGE + PER_PAGE);
  const me = useMemo(() => myState(), []);
  const wearItems = useMemo(
    () => (tab === 'veste' ? items.map((it) => ({ id: it.id, group: `loja-${it.field}`, st: applyPatch(me, it.field === 'chapeu' ? { chapeu: it.value } : { [it.field]: it.value }), crop: CROP[WEAR_CROP[it.field]], view: 'front' })) : []),
    // (as peças da página: mudam com a aba e a página)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tab, at, me],
  );
  const thumbs = useThumbs(wearItems);
  const tap = () => onTap?.();
  const turn = (dir) => {
    tap();
    setConfirm(null);
    setPage((at + dir + pages) % pages);
  };
  const buy = (item) => {
    if (confirm !== item.id) {
      tap();
      setConfirm(item.id);
      return;
    }
    // versão 4.1: paga, guarda e anota o gasto no livro-caixa (ESTATÍSTICAS do perfil)
    const res = buyItem(item.id);
    setConfirm(null);
    if (!res.ok) return;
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
  const open = (chest) => {
    if (confirm !== chest.id) {
      tap();
      setConfirm(chest.id);
      return;
    }
    setConfirm(null);
    // a conta já muda agora (o prêmio está garantido mesmo se fechar no meio da roleta); versão
    // 4.1: o preço e o troco do repetido vão para o livro-caixa
    const res = openChestNow(chest.id);
    if (!res.ok) return;
    sound.playPurchase?.();
    haptic([10, 30, 10]);
    setSpin((prev) => ({ chest, prize: res.prize, duplicate: res.duplicate, refund: res.refund, key: (prev?.key ?? 0) + 1 }));
  };

  return (
    <div className="overlay-backdrop animate-overlay-in fixed inset-0 z-[70] flex items-center justify-center px-3" role="dialog" aria-modal="true" aria-labelledby="vendinha-title">
      <div className="lj-root">
        <div className="lj-awning" aria-hidden="true" />
        <header className="lj-head">
          <h2 id="vendinha-title" className="lj-sign font-pixel">
            <span>LOJA DO TIO ZÉ</span>
          </h2>
          <p className="lj-wallet font-pixel" aria-label={`Você tem ${p.coins} moedas`}>
            <i className="online-coin" aria-hidden="true" />
            {p.coins}
          </p>
        </header>

        <div className="lj-body">
          <nav className="lj-tabs" role="tablist" aria-label="Seção da loja">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                className={`lj-tab font-pixel ${tab === t.id ? 'is-on' : ''} ${t.hot ? 'is-hot' : ''}`}
                onClick={() => {
                  tap();
                  setConfirm(null);
                  setTab(t.id);
                  setPage(0);
                }}
              >
                <span>{t.label}</span>
                {t.hot && <i className="lj-tab-new">NOVO</i>}
              </button>
            ))}
          </nav>

          {tab === 'bau' ? (
            <section className="lj-chests" aria-label="Baús">
              {/* versão 4.1: os cinco baús na fileira de cima; o escolhido no palco */}
              <div className="lj-chest-pick" role="tablist" aria-label="Escolha o baú">
                {CHESTS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    role="tab"
                    aria-selected={chestId === c.id}
                    aria-label={c.name}
                    className={`lj-chest-mini ${chestId === c.id ? 'is-on' : ''}`}
                    style={{ '--chest': `var(--of-lg-chest_${c.id})` }}
                    onClick={() => {
                      tap();
                      setConfirm(null);
                      setChestId(c.id);
                    }}
                  />
                ))}
              </div>
              {CHESTS.filter((c) => c.id === chestId).map((chest) => {
                const short = chest.price - p.coins;
                const asking = confirm === chest.id;
                return (
                  <div key={chest.id} className={`lj-chest is-${chest.id}`}>
                    <div className="lj-chest-stage">
                      <span className="lj-chest-rays" aria-hidden="true" />
                      <span className="lj-chest-art" aria-hidden="true" style={{ '--chest': `var(--of-lg-chest_${chest.id})` }} />
                    </div>
                    <div className="lj-chest-info">
                      <p className="lj-chest-name font-pixel">{chest.name}</p>
                      <p className="lj-chest-note">{chest.note}</p>
                      <ul className="lj-odds" aria-label="Chances">
                        {chestOdds(chest)
                          .slice()
                          .reverse()
                          .map((o) => (
                            <li key={o.rarity}>
                              <RarityTag rarity={o.rarity} />
                              <span className="font-pixel">{String(o.pct).replace('.', ',')}%</span>
                            </li>
                          ))}
                      </ul>
                      <div className="lj-pool" aria-label="O que pode sair">
                        {chest.pool.map((it) => (
                          <span key={it.id} className={`lj-pool-it rr-${it.rarity} ${p.ownedItems.includes(it.id) ? 'is-owned' : ''}`} title={it.name}>
                            {it.kind === 'pedra' ? <TilePreview skin={it.skin} unit={10} /> : it.kind === 'moldura' ? <OnlineAvatar frame={it.frame} size={26} badge={false} empty /> : <WearIcon id={it.id} size={24} />}
                          </span>
                        ))}
                      </div>
                      {/* versão 4.1: a garantia (some quando já tem as duas lendárias do baú) */}
                      <p className="lj-chest-dup">
                        {/* versão 4.1: o troco aparece antes de abrir (não só depois, na roleta) */}
                        Repetido vira troco: {DUP_REFUND.comum} a {DUP_REFUND.lendaria} moedas.
                        {chest.pool.some((it) => it.rarity === 'lendaria' && !p.ownedItems.includes(it.id)) && (
                          <> Lendária garantida em {pityLeft(p, chest.id)} {pityLeft(p, chest.id) === 1 ? 'baú' : 'baús'}.</>
                        )}
                      </p>
                      {short > 0 ? (
                        <button type="button" className="lj-btn font-pixel is-short" disabled>
                          <i className="online-coin" aria-hidden="true" />
                          {chest.price}
                          <small>FALTAM {short}</small>
                        </button>
                      ) : (
                        <button type="button" className={`lj-btn lj-btn-open font-pixel ${asking ? 'is-confirm' : ''}`} onClick={() => open(chest)}>
                          {asking ? (
                            'GIRAR A ROLETA?'
                          ) : (
                            <>
                              ABRIR · <i className="online-coin" aria-hidden="true" />
                              {chest.price}
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </section>
          ) : (
            <section className="lj-shelves" role="list">
              {items.map((item) => {
                const owned = p.ownedItems.includes(item.id);
                const inUse = item.kind === 'pedra' ? p.equippedTileSkin === item.skin : item.kind === 'moldura' ? p.equippedFrameLevel === item.frame : false;
                const short = item.price - p.coins;
                const asking = confirm === item.id;
                const rarity = rarityOf(item);
                const wear = wearItems.find((w) => w.id === item.id);
                return (
                  <div key={item.id} role="listitem" className={`lj-card rr-${rarity} ${owned ? 'is-owned' : ''} ${inUse ? 'is-in-use' : ''} ${bought === item.id ? 'is-new' : ''}`}>
                    <div className="lj-niche">
                      <span className="lj-niche-light" aria-hidden="true" />
                      {item.kind === 'pedra' ? <TilePreview skin={item.skin} /> : item.kind === 'moldura' ? <OnlineAvatar frame={item.frame} size={52} badge={false} empty /> : wear ? <WearShot it={wear} img={thumbs.img[item.id]} /> : null}
                      <RarityTag rarity={rarity} className="lj-card-rarity" />
                      {inUse && <span className="lj-in-use font-pixel">EM USO</span>}
                    </div>
                    <p className="lj-name font-pixel">{item.name}</p>
                    <p className="lj-note">{item.kind === 'moldura' ? (item.dynamic ? 'Moldura animada' : 'Moldura entalhada') : item.note}</p>
                    {owned ? (
                      item.kind === 'veste' ? (
                        <span className="lj-btn font-pixel is-have">NO PROVADOR</span>
                      ) : (
                        <button type="button" className={`lj-btn font-pixel ${inUse ? 'is-off' : 'is-use'}`} onClick={() => equip(item, !inUse)}>
                          {inUse ? 'TIRAR' : 'USAR'}
                        </button>
                      )
                    ) : short > 0 ? (
                      <button type="button" className="lj-btn lj-tag font-pixel is-short" disabled aria-label={`${item.name}: ${item.price} moedas, faltam ${short}`}>
                        <i className="online-coin" aria-hidden="true" />
                        {item.price}
                        <small>FALTAM {short}</small>
                      </button>
                    ) : (
                      <button type="button" className={`lj-btn lj-tag font-pixel ${asking ? 'is-confirm' : 'is-buy'}`} aria-label={asking ? `Confirmar a compra de ${item.name} por ${item.price} moedas` : `Comprar ${item.name} por ${item.price} moedas`} onClick={() => buy(item)}>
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
            </section>
          )}
        </div>

        <footer className="lj-foot">
          {pages > 1 && tab !== 'bau' ? (
            <div className="lj-pager font-pixel" role="group" aria-label="Páginas da vitrine">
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
          ) : (
            <span />
          )}
          <p className="lj-tip">
            {tab === 'pedra'
              ? 'As pedras valem em todos os modos. Só a aparência: o jogo é o mesmo.'
              : tab === 'moldura'
                ? 'A moldura aparece no seu retrato para todo mundo na mesa.'
                : tab === 'veste'
                  ? 'Vestido em você. Depois de comprar, escolha no provador (PERFIL → EDITAR PERSONAGEM).'
                  : 'A roleta gira e para num prêmio. As chances estão na placa.'}
          </p>
          <DominoKey label="FECHAR" pips={0} tone="ivory" w={156} h={40} onClick={onClose} />
        </footer>
        {spin && <ChestRoulette key={spin.key} {...spin} onTap={tap} onClose={() => setSpin(null)} onEquip={(prize) => equip(prize, true)} />}
      </div>
    </div>
  );
}
