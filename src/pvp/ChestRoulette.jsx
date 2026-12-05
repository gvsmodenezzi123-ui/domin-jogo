import { useEffect, useMemo, useRef, useState } from 'react';
import DominoTile from '../components/DominoTile.jsx';
import DominoKey from '../components/DominoKey.jsx';
import RarityTag from '../components/RarityTag.jsx';
import { TileSkinContext } from '../components/tileSkin.js';
import { drawFrom } from '../engine/lootChest.js';
import { sound } from '../engine/audioSynth.js';
import { haptic } from '../engine/progress.js';
import { OnlineAvatar } from './OnlineAvatar.jsx';
import { WearIcon } from './wearIcons.jsx';

/** Quantas cartas passam e em qual a roleta para (as de depois só enchem a fita). */
const CARDS = 44;
const STOP = 38;
const CARD_W = 64;
const GAP = 6;
const SPIN_MS = 5600;
const calm = () => {
  try {
    return document.documentElement.classList.contains('reduce-motion');
  } catch {
    return false;
  }
};

/** O desenho de um prêmio (pedra, moldura ou roupa). */
export function PrizeArt({ it, big = false }) {
  if (it.kind === 'pedra')
    return (
      <TileSkinContext.Provider value={it.skin}>
        <span className="rl-tiles">
          <DominoTile values={[6, 6]} orientation="vertical" unit={big ? 30 : 14} depth={3} still={!big} />
        </span>
      </TileSkinContext.Provider>
    );
  if (it.kind === 'moldura') return <OnlineAvatar frame={it.frame} size={big ? 88 : 40} badge={false} empty />;
  return <WearIcon id={it.id} size={big ? 80 : 40} />;
}

/**
 * Versão 4.1: a ROLETA do baú. O baú abre, a fita de cartas corre e vai freando até parar no
 * prêmio (já sorteado em engine/lootChest.js: a roleta só mostra). Lendária: o clarão dourado,
 * os raios e o confete. Repetido: o troco em moedas.
 */
export default function ChestRoulette({ chest, prize, duplicate, refund, onClose, onEquip, onTap }) {
  const [phase, setPhase] = useState('open'); // open → spin → reveal
  const reel = useMemo(() => {
    const list = Array.from({ length: CARDS }, (_, i) => drawFrom(chest.pool, ((i * 0.618033988749895 + 0.13) * 7.31) % 1));
    // as lendárias aparecem perto da parada (o quase!), e o prêmio na parada
    list[STOP - 2] = chest.pool[0];
    list[STOP + 1] = chest.pool[1];
    list[STOP] = prize;
    return list;
  }, [chest, prize]);
  const stripRef = useRef(null);
  const boxRef = useRef(null);
  const [offset, setOffset] = useState(0);
  const legendary = prize.rarity === 'lendaria';

  useEffect(() => {
    const quick = calm();
    const t1 = setTimeout(() => setPhase('spin'), quick ? 50 : 900);
    return () => clearTimeout(t1);
  }, []);
  useEffect(() => {
    if (phase !== 'spin') return undefined;
    const box = boxRef.current?.getBoundingClientRect();
    const center = (box?.width ?? 600) / 2;
    // para no meio da carta, com um desvio pequeno (não parece de mentira)
    const jitter = ((prize.id.length * 13) % 21) - 10;
    const target = STOP * (CARD_W + GAP) + CARD_W / 2 - center + jitter;
    const raf = requestAnimationFrame(() => setOffset(target));
    // o tique da roleta: rápido no começo, espaçando até parar
    const ticks = [];
    let t = 0;
    for (let i = 0; i < 26; i += 1) {
      t += 40 + i * i * 0.55 * 9;
      if (t > SPIN_MS - 150) break;
      ticks.push(setTimeout(() => sound.playClick?.(), t));
    }
    const done = setTimeout(() => {
      setPhase('reveal');
      if (legendary) {
        sound.playChime?.();
        haptic([30, 60, 30, 60, 80]);
      } else {
        sound.playPurchase?.();
        haptic([18, 40, 18]);
      }
    }, calm() ? 200 : SPIN_MS + 250);
    return () => {
      cancelAnimationFrame(raf);
      ticks.forEach(clearTimeout);
      clearTimeout(done);
    };
  }, [phase, prize, legendary]);

  return (
    <div className={`rl-root is-${phase} rr-${prize.rarity}`} style={{ '--chest': `var(--of-lg-chest_${chest.id})`, '--chest-open': `var(--of-lg-chestOpen_${chest.id})` }} role="dialog" aria-modal="true" aria-label={`${chest.name}: roleta`}>
      <div className="rl-chest" aria-hidden="true">
        <span className="rl-chest-glow" />
        <span className={`rl-chest-art ${phase === 'open' ? '' : 'is-open'}`} />
      </div>
      <div className="rl-window" ref={boxRef}>
        <span className="rl-marker" aria-hidden="true" />
        <div ref={stripRef} className="rl-strip" style={{ transform: `translate3d(${-offset}px, 0, 0)`, transitionDuration: phase === 'spin' && !calm() ? `${SPIN_MS}ms` : '0ms' }}>
          {reel.map((it, i) => (
            <span key={i} className={`rl-card rr-${it.rarity} ${phase === 'reveal' && i === STOP ? 'is-win' : ''}`} style={{ width: CARD_W, marginRight: GAP }}>
              <PrizeArt it={it} />
            </span>
          ))}
        </div>
      </div>
      {phase === 'reveal' && (
        <div className="rl-reveal">
          <span className="rl-rays" aria-hidden="true" />
          {legendary && (
            <span className="rl-confetti" aria-hidden="true">
              {Array.from({ length: 18 }, (_, i) => (
                <i key={i} style={{ '--x': `${(i * 37) % 100}%`, '--d': `${(i % 6) * 0.18}s`, '--c': ['#ffd04a', '#ff3caa', '#3cdcff', '#78ff78', '#ff8228', '#ffffff'][i % 6] }} />
              ))}
            </span>
          )}
          <div className="rl-prize">
            <div className="rl-prize-art">
              <PrizeArt it={prize} big />
            </div>
            <RarityTag rarity={prize.rarity} />
            <p className="rl-prize-name font-pixel">{prize.name}</p>
            <p className="rl-prize-sub font-pixel">
              {duplicate ? (
                <>
                  REPETIDO: +{refund} <i className="online-coin" aria-hidden="true" />
                </>
              ) : prize.kind === 'veste' ? (
                'NOVO! JÁ ESTÁ NO SEU PROVADOR'
              ) : (
                'NOVO!'
              )}
            </p>
            <div className="rl-prize-actions">
              {!duplicate && prize.kind !== 'veste' && (
                <button
                  type="button"
                  className="lj-btn font-pixel is-use"
                  onClick={() => {
                    onEquip(prize);
                    onClose();
                  }}
                >
                  USAR AGORA
                </button>
              )}
              <DominoKey
                label="FECHAR"
                pips={0}
                tone="ivory"
                w={156}
                h={38}
                onClick={() => {
                  onTap?.();
                  onClose();
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
