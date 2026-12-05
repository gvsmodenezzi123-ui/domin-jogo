import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import BotecoBackdrop from './BotecoBackdrop.jsx';
import BuxariaLogo from './BuxariaLogo.jsx';
import LampRig from './LampRig.jsx';
import LandStage from './LandStage.jsx';
import PixelCanvas from './PixelCanvas.jsx';
import DominoKey from './DominoKey.jsx';
import GlobalProfileHud from './GlobalProfileHud.jsx';
import RivalBust from './RivalBust.jsx';
import { BookIcon, GearIcon, LedgerIcon } from './art/SceneArt.jsx';
import { TITLE_GEO, TITLE_H, TITLE_PAD, TITLE_W, paintTitleBack, paintTitleFront } from './art/landTitle.js';
import { useNovoBack } from './novo/useNovoBack.js';
import { castOf, castVersion, subscribeCast } from './art/castHD.js';
import { PORTRAITS } from './art/portraitSpecs.js';
import { myFace, useOnlineProfile } from '../pvp/onlineProfile.js';
import { HD_ROOM_IDS, loadRoomHD } from './art/roomHD.js';
import DominoTile from './DominoTile.jsx';
import { TABLE_PX, paintTablePlane } from './art/tablePixels.js';
import { LAND } from './seatGeometry.js';
import { TABLE_MAPS } from '../data/tableMaps.js';
import { RIVALS, SECRET_BOSS } from '../data/rivals.js';

const PUFFS = [0, 0.8, 1.6];

/** Versão 2.20: os ícones em pixel das tábuas do menu novo (grade 8×8). */
const ICONS = {
  novo: [['#fff3d0', 'M1 1h6v6H1z'], ['#2a1004', 'M2 2h1v1H2zM5 2h1v1H5zM2 5h1v1H2zM5 5h1v1H5zM3 3h2v2H3z']],
  online: [['#ffcb4a', 'M2 0h4v1h1v1h1v4H7v1H6v1H2V7H1V6H0V2h1V1h1z'], ['#8a5210', 'M3 1h2v6H3zM1 3h6v2H1z']],
  desafios: [['#ffcb4a', 'M1 0h6v1h1v2H7v1H6v1H5v1h1v1H2V6h1V5H2V4H1V3H0V1h1z'], ['#fff3b8', 'M2 1h1v2H2z']],
  colecao: [['#c8382a', 'M1 0h6v8H1z'], ['#7a1810', 'M1 0h1v8H1z'], ['#fff3d0', 'M3 2h3v3H3z'], ['#2a1004', 'M4 3h1v1H4z']],
  opcoes: [['#ffcb4a', 'M3 0h2v1h1v1h1v1h1v2H7v1H6v1H5v1H3V7H2V6H1V5H0V3h1V2h1V1h1z'], ['#2a1004', 'M3 3h2v2H3z']],
  voltar: [['#ffcb4a', 'M3 1h1v1H3zM2 2h1v1H2zM1 3h6v2H1zM2 5h1v1H2zM3 6h1v1H3z']],
  // versão 3.0: a partida rápida (um raio) e o cadeado dela antes do NV 5
  rapida: [['#ffcb4a', 'M4 0h3v1H6v1H5v1h2v1H6v1H5v1H4v1H3v1H2V6h1V5h1V4H1V3h1V2h1V1h1z']],
  cadeado: [['#c8c0a8', 'M2 0h4v1h1v3H6V1H2v3H1V1h1z'], ['#ffcb4a', 'M0 3h8v5H0z'], ['#5a3a10', 'M3 4h2v1H5v2H3V5H3z']],
  loja: [['#c8382a', 'M0 1h8v2H0z'], ['#fff3d0', 'M1 1h2v2H1zM5 1h2v2H5z'], ['#ffcb4a', 'M1 3h6v5H1z'], ['#5a3a10', 'M3 5h2v3H3z']],
  // versão 4.1: o botão de trocar o cenário do menu (uma paisagem: o sol e o morro)
  cenario: [['#7ab8ee', 'M0 1h8v6H0z'], ['#ffcb4a', 'M5 2h2v2H5z'], ['#3a8a3a', 'M0 5h1V4h1V3h1v1h1v1h1v1h1V5h1v1h1v1H0z'], ['#2a1004', 'M0 7h8v1H0z']],
  apagar: [['#fff3d0', 'M1 1h1v1H1zM6 1h1v1H6zM2 2h1v1H2zM5 2h1v1H5zM3 3h2v2H3zM2 5h1v1H2zM5 5h1v1H5zM1 6h1v1H1zM6 6h1v1H6z']],
};

function PlankIcon({ name }) {
  return (
    <svg className="nv-ico" viewBox="0 0 8 8" shapeRendering="crispEdges" aria-hidden="true">
      {ICONS[name].map(([fill, d]) => (
        <path key={d} fill={fill} d={d} />
      ))}
    </svg>
  );
}

/** Uma tábua do menu novo: `main` é a dourada (com o resumo embaixo), `blood` a de apagar. */
function Plank({ icon, label, note, main = false, blood = false, dim = false, locked = false, half = false, onClick }) {
  return (
    <button
      type="button"
      className={`nv-plank${main ? ' is-main' : ''}${blood ? ' is-blood' : ''}${dim ? ' is-dim' : ''}${locked ? ' menu-btn-locked' : ''}${half ? ' is-half' : ''}${note && !main ? ' has-note' : ''}`}
      aria-disabled={locked || undefined}
      onClick={onClick}
    >
      {main ? <span className="nv-play" aria-hidden="true" /> : <PlankIcon name={icon} />}
      <span className="nv-plank-text">
        <span className="nv-plank-label">{label}</span>
        {note && <span className="nv-plank-note">{note}</span>}
      </span>
    </button>
  );
}

/**
 * Versão 2.20: o menu do visual novo, em tábuas pregadas: CONTINUAR em ouro (sem run salva, o
 * NOVO JOGO), e embaixo NOVO JOGO, MESA ONLINE, DESAFIOS, COLEÇÃO e CONFIGURAÇÕES. As funções são
 * as mesmas do menu em pedras; o Livro e o Fiado viram COLEÇÃO, e a engrenagem, CONFIGURAÇÕES.
 */
function PlankMenu({ save, summary, onNewGame, onContinue, onChallenges, hasChallenges, onOnline, onQuick, quickLocked, onShop, onTap, onOpen }) {
  const [confirm, setConfirm] = useState(false);
  if (confirm) {
    return (
      <div className="nv-menu is-confirm">
        <p className="nv-menu-head">APAGAR A RUN SALVA?</p>
        <p className="nv-menu-note">Começar do zero joga fora a run que está no meio.</p>
        <Plank icon="apagar" label="APAGAR E COMEÇAR" blood onClick={onNewGame} />
        <Plank
          icon="voltar"
          label="VOLTAR"
          onClick={() => {
            onTap?.();
            setConfirm(false);
          }}
        />
      </div>
    );
  }
  const ask = () => {
    onTap?.();
    setConfirm(true);
  };
  return (
    <div className="nv-menu">
      {save ? <Plank main label="CONTINUAR" note={summary} onClick={onContinue} /> : <Plank main label="CAMPANHA" note="Escolha a maleta e sente à mesa" onClick={onNewGame} />}
      {save && <Plank icon="novo" label="NOVA CAMPANHA" onClick={ask} />}
      {/* versão 3.0: a partida rápida, logo embaixo da campanha (libera no NV 5) */}
      {onQuick && <Plank icon={quickLocked ? 'cadeado' : 'rapida'} label="PARTIDA RÁPIDA" note={quickLocked ? 'Desbloqueia no Nível 5' : null} locked={quickLocked} onClick={onQuick} />}
      {/* versão 3.0: a LOJA (pedras e molduras) é um botão do menu, ao lado da mesa online */}
      <div className="nv-plank-row">
        {onOnline && <Plank icon="online" label="MESA ONLINE" half onClick={onOnline} />}
        {onShop && <Plank icon="loja" label="LOJA" half onClick={onShop} />}
      </div>
      <div className="nv-plank-row">
        <Plank icon="desafios" label="DESAFIOS" half dim={!hasChallenges} onClick={onChallenges} />
        <Plank icon="colecao" label="COLEÇÃO" half onClick={() => onOpen('book')} />
      </div>
      <Plank icon="opcoes" label="CONFIGURAÇÕES" onClick={() => onOpen('options')} />
    </div>
  );
}

/**
 * O menu em pedras: CONTINUAR (com o resumo da run salva) é a de marfim; sem run salva, o NOVO
 * JOGO é que vira a de marfim. Com run salva, o NOVO JOGO pede confirmação ali mesmo.
 */
function DominoMenu({ save, summary, onNewGame, onContinue, onChallenges, hasChallenges, onOnline, onQuick, quickLocked, onShop, onTap }) {
  const [confirm, setConfirm] = useState(false);
  if (confirm) {
    return (
      <div className="tl-menu is-confirm">
        <p className="tl-menu-head">APAGAR A RUN SALVA?</p>
        <p className="tl-menu-note">Começar do zero joga fora a run que está no meio.</p>
        <DominoKey label="APAGAR E COMEÇAR" pips={0} tone="blood" h={54} onClick={onNewGame} />
        <DominoKey
          label="VOLTAR"
          pips={1}
          onClick={() => {
            onTap?.();
            setConfirm(false);
          }}
        />
      </div>
    );
  }
  return (
    <div className="tl-menu">
      {save && <DominoKey label="CONTINUAR" note={summary} pips={6} tone="ivory" h={66} onClick={onContinue} className="is-main" />}
      <DominoKey
        label={save ? 'NOVA CAMPANHA' : 'CAMPANHA'}
        pips={5}
        tone={save ? 'ebony' : 'ivory'}
        h={save ? 42 : 60}
        className={save ? '' : 'is-main'}
        onClick={
          save
            ? () => {
                onTap?.();
                setConfirm(true);
              }
            : onNewGame
        }
      />
      {onQuick && <DominoKey label="PARTIDA RÁPIDA" note={quickLocked ? 'Desbloqueia no Nível 5' : null} pips={quickLocked ? 0 : 2} h={quickLocked ? 48 : 42} className={quickLocked ? 'menu-btn-locked' : ''} onClick={onQuick} />}
      {onOnline && <DominoKey label="MESA ONLINE" pips={4} h={42} onClick={onOnline} />}
      {/* versão 3.0: a LOJA e os DESAFIOS lado a lado (o menu cabe na mesa) */}
      <div className="tl-menu-row">
        {onShop && <DominoKey label="LOJA" pips={1} w={156} h={42} onClick={onShop} />}
        <DominoKey label="DESAFIOS" pips={3} w={156} h={42} onClick={onChallenges} className={hasChallenges ? '' : 'is-dim'} />
      </div>
    </div>
  );
}

/**
 * Versão 4.0: quem senta do outro lado da mesa é você (o seu personagem do criador), assim que o
 * busto dele está desenhado (os quadros guardados no aparelho chegam antes da tela abrir); sem
 * personagem, ou até lá, fica quem já sentava (o rival da run salva, ou o Tio Zé).
 */
function useTableSeat(rival) {
  const profile = useOnlineProfile();
  useSyncExternalStore(subscribeCast, castVersion, castVersion);
  const key = profile.char ? myFace() : null;
  return key && castOf(PORTRAITS[key])?.front?.idle ? { art: key, name: 'Você' } : rival;
}

/**
 * Versão 4.1: os cenários que aparecem atrás do menu: o salão de sempre e as salas da mesa (as de
 * dentro e as de fora). Abre num sorteado, troca sozinho a cada 18 a 25 segundos (com 1,2 s de
 * esmaecer) e o botão do canto passa para o próximo.
 */
const MENU_SCENES = Object.freeze(['title', ...HD_ROOM_IDS]);
/** As salas de dentro: só nelas a lâmpada da mesa fica pendurada. */
const LAMP_SCENES = new Set(['title', 'landroom', 'landsinuca', 'landbicho', 'landnoite', 'landrodoviaria']);
const FADE_MS = 1200;

let lastScene = -1;
/** O cenário de abertura: sorteado, nunca o mesmo da última vez que o menu abriu. */
function firstScene() {
  let i = Math.floor(Math.random() * MENU_SCENES.length);
  if (i === lastScene) i = (i + 1) % MENU_SCENES.length;
  lastScene = i;
  return i;
}

/** Traz o cenário `i` (o salão já vem com a tela); resolve quando dá para mostrar. */
const loadScene = (i) => (MENU_SCENES[i] === 'title' ? Promise.resolve(true) : loadRoomHD(MENU_SCENES[i]));

/**
 * Versão 4.1: a mesa de cada cenário, a mesma da partida lá: o feltro das salas de dentro (o verde
 * do boteco, o azul da sinuca, o vinho do bicho, o da sala das velas) e, nas de fora, a mesa delas
 * (plástico, tábua, concreto, caixote, crochê, compensado, fórmica, chita).
 */
const FELT_OF = {
  landroom: { light: '#3a4a2a', mid: '#2c3a20', dark: '#1f2a17' },
  landsinuca: { light: '#2c4a7a', mid: '#1f3660', dark: '#142446' },
  landbicho: { light: '#5a2230', mid: '#431823', dark: '#2c0f17' },
};
function tableOfScene(scene) {
  if (scene === 'landnoite') return { felt: RIVALS[SECRET_BOSS].felt, candles: true, material: null };
  const map = TABLE_MAPS.find((m) => m.room === scene);
  if (map?.table) return { felt: null, candles: false, material: map.table };
  return { felt: FELT_OF[scene] ?? FELT_OF.landroom, candles: false, material: null };
}

/** Quem senta do outro lado da mesa (cortado na beirada de lá). */
function SeatedRival({ seat }) {
  return (
    <div className="tl-rival" aria-hidden="true" style={{ height: TITLE_GEO.rail * 2 }}>
      <div className="tl-rival-bust">
        <div className="seat-breath" key={seat.art}>
          <RivalBust rival={seat} />
        </div>
      </div>
    </div>
  );
}

/** A mesa em perspectiva (o tombo e a perspectiva da partida), em unidades do palco. */
// o tampo tomba a partir da beirada de perto (lá embaixo, fora do palco): com `depth` de fundo, a
// beirada de lá cai na linha do busto (rail)
const MT_TILT = (LAND.tilt * Math.PI) / 180;
const MT_BOTTOM = 560;
const MT_SPAN = MT_BOTTOM - TITLE_GEO.rail * 2;
const MT_DEPTH = Math.round((MT_SPAN * LAND.persp) / (LAND.persp * Math.cos(MT_TILT) - MT_SPAN * Math.sin(MT_TILT)));
const MT = Object.freeze({ cx: TITLE_GEO.cx * 2, top: MT_BOTTOM - MT_DEPTH, near: 900, depth: MT_DEPTH });
const MT_W = Math.round(MT.near / TABLE_PX / 8) * 8;
const MT_H = Math.round(MT.depth / TABLE_PX / 8) * 8;
/** As pedras do jogo correndo no pano (em unidades do plano: o meio é 0,0). */
const MT_UNIT = 26;
const MT_CHAIN = (() => {
  const vals = [[3, 5], [5, 5], [5, 1], [1, 6], [6, 6], [6, 2]];
  const wide = (v) => (v[0] === v[1] ? MT_UNIT : MT_UNIT * 2) + 1;
  let x = -vals.reduce((n, v) => n + wide(v), 0) / 2;
  return vals.map((v) => {
    const mid = x + wide(v) / 2;
    x += wide(v);
    return [v, Math.round(mid)];
  });
})();

function MenuTable({ scene }) {
  const { felt, candles, material } = tableOfScene(scene);
  const kind = material ?? 'pinho';
  const key = `menu-mesa-${MT_W}x${MT_H}-${felt ? felt.light : 'kind'}-${kind}${candles ? '-velas' : ''}`;
  return (
    <div className="mt-wrap" aria-hidden="true">
      <div
        className="mt-plane"
        style={{ left: MT.cx - MT.near / 2, top: MT.top, width: MT.near, height: MT.depth, transform: `perspective(${LAND.persp}px) rotateX(${LAND.tilt}deg)` }}
      >
        <PixelCanvas
          cacheKey={key}
          paint={() => paintTablePlane({ w: MT_W, h: MT_H, ...(felt ?? {}), candles, material })}
          w={MT_W}
          h={MT_H}
          className="mt-surface"
          style={{ width: '100%', height: '100%' }}
        />
        <div className="mt-chain">
          {/* versão 4.1: as pedras vivas como são (a skin animada anima; as pontas brilham como na mesa) */}
          {MT_CHAIN.map(([values, x], i) => {
            const end = i === 0 || i === MT_CHAIN.length - 1;
            return <DominoTile key={x} values={values} orientation="horizontal" onBoard openEnd={end} shimmer={end} unit={MT_UNIT} className="mt-tile" style={{ left: x }} />;
          })}
        </div>
      </div>
      {/* as pedras do rival, de pé na beirada de lá */}
      <div className="mt-hand" style={{ left: MT.cx, top: TITLE_GEO.rail * 2 + 4 }}>
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <DominoTile key={i} faceDown still unit={13} />
        ))}
      </div>
    </div>
  );
}

/**
 * Um cenário atrás do menu, a tela inteira: o fundo e a mesa dele (o rival senta no palco de cima,
 * cortado na beirada de lá, então a mesa pode esmaecer junto com o fundo).
 */
function MenuScene({ scene, titleBack, titleFront, seat, fading }) {
  const salao = scene === 'title';
  return (
    <div className={`mb-scene${fading ? ' is-out' : ''}`} aria-hidden="true">
      {!salao && <BotecoBackdrop scene={scene} className="absolute inset-0" />}
      <LandStage image={salao ? titleBack : null} pad={TITLE_PAD} bleed={salao ? '#060508' : 'transparent'} role="presentation" className="mb-stage">
        <SeatedRival seat={seat} />
        {salao ? (
          <div className="tl-front tl-front-vol" style={{ left: -TITLE_PAD.x * 2, top: -TITLE_PAD.y * 2, width: (TITLE_W + TITLE_PAD.x * 2) * 2, height: (TITLE_H + TITLE_PAD.y * 2) * 2, backgroundImage: `url(${titleFront})` }} />
        ) : (
          <MenuTable scene={scene} />
        )}
      </LandStage>
    </div>
  );
}

/**
 * O cenário atual e o que está saindo (esmaecendo por cima do novo). `next()` passa para o
 * próximo; o relógio troca sozinho de 18 a 25 s (a conta recomeça a cada troca).
 */
function useMenuScene(enabled) {
  const [state, setState] = useState(() => ({ cur: firstScene(), prev: null, n: 0 }));
  const busy = useRef(false);
  const cur = useRef(state.cur);
  useEffect(() => {
    cur.current = state.cur;
  }, [state.cur]);
  const next = useCallback(() => {
    if (busy.current) return;
    busy.current = true;
    const target = (cur.current + 1) % MENU_SCENES.length;
    void loadScene(target).then((ok) => {
      busy.current = false;
      if (!ok) return;
      lastScene = target;
      setState((s) => (s.cur === target ? s : { cur: target, prev: s.cur, n: s.n + 1 }));
    });
  }, []);
  useEffect(() => {
    if (!enabled) return undefined;
    const wait = 18000 + Math.floor(Math.random() * 7000);
    const t = setTimeout(next, wait);
    return () => clearTimeout(t);
  }, [enabled, state.n, next]);
  useEffect(() => {
    if (state.prev == null) return undefined;
    const t = setTimeout(() => setState((s) => ({ ...s, prev: null })), FADE_MS);
    return () => clearTimeout(t);
  }, [state.prev, state.n]);
  // o de abertura (uma sala) ainda pode estar chegando: já vai trazendo
  useEffect(() => {
    if (enabled) void loadScene(state.cur);
  }, [enabled, state.cur]);
  return { cur: MENU_SCENES[state.cur], prev: state.prev == null ? null : MENU_SCENES[state.prev], n: state.n, next };
}

/**
 * Versão 2.11: a tela inicial deitada, desenhada do zero para o palco 16:9 (LandStage). Meia-noite
 * no boteco: o letreiro do BUXARIA na parede, iluminado; a mesa de dominó sob a lâmpada, com o
 * jogo correndo, e o rival sentado do outro lado esperando você (o da run salva, ou o Tio Zé);
 * atrás dele a estante acesa, o neon, a TV no futebol e a janela com chuva. O menu são pedras de
 * dominó; o Livro e o Caderno de Fiado ficam em cima da mesa, do seu lado.
 * O logo e a lâmpada continuam com as classes que a abertura mede para pousar no lugar certo.
 */
export default function TitleLand({ save, summary, rival, onNewGame, onContinue, onChallenges, hasChallenges, onOnline, onQuick = null, quickLocked = false, onProfile = null, onShop = null, onTap, onOpen, onSecretTap, devUnlocked, showInstallHint, version, visual }) {
  const [ex, ey] = TITLE_GEO.ember;
  const novo = visual !== 'classico';
  // versão 2.50: no visual novo, o salão em volume (a sala atrás do rival e a mesa na frente dele)
  const back = useNovoBack(novo ? 'title' : null);
  const front = useNovoBack(novo ? 'titleFront' : null);
  const vol = Boolean(back && front);
  const seat = useTableSeat(rival);
  // versão 4.1: no visual novo, todos os cenários do jogo passam atrás do menu
  const menu = useMenuScene(vol);
  const salao = !vol || menu.cur === 'title';
  const lamp = !vol || LAMP_SCENES.has(menu.cur);
  return (
    <main className={`title-screen title-land${novo ? ' is-novo' : ''}${vol ? ' q-vol' : ''}`} data-cenario={vol ? menu.cur : undefined}>
      {vol && (
        <div className="mb-scenes" aria-hidden="true">
          <MenuScene key={`${menu.cur}:${menu.n}`} scene={menu.cur} titleBack={back} titleFront={front} seat={seat} />
          {menu.prev && <MenuScene key={`${menu.prev}:${menu.n - 1}`} scene={menu.prev} titleBack={back} titleFront={front} seat={seat} fading />}
          <div className="mb-shade" />
        </div>
      )}
      <LandStage paint={vol ? null : () => paintTitleBack()} cacheKey="land-salao-fundo" pad={TITLE_PAD} bleed={vol ? 'transparent' : '#060508'} label="Buxaria">
        {salao && (
          <>
            <span aria-hidden="true" className="tl-rain" />
            <span aria-hidden="true" className="tl-tv" />
            <span aria-hidden="true" className="tl-neon" />
          </>
        )}

        {/* quem senta do outro lado da mesa (cortado na beirada de lá): versão 4.0, o seu personagem */}
        {!vol && <SeatedRival seat={seat} />}

        {/* a mesa, por cima do busto (no visual novo, ela vem com o cenário, lá embaixo) */}
        {!vol && (
          <PixelCanvas
            cacheKey="land-salao-mesa"
            paint={() => paintTitleFront()}
            w={TITLE_W + TITLE_PAD.x * 2}
            h={TITLE_H + TITLE_PAD.y * 2}
            scale={2}
            className="tl-front"
            style={{ left: -TITLE_PAD.x * 2, top: -TITLE_PAD.y * 2 }}
          />
        )}
        {salao && (
          <span aria-hidden="true" className="tl-smoke" style={{ left: ex * 2, top: ey * 2 }}>
            {PUFFS.map((delay) => (
              <span key={delay} className="smoke-puff tl-puff" style={{ animationDelay: `${delay}s` }} />
            ))}
          </span>
        )}

        {lamp && (
          <>
            <div className="tl-lamp" aria-hidden="true" style={{ left: TITLE_GEO.cx * 2 }}>
              <LampRig part="light" lamp={64} cord={126} beamWidth={300} />
              <LampRig part="body" lamp={64} cord={126} beamWidth={300} />
            </div>
            <span aria-hidden="true" className="tl-dust" />
          </>
        )}

        <h1 className="tl-logo">
          <BuxariaLogo skin={novo ? 'gold' : 'wood'} className="title-logo-svg" onClick={onSecretTap} />
        </h1>
        <p className="tl-tagline">
          DOMINÓ DE <span className="title-tagline-mark">BOTECO</span> · UM CONTRA UM
        </p>

        {novo ? (
          <nav className="tl-nav nv-nav" aria-label="Menu principal">
            <PlankMenu save={save} summary={summary} onNewGame={onNewGame} onContinue={onContinue} onChallenges={onChallenges} hasChallenges={hasChallenges} onOnline={onOnline} onQuick={onQuick} quickLocked={quickLocked} onShop={onShop} onTap={onTap} onOpen={onOpen} />
          </nav>
        ) : (
          <>
            <nav className="tl-nav" aria-label="Menu principal">
              <DominoMenu
                save={save}
                summary={summary}
                onNewGame={onNewGame}
                onContinue={onContinue}
                onChallenges={onChallenges}
                hasChallenges={hasChallenges}
                onOnline={onOnline}
                onQuick={onQuick}
                quickLocked={quickLocked}
                onShop={onShop}
                onTap={onTap}
              />
            </nav>

            {/* do seu lado da mesa: o Livro de Boteco e o Caderno de Fiado */}
            <div className="tl-objects" aria-label="Atalhos">
              <button type="button" className="tl-object" onClick={() => onOpen('book')} aria-label="Coleções: Livro de Boteco">
                <BookIcon className="tl-object-art" />
                <span className="tl-object-tag">LIVRO</span>
              </button>
              <button type="button" className="tl-object" onClick={() => onOpen('stats')} aria-label="Estatísticas da conta: Caderno de Fiado">
                <LedgerIcon className="tl-object-art" />
                <span className="tl-object-tag">FIADO</span>
              </button>
            </div>
            <button type="button" className="tl-gear" onClick={() => onOpen('options')} aria-label="Opções">
              <GearIcon className="h-full w-full" />
            </button>

          </>
        )}
        {/* versão 3.0: a conta no canto de cima à direita (retrato → PERFIL, a LOJA, NV, XP e moedas) */}
        {onProfile && <GlobalProfileHud onProfile={onProfile} className="is-title" />}
        {vol && (
          <button
            type="button"
            className="mb-switch"
            aria-label="Trocar o cenário do fundo"
            title="Trocar o cenário"
            onClick={() => {
              onTap?.();
              menu.next();
            }}
          >
            <PlankIcon name="cenario" />
          </button>
        )}
        <footer className="tl-foot">
          <button type="button" className="tl-credit" onClick={() => onOpen('credits')}>
            Criador: Gabriel Modenezzi
          </button>
          <span className="tl-version">
            v{version}
            {devUnlocked && <span className="text-[#8fd6b4]"> · DEV</span>}
          </span>
          {showInstallHint && <span className="tl-install">Tela cheia: Compartilhar → Adicionar à Tela de Início</span>}
        </footer>
      </LandStage>
    </main>
  );
}
