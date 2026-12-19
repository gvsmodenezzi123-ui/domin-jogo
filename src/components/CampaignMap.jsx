import { Fragment, memo, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { HEAL_AFTER_NODE, REGIONS } from '../data/campaign.js';
import { modeBadge, modeOf } from '../data/difficulty.js';
import { getRival, rivalFor } from '../data/rivals.js';
import {
  COIN_EVENT_MAX,
  COIN_EVENT_MIN,
  FLOORS,
  NODE_LABEL,
  availableNodes,
  campaignOf,
  loopHeartBonus,
  mapRegionId,
  mixSeed,
} from '../engine/campaignMap.js';
import { rivalBlurb, shortRivalName } from '../engine/rivalInfo.js';
import { relicSlotsFor } from '../engine/loadout.js';
import { maletaOf } from '../data/maletas.js';
import { challengeOf } from '../data/meta.js';
import BotecoBackdrop from './BotecoBackdrop.jsx';
import CoinCount from './CoinCount.jsx';
import Hotbar from './Hotbar.jsx';
import { HeartsBar } from './PixelHeart.jsx';
import RivalAvatar from './RivalAvatar.jsx';
import { MenuGlyph } from './UiGlyphs.jsx';
import { CorvoSprite, TiaoMoedasSprite } from './art/NecroticArt.jsx';
import { ValtinhoSprite } from './art/SceneArt.jsx';
import { EventPlaqueIcon, TableModIcon } from './art/TableModArt.jsx';
import { tableModifierOf } from '../data/tableModifiers.js';
import PixelCanvas from './PixelCanvas.jsx';
import DominoKey from './DominoKey.jsx';
import LandStage from './LandStage.jsx';
import { useLandscape } from './useLandscape.js';
import { useNovo } from './useVisual.js';
import { NovoHearts, NovoLamp, NovoLogo, NovoStage } from './novo/NovoKit.jsx';
import { useNovoBack } from './novo/useNovoBack.js';
import { NOVO_OBJ, NOVO_PX } from './art/novoVolume.js';
import { ROSE_SVG, TOWN_SVG } from './novo/mapArt.js';
import RelicIcon from './RelicIcon.jsx';
import StageSway from './StageSway.jsx';
import { getRelic } from '../data/relics.js';
import { MAP_PAD, PAGE_H, PAGE_W, paintMapBack, paintMapPage } from './art/landMap.js';
import {
  ALLEY_SIZE,
  CAP_SIZE,
  COINS_SIZE,
  CRATE_SIZE,
  DOOR_SIZE,
  STAPLE_SIZE,
  paintAlley,
  paintBlackDoor,
  paintBottleCap,
  paintCoinStack,
  paintCrate,
  paintStaple,
} from './art/mapPixels.js';

/**
 * Versão 2.0: os nós viram objetos em pixel art no caderno de fiado (art/mapPixels.js): o
 * engradado da loja (treme), o beco do [?] (chuva e neblina por cima), a pilha de moedas do
 * Seu Tião e a porta do beco; as mesas comuns são tampinhas amassadas com o rival no miolo.
 */
const OBJ_PX = 1.5;
const STOP_OBJ = {
  shop: (s) => <PixelCanvas cacheKey="mapa-engradado" paint={paintCrate} w={CRATE_SIZE.w} h={CRATE_SIZE.h} scale={s} />,
  event: (s) => (
    <>
      <PixelCanvas cacheKey="mapa-beco" paint={paintAlley} w={ALLEY_SIZE.w} h={ALLEY_SIZE.h} scale={s} />
      <span aria-hidden="true" className="web-obj-rain" />
      <span aria-hidden="true" className="web-obj-fog" />
    </>
  ),
  coins: (s) => <PixelCanvas cacheKey="mapa-moedas" paint={paintCoinStack} w={COINS_SIZE.w} h={COINS_SIZE.h} scale={s} />,
  black: (s) => <PixelCanvas cacheKey="mapa-porta" paint={paintBlackDoor} w={DOOR_SIZE.w} h={DOOR_SIZE.h} scale={s} />,
};

/** Versão 2.48: uma peça do visual novo em volume (art/novoVolume.js), na escala do palco. */
const VolSprite = ({ name, className = '' }) => {
  const s = NOVO_PX[name];
  return <img src={s.url} width={s.w} height={s.h} alt="" draggable={false} className={`q-px ${className}`} />;
};

/** O objeto em volume de cada desvio (o beco leva a chuva e a neblina por cima, como antes). */
const novoObj = (type) =>
  NOVO_OBJ[type] ? (
    <>
      <VolSprite name={NOVO_OBJ[type]} />
      {type === 'event' && <span aria-hidden="true" className="web-obj-rain" />}
      {type === 'event' && <span aria-hidden="true" className="web-obj-fog" />}
    </>
  ) : (
    STOP_OBJ[type]?.(1)
  );

/** O grampo enferrujado da polaroide do chefe. */
const Staple = ({ side, s = OBJ_PX }) => (
  <PixelCanvas cacheKey="mapa-grampo" paint={paintStaple} w={STAPLE_SIZE.w} h={STAPLE_SIZE.h} scale={s} className={`polaroid-staple polaroid-staple-${side}`} />
);

/** Altura de cada andar (px), cabeçalho de cada região e folga embaixo. */
const STEP = 98;
const HEAD = 66;
const BOTTOM = 26;
const PER_REGION = HEAD + STEP * FLOORS;
/** Esquerda, centro e direita (em % da largura). */
const LANE_X = [19, 50, 81];

/** Posição de cada nó (o andar 1 da região 1 embaixo, o Comendador no topo) e as ligações. */
/** Versão 1.0.2: no modo infinito, a volta antes da região ("VOLTA 2 · "). */
const loopTag = (state) => ((state.run?.loop ?? 0) > 0 ? `VOLTA ${state.run.loop + 1} · ` : '');

function layoutOf(campaign) {
  const height = BOTTOM + PER_REGION * campaign.regions.length;
  const points = new Map();
  for (const region of campaign.regions) {
    const r = region.id - 1;
    for (const node of region.nodes) {
      // nos andares do meio cada nó sai um pouco do trilho (a teia fica orgânica, fixa pela semente)
      const middle = node.floor > 1 && node.floor < FLOORS;
      const h = mixSeed(campaign.seed, node.id);
      const jx = middle ? (h % 9) - 4 : 0;
      const jy = middle ? ((h >>> 8) % 15) - 7 : 0;
      // a placa da região fica embaixo (é por onde você entra), os andares sobem a partir dela
      const fromBottom = BOTTOM + r * PER_REGION + HEAD + STEP * (node.floor - 0.5);
      points.set(node.id, { node, x: LANE_X[node.lane] + jx, y: Math.round(height - fromBottom + jy) });
    }
  }
  const regions = campaign.regions.map((region, r) => ({
    ...REGIONS[region.id - 1],
    top: height - BOTTOM - (r + 1) * PER_REGION,
    height: PER_REGION + (r === 0 ? BOTTOM : 0),
  }));
  const edges = [];
  for (const region of campaign.regions) {
    for (const node of region.nodes) for (const to of node.next) edges.push([node.id, to]);
    // do chefe derrotado sobe para a entrada da próxima região
    if (region.id < campaign.regions.length) edges.push([region.boss, campaign.regions[region.id].entry]);
  }
  return { height, points, regions, edges };
}

/**
 * Versão 2.11, deitado: cada região é uma folha do caderno (700 × 368 unidades do palco), lado
 * a lado; os andares andam da esquerda para a direita e as três trilhas ficam uma embaixo da
 * outra. As folhas rolam de lado (o único scroll do jogo é o do mapa).
 */
const LAND_PAGE = Object.freeze({ w: PAGE_W * 2, h: PAGE_H * 2, gap: 30, edge: 16, lead: 96, step: 100 });
const LAND_LANES = [118, 218, 316];

function layoutLand(campaign) {
  const n = campaign.regions.length;
  const pages = campaign.regions.map((region, r) => ({ ...REGIONS[region.id - 1], left: LAND_PAGE.edge + r * (LAND_PAGE.w + LAND_PAGE.gap) }));
  const width = LAND_PAGE.edge * 2 + n * LAND_PAGE.w + (n - 1) * LAND_PAGE.gap;
  const points = new Map();
  for (const region of campaign.regions) {
    const page = pages[region.id - 1];
    for (const node of region.nodes) {
      const middle = node.floor > 1 && node.floor < FLOORS;
      const h = mixSeed(campaign.seed, node.id);
      const jx = middle ? (h % 15) - 7 : 0;
      const jy = middle ? ((h >>> 8) % 17) - 8 : 0;
      points.set(node.id, { node, x: page.left + LAND_PAGE.lead + LAND_PAGE.step * (node.floor - 1) + jx, y: LAND_LANES[node.lane] + jy });
    }
  }
  const edges = [];
  for (const region of campaign.regions) {
    for (const node of region.nodes) for (const to of node.next) edges.push([node.id, to]);
    if (region.id < n) edges.push([region.boss, campaign.regions[region.id].entry]);
  }
  return { width, height: LAND_PAGE.h, points, pages, edges };
}

/** Para onde a teia ainda leva a partir dos nós abertos. */
function reachableFrom(campaign, open) {
  const seen = new Set();
  const stack = [...open];
  while (stack.length) {
    const id = stack.pop();
    if (seen.has(id)) continue;
    seen.add(id);
    const node = campaign.byId.get(id);
    if (node.boss && node.region < campaign.regions.length) stack.push(campaign.regions[node.region].entry);
    else stack.push(...node.next);
  }
  return seen;
}

/** open = dá para entrar agora · done = já passou · ahead = mais adiante · gone = ficou fora do caminho. */
function statusesOf(state, campaign) {
  const open = availableNodes(state);
  const done = new Set(state.run.cleared);
  const ahead = reachableFrom(campaign, open);
  const openSet = new Set(open);
  const status = new Map();
  for (const id of campaign.byId.keys()) {
    if (done.has(id)) status.set(id, 'done');
    else if (openSet.has(id)) status.set(id, 'open');
    else if (ahead.has(id)) status.set(id, 'ahead');
    else status.set(id, 'gone');
  }
  return { status, open };
}

const STOP_ART = {
  shop: (cls) => <ValtinhoSprite className={cls} />,
  black: (cls) => <CorvoSprite className={cls} />,
  coins: (cls) => <TiaoMoedasSprite className={cls} />,
  event: (cls) => <EventPlaqueIcon className={cls} />,
};
const STOP_CAPTION = { shop: 'LOJA', black: 'BECO', coins: 'SEU TIÃO', event: '???' };
const STATUS_LABEL = { open: 'ABERTO', done: 'JÁ PASSOU', ahead: 'MAIS ADIANTE', gone: 'FORA DO CAMINHO' };

/**
 * Quem senta numa mesa só aparece quando o caminho até ela abre (ou depois de vencida).
 * Até lá a polaroid mostra "?" (o chefe, só a silhueta), também na região em que você está.
 */
const revealed = (status) => status === 'open' || status === 'done';

/**
 * Um nó da teia: polaroid do rival (mesa) ou ficha com o NPC (loja, beco, Seu Tião).
 * Deitado (`land`), x é em unidades do palco (não em %) e os objetos saem maiores.
 */
const WebNode = memo(function WebNode({ point, status, known, selected, tilt, onSelect, land = false }) {
  const { node } = point;
  const left = land ? point.x : `${point.x}%`;
  const s = land ? 2 : OBJ_PX;
  const fight = node.type === 'combat' || node.type === 'boss';
  const rival = fight ? getRival(node.rivalId) : null;
  const mod = tableModifierOf(node.mod);
  const label = fight
    ? `${node.boss ? 'Chefe' : 'Mesa'}: ${known ? rival.name : 'rival desconhecido'}${mod ? `, regra da mesa: ${mod.name}` : ''}`
    : NODE_LABEL[node.type];
  const cls = `web-node web-${status} ${selected ? 'web-selected' : ''}`;
  if (fight && !node.boss) {
    // Versão 2.0: mesa comum: a tampinha amassada, com o rival no miolo
    const variant = [...node.id].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 5;
    return (
      <button
        type="button"
        className={`${cls} web-cap`}
        style={{ left, top: point.y, rotate: `${tilt * 2}deg` }}
        onClick={() => onSelect(node.id)}
        aria-label={`${label}, andar ${node.floor} (${STATUS_LABEL[status].toLowerCase()})`}
        aria-pressed={selected}
      >
        <span className="web-cap-art">
          <PixelCanvas cacheKey={`mapa-tampinha-${variant}`} paint={() => paintBottleCap(variant)} w={CAP_SIZE.w} h={CAP_SIZE.h} scale={s} />
          <span className="web-cap-face" style={{ rotate: `${-tilt * 2}deg` }}>
            {known ? <RivalAvatar rival={rival} mood={status === 'done' ? 'hurt' : 'idle'} size={land ? 40 : 30} smoke={false} /> : <span className="map-node-lock font-pixel">?</span>}
          </span>
          {status === 'done' && <span aria-hidden="true" className="chalk-x" />}
        </span>
        <span className="web-cap-caption font-pixel">{known ? shortRivalName(rival.name) : '???'}</span>
        {mod && (
          <span aria-hidden="true" className="map-mod-badge">
            <TableModIcon icon={mod.icon} className="h-full w-full" />
          </span>
        )}
      </button>
    );
  }
  if (fight) {
    const photo = (node.boss ? 56 : 40) * (land ? 1.25 : 1);
    return (
      <button
        type="button"
        className={`${cls} map-polaroid web-fight ${node.boss ? 'map-node-boss' : ''}`}
        style={{ left, top: point.y, rotate: `${tilt}deg` }}
        onClick={() => onSelect(node.id)}
        aria-label={`${label}, andar ${node.floor} (${STATUS_LABEL[status].toLowerCase()})`}
        aria-pressed={selected}
      >
        <span aria-hidden="true" className="polaroid-tape" />
        <Staple side="l" s={s} />
        <Staple side="r" s={s} />
        <span className="polaroid-photo" style={{ width: photo, height: photo }}>
          {known ? (
            <RivalAvatar rival={rival} mood={status === 'done' ? 'hurt' : 'idle'} size={photo} smoke={false} />
          ) : node.boss ? (
            <span className="block map-silhouette">
              <RivalAvatar rival={rival} mood="idle" size={photo} smoke={false} bare />
            </span>
          ) : (
            <span className="map-node-lock font-pixel">?</span>
          )}
          {status === 'done' && <span aria-hidden="true" className="chalk-x" />}
        </span>
        <span className="polaroid-caption font-pixel">{known ? rival.name.toUpperCase() : '???'}</span>
        {node.boss && <span className="map-boss-tag font-pixel">CHEFE</span>}
        {/* Patch 0.9.4: selo da regra de mesa gravado no canto da polaroid */}
        {mod && (
          <span aria-hidden="true" className="map-mod-badge">
            <TableModIcon icon={mod.icon} className="h-full w-full" />
          </span>
        )}
      </button>
    );
  }
  return (
    <button
      type="button"
      className={`${cls} web-stop web-stop-${node.type} web-stop-obj`}
      style={{ left, top: point.y }}
      onClick={() => onSelect(node.id)}
      aria-label={`${label}, andar ${node.floor} (${STATUS_LABEL[status].toLowerCase()})`}
      aria-pressed={selected}
    >
      {/* Versão 2.0: a etiqueta de papel em cima e o objeto em pixel art */}
      <span className="web-tag font-pixel">{STOP_CAPTION[node.type]}</span>
      <span className="web-obj">{STOP_OBJ[node.type]?.(s) ?? STOP_ART[node.type]('web-stop-art')}</span>
      {status === 'done' && <span aria-hidden="true" className="chalk-x" />}
    </button>
  );
});

/**
 * O que tem no nó escolhido: a arte, o tipo, o nome, a linha de baixo, as notas e o texto do
 * botão (o comprido do rodapé em pé e o curto da comanda deitada).
 */
function nodeInfo({ node, status, known, farRegion, mode, loop = 0, closed = false, artSize = 46 }) {
  const unknownLine = farRegion ? 'Ainda não chegou nessa região.' : 'Só aparece quando o caminho até aqui abrir.';
  const fight = node.type === 'combat' || node.type === 'boss';
  // nas Peças Pretas o rodapé mostra o baralho, os talismãs e os corações do modo difícil
  const rival = fight ? rivalFor(node.rivalId, mode) : null;
  const sprite = artSize >= 56 ? 'h-14 w-14 shrink-0' : 'h-12 w-12 shrink-0';
  let art;
  let title;
  let line;
  let notes;
  let action;
  let short;
  let kind = NODE_LABEL[node.type];
  if (fight) {
    if (known) kind = node.boss ? 'CHEFE' : 'MESA';
    art = (
      <div className={`avatar-frame shrink-0 self-start ${known ? '' : 'map-silhouette'}`}>
        <RivalAvatar rival={rival} mood={status === 'done' ? 'hurt' : 'smug'} size={artSize} smoke={known} bare={!known} />
      </div>
    );
    title = known ? rival.name.toUpperCase() : '???';
    line = known ? `${rival.title} · ${rival.hearts + loopHeartBonus(loop, rival)}♥` : unknownLine;
    // só o jeito de jogar dele (sem nível de IA nem pedras de grife)
    notes = known ? [rivalBlurb(rival.id)] : [];
    action = `SENTAR À MESA · ${rival.name.toUpperCase()}`;
    short = node.boss ? 'ENCARAR O CHEFE' : 'SENTAR À MESA';
  } else if (node.type === 'shop') {
    art = <ValtinhoSprite className={sprite} />;
    title = 'LOJA DO VALTINHO';
    line = 'Talismãs e pedras de grife. Desvio sem luta.';
    notes = closed ? ['Só no Osso: a loja está de portas fechadas. Você passa reto.'] : ['O balcão de sempre: compre, venda a 50% e reembaralhe a vitrine.'];
    action = closed ? 'PASSAR RETO (FECHADA)' : 'ENTRAR NA LOJA';
    short = closed ? 'PASSAR RETO' : 'ENTRAR NA LOJA';
  } else if (node.type === 'black') {
    art = <CorvoSprite className={sprite} />;
    title = 'MERCADO NEGRO';
    line = 'O Corvo da Madrugada, no beco escuro.';
    notes = closed ? ['Só no Osso: o beco está vazio esta noite. Você passa reto.'] : ['Só talismãs Necróticos, de $18 a $26. Fortes, e cobram o preço deles.'];
    action = closed ? 'PASSAR RETO (FECHADO)' : 'ENTRAR NO BECO';
    short = closed ? 'PASSAR RETO' : 'ENTRAR NO BECO';
  } else if (node.type === 'event') {
    art = <EventPlaqueIcon className={sprite} />;
    title = 'IMPREVISTO DA NOITE [?]';
    line = 'Um imprevisto da noite.';
    notes = ['Duas escolhas: arriscar ou ficar na sua. O que é, só se descobre entrando.'];
    action = 'ENCARAR O IMPREVISTO';
    short = 'ENCARAR';
  } else {
    art = <TiaoMoedasSprite className={sprite} />;
    title = 'SEU TIÃO DAS MOEDAS';
    line = 'Um velho no engradado de cerveja.';
    notes = [`Gorjeta na hora: de $${COIN_EVENT_MIN} a $${COIN_EVENT_MAX}. Sem mesa, sem risco.`];
    action = 'SENTAR COM O SEU TIÃO';
    short = 'SENTAR COM ELE';
  }
  return { fight, art, kind, title, line, notes, action, short, mod: fight ? tableModifierOf(node.mod) : null };
}

/** A regra de mesa do confronto, em âmbar (Patch 0.9.4). */
const ModBanner = ({ mod }) => (
  <div className="map-mod-banner mt-1.5" role="note">
    <TableModIcon icon={mod.icon} className="map-mod-banner-icon" />
    <div className="min-w-0">
      <p className="map-mod-banner-name">REGRA DA MESA: {mod.name.toUpperCase()}</p>
      <p className="map-mod-banner-rule">{mod.rule}</p>
    </div>
  </div>
);

/** Texto e botão do rodapé para o nó escolhido. */
function NodeDetail({ node, status, known, farRegion, mode, loop = 0, closed = false, onEnter }) {
  const { fight, art, kind, title, line, notes, action, mod } = nodeInfo({ node, status, known, farRegion, mode, loop, closed });
  const open = status === 'open';
  return (
    <>
      <div className="flex gap-3">
        {art}
        <div className="min-w-0 flex-1">
          <p className="font-pixel text-[7px] text-bone-400">
            ANDAR {node.floor}/{FLOORS} · {kind} · {STATUS_LABEL[status]}
          </p>
          <p className="mt-1 truncate font-pixel text-[10px] text-bone-50">{title}</p>
          <p className="truncate font-term text-[16px] leading-none text-bone-300">{line}</p>
        </div>
      </div>
      {mod && <ModBanner mod={mod} />}
      {notes.length > 0 && !(fight && node.mod) && (
        <ul className="web-notes mt-1.5 grid gap-0.5 font-term text-[15px] leading-[1.05] text-bone-200">
          {notes.map((n, i) => (
            <li key={n} className={i > 0 && fight ? 'text-brass-300' : ''}>
              {n}
            </li>
          ))}
        </ul>
      )}
      {open ? (
        <button type="button" data-tone="play" className="btn-pixel mt-2 w-full text-[11px]" onClick={() => onEnter(node.id)}>
          {action}
        </button>
      ) : (
        <p className="web-hint mt-2 font-pixel text-[8px] leading-relaxed">TOQUE NUM CAMINHO ACESO PARA SEGUIR</p>
      )}
    </>
  );
}

/** Versão 2.11: a comanda presa na prancheta (o mapa deitado), com o que tem no nó escolhido. */
function NodeCard({ node, status, known, farRegion, mode, loop = 0, closed = false, heal, onEnter }) {
  const { fight, art, kind, title, line, notes, short, mod } = nodeInfo({ node, status, known, farRegion, mode, loop, closed, artSize: 56 });
  const open = status === 'open';
  return (
    <section key={node.id} className="ml-card" aria-live="polite" aria-label={title}>
      <p className="ml-card-kind">
        ANDAR {node.floor}/{FLOORS} · {kind} · {STATUS_LABEL[status]}
      </p>
      <div className="ml-card-head">
        {art}
        <div className="min-w-0 flex-1">
          <p className="ml-card-title">{title}</p>
          <p className="ml-card-line">{line}</p>
        </div>
      </div>
      {mod && <ModBanner mod={mod} />}
      {notes.length > 0 && !(fight && node.mod) && (
        <ul className="ml-card-notes">
          {notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
      <p className="ml-card-heal">{heal}</p>
      {open ? (
        <DominoKey label={short} pips={fight ? 6 : 3} tone="ivory" w={248} h={50} className="ml-go is-main" onClick={() => onEnter(node.id)} />
      ) : (
        <p className="ml-card-hint">TOQUE NUM CAMINHO ACESO PARA SEGUIR</p>
      )}
    </section>
  );
}

/** O mapa deitado: a mesa com as folhas do caderno rolando de lado e a prancheta da comanda. */
function MapLand({ state, campaign, status, open, onEnter, onMenu, press }) {
  const { width, height, points, pages, edges } = useMemo(() => layoutLand(campaign), [campaign]);
  const [picked, setPicked] = useState(null);
  const scrollRef = useRef(null);
  const regionId = mapRegionId(state);
  const region = REGIONS[regionId - 1];
  const selectedId = picked && points.has(picked) ? picked : (open[0] ?? state.run.node ?? campaign.regions[0].entry);
  const selected = points.get(selectedId).node;
  const focusX = open.length ? Math.round(open.reduce((sum, id) => sum + points.get(id).x, 0) / open.length) : 0;
  const floorNow = open.length ? points.get(open[0]).node.floor : FLOORS;

  // abre com os próximos caminhos um pouco à esquerda do meio
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = Math.max(0, focusX - el.clientWidth * 0.42);
  }, [focusX]);

  const path = state.run.path;
  const stepOf = new Map(path.map((id, i) => [id, i]));
  const edgeClass = ([a, b]) => {
    if (stepOf.has(a) && stepOf.get(b) === stepOf.get(a) + 1) return 'web-edge-done';
    if (a === state.run.node && status.get(b) === 'open') return 'web-edge-open';
    if (status.get(a) === 'gone' || status.get(b) === 'gone') return 'web-edge-gone';
    return 'web-edge';
  };
  const curve = ([a, b]) => {
    const p = points.get(a);
    const q = points.get(b);
    const bend = ((mixSeed(campaign.seed, `${a}>${b}`) % 7) - 3) * 4;
    return `M${p.x} ${p.y} Q${(p.x + q.x) / 2} ${(p.y + q.y) / 2 + bend} ${q.x} ${q.y}`;
  };
  const heal = modeOf(state.mode).healPerTable
    ? `Vencer mesa: +${modeOf(state.mode).healPerTable}♥ (chefe também). Loja e beco são opcionais.`
    : `Vencer mesa: +${HEAL_AFTER_NODE}♥. Chefe: cura tudo. Loja e beco são opcionais.`;

  return (
    <div className={`map-screen map-land map-atmo-${region.atmosphere}`}>
      <LandStage paint={() => paintMapBack()} cacheKey="land-mapa-mesa" pad={MAP_PAD} bleed="#120a05" label="Mapa da campanha">
        <header className="ml-hud">
          <div className="ml-where">
            <p className="ml-badges">
              {state.maleta && state.maleta !== 'classica' && <span className="map-maleta-badge">{maletaOf(state.maleta).short} · </span>}
              {modeBadge(state.mode) && <span className={state.mode === 'inferno' ? 'map-inferno-badge' : 'map-hard-badge'}>{modeBadge(state.mode)}</span>}
              {state.challenge && <span className="map-challenge-badge">{challengeOf(state.challenge).name.toUpperCase()} · </span>}
              {loopTag(state)}REGIÃO {regionId}/{REGIONS.length} · ANDAR {floorNow}/{FLOORS}
              {open.length > 1 ? ` · ${open.length} CAMINHOS` : ''}
            </p>
            <h1 className="ml-region">{region.name}</h1>
          </div>
          <div className="ml-stats">
            <HeartsBar current={state.hearts.player} max={state.maxHearts.player} pixel={2} label={`Você: ${state.hearts.player} de ${state.maxHearts.player} corações`} />
            <CoinCount value={state.coins.player} />
          </div>
          <Hotbar relics={state.relics.player} slots={relicSlotsFor(state)} size={30} press={press} label="Seus talismãs" />
          <button type="button" onClick={onMenu} className="ml-menu" aria-label="Voltar ao menu">
            <MenuGlyph size={22} />
          </button>
        </header>

        <div ref={scrollRef} className="ml-scroll">
          <div className="ml-strip map-paper" style={{ width, height }}>
            {pages.map((p) => (
              <section key={p.id} className={`ml-page ${p.id === regionId ? 'is-here' : 'web-region-far'}`} style={{ left: p.left }} aria-label={p.name}>
                <PixelCanvas cacheKey={`mapa-folha-${p.id}-${campaign.seed % 997}`} paint={() => paintMapPage((campaign.seed % 997) * 3 + p.id, p.atmosphere)} w={PAGE_W} h={PAGE_H} scale={2} className="ml-page-art" />
                <div className="ml-page-head">
                  <p className="ml-page-name">{p.name}</p>
                  <p className="ml-page-sub">{p.subtitle}</p>
                </div>
              </section>
            ))}
            <svg className="ml-web" viewBox={`0 0 ${width} ${height}`} width={width} height={height} aria-hidden="true">
              <defs>
                <filter id="chalk-rough-land" x="-2%" y="-5%" width="104%" height="110%">
                  <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="grain" />
                  <feDisplacementMap in="SourceGraphic" in2="grain" scale="1.6" />
                </filter>
              </defs>
              <g filter="url(#chalk-rough-land)">
                {edges.map((edge) => (
                  <path key={`${edge[0]}>${edge[1]}`} d={curve(edge)} className={edgeClass(edge)} />
                ))}
              </g>
            </svg>
            {[...points.values()].map((p) => (
              <WebNode
                key={p.node.id}
                point={p}
                status={status.get(p.node.id)}
                known={revealed(status.get(p.node.id))}
                selected={p.node.id === selectedId}
                tilt={(mixSeed(campaign.seed, `tilt-${p.node.id}`) % 7) - 3}
                onSelect={setPicked}
                land
              />
            ))}
          </div>
        </div>

        <NodeCard
          node={selected}
          status={status.get(selected.id)}
          known={revealed(status.get(selected.id))}
          farRegion={selected.region > regionId}
          mode={state.mode}
          loop={state.run?.loop ?? 0}
          closed={state.challenge === 'soNoOsso' && (selected.type === 'shop' || selected.type === 'black')}
          heal={heal}
          onEnter={onEnter}
        />
      </LandStage>
    </div>
  );
}

/**
 * Mapa da campanha em teia (Patch 0.6.1): as 3 regiões empilhadas, do Boteco (embaixo)
 * ao Submundo (no topo). Cada região sobe 6 andares: entrada, 4 andares de bifurcações
 * (mesas, Loja do Valtinho, Mercado Negro, Seu Tião) e o chefe. Os caminhos abertos
 * pulsam; o que você já percorreu fica riscado a giz; o que ficou para trás apaga. O rival
 * de cada mesa só aparece quando o caminho até ela abre (antes disso, "?").
 * Tocar num nó mostra o que tem nele; o botão do rodapé entra no nó escolhido.
 */
export default function CampaignMap(props) {
  const landscape = useLandscape();
  const novo = useNovo();
  const campaign = campaignOf(props.state);
  const { status, open } = useMemo(() => statusesOf(props.state, campaign), [props.state, campaign]);
  if (landscape && novo) return <MapNovo {...props} campaign={campaign} status={status} open={open} />;
  if (landscape) return <MapLand {...props} campaign={campaign} status={status} open={open} />;
  return <MapStand {...props} campaign={campaign} status={status} open={open} />;
}

/**
 * Versão 2.24, visual novo: o caderno do mapa com os pontos bem espaçados (a folha rola de lado).
 * Os andares andam da esquerda para a direita, 150 px um do outro; as três trilhas, 78 px.
 */
const NV_MAP = Object.freeze({ lead: 90, step: 150, lanes: [96, 174, 252], tail: 130 });

function layoutNovo(campaign) {
  const points = new Map();
  for (const region of campaign.regions) {
    for (const node of region.nodes) {
      const h = mixSeed(campaign.seed, node.id);
      const middle = node.floor > 1 && node.floor < FLOORS;
      const jy = middle ? ((h >>> 8) % 13) - 6 : 0;
      points.set(node.id, { node, x: NV_MAP.lead + NV_MAP.step * ((region.id - 1) * FLOORS + node.floor - 1), y: NV_MAP.lanes[node.lane] + jy });
    }
  }
  const edges = [];
  const n = campaign.regions.length;
  for (const region of campaign.regions) {
    for (const node of region.nodes) for (const to of node.next) edges.push([node.id, to]);
    if (region.id < n) edges.push([region.boss, campaign.regions[region.id].entry]);
  }
  return { width: NV_MAP.lead + NV_MAP.step * (n * FLOORS - 1) + NV_MAP.tail, points, edges };
}

/** Um ponto do mapa novo: a moldura de madeira com quem (ou o que) está lá e a etiqueta. */
const NovoNode = memo(function NovoNode({ point, status, known, selected, here, onSelect }) {
  const { node } = point;
  const fight = node.type === 'combat' || node.type === 'boss';
  const rival = fight ? getRival(node.rivalId) : null;
  const label = fight ? (known ? shortRivalName(rival.name) : node.boss ? 'CHEFE' : 'MESA ???') : STOP_CAPTION[node.type];
  const cls = `q-node q-t-${node.boss ? 'boss' : node.type} q-reg-${node.region} ${node.boss ? 'q-boss' : ''} ${status === 'done' ? 'q-done' : ''} ${status === 'open' ? 'q-now' : ''} ${fight && !known && !node.boss ? 'q-lock' : ''} ${status === 'gone' ? 'q-gone' : ''} ${selected ? 'q-pick' : ''}`;
  return (
    <button type="button" className={cls} style={{ left: point.x, top: point.y - (node.boss ? 60 : 38) }} onClick={() => onSelect(node.id)} aria-pressed={selected} aria-label={`${label}, andar ${node.floor} (${STATUS_LABEL[status].toLowerCase()})`}>
      {node.boss && <span className="q-crown" aria-hidden="true" />}
      {!node.boss && <span className="q-ntape" aria-hidden="true" />}
      <span className="q-pic">
        <span className="q-scene" aria-hidden="true" />
        {fight ? (
          known || node.boss ? (
            <span className={known ? '' : 'map-silhouette'}>
              <RivalAvatar rival={rival} mood={status === 'done' ? 'hurt' : 'idle'} size={node.boss ? 84 : 54} smoke={false} bare />
            </span>
          ) : (
            '?'
          )
        ) : (
          <span className="q-obj">{novoObj(node.type)}</span>
        )}
      </span>
      {node.boss && <span className="q-banner">CHEFE</span>}
      <span className="q-tag">{node.boss ? `ANDAR ${node.floor}` : label.toUpperCase()}</span>
      {here && <span className="q-pin" aria-hidden="true" />}
    </button>
  );
});

function MapNovo({ state, campaign, status, open, onEnter, onMenu, press }) {
  const { width, points, edges } = useMemo(() => layoutNovo(campaign), [campaign]);
  const [picked, setPicked] = useState(null);
  const scrollRef = useRef(null);
  const regionId = mapRegionId(state);
  const region = REGIONS[regionId - 1];
  const selectedId = picked && points.has(picked) ? picked : (open[0] ?? state.run.node ?? campaign.regions[0].entry);
  const selected = points.get(selectedId).node;
  const focusX = open.length ? Math.round(open.reduce((sum, id) => sum + points.get(id).x, 0) / open.length) : 0;
  const floorNow = open.length ? points.get(open[0]).node.floor : FLOORS;
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = Math.max(0, focusX - el.clientWidth * 0.5);
  }, [focusX]);

  const path = state.run.path;
  const stepOf = new Map(path.map((id, i) => [id, i]));
  const edgeClass = ([a, b]) => {
    if (stepOf.has(a) && stepOf.get(b) === stepOf.get(a) + 1) return 'q-edge q-edge-done';
    if (a === state.run.node && status.get(b) === 'open') return 'q-edge q-edge-open';
    if (status.get(a) === 'gone' || status.get(b) === 'gone') return 'q-edge q-edge-gone';
    return 'q-edge';
  };
  const selStatus = status.get(selected.id);
  const known = revealed(selStatus);
  const closed = state.challenge === 'soNoOsso' && (selected.type === 'shop' || selected.type === 'black');
  const info = nodeInfo({ node: selected, status: selStatus, known, farRegion: selected.region > regionId, mode: state.mode, loop: state.run?.loop ?? 0, closed, artSize: 56 });
  const perTable = modeOf(state.mode).healPerTable;
  const slots = relicSlotsFor(state);
  const badge = modeBadge(state.mode);
  // versão 2.48: a mesa, o caderno e as tábuas em volume (enquanto não chega, o fundo de sempre)
  const back = useNovoBack('map');
  return (
    <NovoStage kind="map" bleed="#1c0d05" label="Mapa da campanha" className={`map-atmo-${region.atmosphere} ${back ? 'q-vol' : ''}`}>
      {back && <div className="q-volbg" aria-hidden="true" style={{ backgroundImage: `url(${back})` }}>
          <StageSway image={back} />
        </div>}
      <span className="q-deskcoins" aria-hidden="true">
        <VolSprite name="obj-coins" />
      </span>
      <span className="q-cap" style={{ left: 598, top: 382 }} aria-hidden="true" />
      <span className="q-cap q-cap-g" style={{ left: 626, top: 372 }} aria-hidden="true" />
      <span className="q-pencil" aria-hidden="true" />
      <span className="q-dom" style={{ left: 372, top: 372, transform: 'rotate(72deg)' }} />
      <span className="q-dom" style={{ left: 430, top: 376, transform: 'rotate(-14deg)' }} />
      <NovoLamp left={300} top={0} />
      <div className="q-cone" style={{ left: 110, top: 20, width: 430, height: 400 }} />
      <div className="q-topbar">
        <NovoLogo />
        <div className="q-wood q-dark q-status q-info">
          <span className="q-nail" style={{ left: 4, top: 4 }} />
          <span className="q-nail" style={{ right: 4, top: 4 }} />
          <div className="q-where">
            {state.maleta && state.maleta !== 'classica' ? `${maletaOf(state.maleta).short} · ` : ''}
            {badge}
            {state.challenge ? `${challengeOf(state.challenge).name.toUpperCase()} · ` : ''}
            {(badge || state.challenge || (state.maleta && state.maleta !== 'classica')) && <br />}
            {loopTag(state)}REGIÃO {regionId}/{REGIONS.length} · ANDAR {floorNow}/{FLOORS}
          </div>
          <NovoHearts current={state.hearts.player} max={state.maxHearts.player} />
          <div className="q-money">
            <span className="q-coin" />${state.coins.player}
          </div>
          <div style={{ display: 'flex', gap: 4 }} role="group" aria-label="Seus talismãs">
            {Array.from({ length: Math.max(slots, 4) }, (_, i) => {
              const relic = getRelic(state.relics.player[i]);
              return (
                <span key={relic?.id ?? `e${i}`} className="q-inset q-slot" {...(relic ? press({ kind: 'relic', id: relic.id, owner: 'player' }) : {})}>
                  {relic && <RelicIcon relic={relic} size={18} />}
                </span>
              );
            })}
          </div>
        </div>
        <button type="button" className="q-wood q-gear" onClick={onMenu} aria-label="Menu">
          <MenuGlyph size={18} />
        </button>
      </div>

      <div className="q-book">
        <div className="q-spiral" />
        <div className="q-paper">
          <svg className="q-town" viewBox="0 0 600 300" shapeRendering="crispEdges" aria-hidden="true" dangerouslySetInnerHTML={{ __html: TOWN_SVG }} />
        </div>
        <span className="q-tape" style={{ left: 250, top: -6, transform: 'rotate(3deg)' }} />
        <span className="q-clip" />
        <div ref={scrollRef} className="q-scroll">
          <div className="q-strip" style={{ width }}>
            <svg className="q-path" viewBox={`0 0 ${width} 300`} width={width} height={300} aria-hidden="true">
              {edges.map((edge) => {
                const p = points.get(edge[0]);
                const q = points.get(edge[1]);
                return <line key={`${edge[0]}>${edge[1]}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} className={edgeClass(edge)} />;
              })}
            </svg>
            {campaign.regions.map((r) => {
              const x0 = NV_MAP.lead + NV_MAP.step * (r.id - 1) * FLOORS;
              const info = REGIONS[r.id - 1];
              const boss = points.get(r.boss);
              return (
                <Fragment key={r.id}>
                  {r.id > 1 && <span className="q-cut" style={{ left: x0 - NV_MAP.step / 2 }} aria-hidden="true" />}
                  {r.id > 1 && (
                    <span className="q-rhead" style={{ left: x0 - 40 }}>
                      {info.name.toUpperCase()}
                      <small>{info.subtitle}</small>
                    </span>
                  )}
                  <span className="q-stamp" style={{ left: x0 + NV_MAP.step * 2.6, right: 'auto', top: 14, bottom: 'auto' }}>
                    REGIÃO {r.id}
                  </span>
                  {Array.from({ length: FLOORS }, (_, f) => (
                    <span key={f} className="q-floor-mark" style={{ left: x0 + NV_MAP.step * f }}>
                      {f + 1 === FLOORS ? 'chefe' : `${f + 1}º andar`}
                    </span>
                  ))}
                  {boss && (
                    <span className="q-note" style={{ left: boss.x - 150, top: boss.y + 52 }}>
                      cuidado com o chefe!
                    </span>
                  )}
                </Fragment>
              );
            })}
            <span className="q-note q-start" style={{ left: NV_MAP.lead - 70, top: 26 }}>
              começou aqui ↓
            </span>
            {points.get(state.run.node) && (
              <span className="q-here" style={{ left: points.get(state.run.node).x - 52, top: points.get(state.run.node).y - 66 }}>
                VOCÊ ESTÁ AQUI ↓
              </span>
            )}
            <span className="q-ring" style={{ left: NV_MAP.lead + NV_MAP.step * 2.4, top: 200 }} aria-hidden="true" />
            <span className="q-ring" style={{ left: NV_MAP.lead + NV_MAP.step * 8.6, top: 30 }} aria-hidden="true" />
            <span className="q-ring" style={{ left: NV_MAP.lead + NV_MAP.step * 14.3, top: 190 }} aria-hidden="true" />
            {[...points.values()].map((p) => (
              <NovoNode key={p.node.id} point={p} status={status.get(p.node.id)} known={revealed(status.get(p.node.id))} selected={p.node.id === selectedId} here={p.node.id === state.run.node} onSelect={setPicked} />
            ))}
          </div>
        </div>
        <svg className="q-rose q-rose-nv" viewBox="0 0 60 60" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ROSE_SVG }} />
        <div className="q-ribbon">
          <h2>{region.name.toUpperCase()}</h2>
          <p>{region.subtitle}</p>
        </div>
      </div>

      <div className="q-wood q-side" key={selected.id} aria-live="polite">
        <span className="q-chain" style={{ left: 46 }} />
        <span className="q-chain" style={{ right: 46 }} />
        <h3 className="q-wood q-dark">ANDAR {selected.floor}</h3>
        <div className={`q-inset q-card ${info.mod ? 'q-has-rule' : ''}`}>
          <span className={`q-chefe ${selected.boss ? '' : 'q-plain'}`}>
            {selected.boss ? '☠ ' : ''}
            {info.fight ? info.kind : 'DESVIO'}
          </span>
          <p className="q-name">{info.title}</p>
          <div className="q-row">
            <div className="q-photo">{info.art}</div>
            <p>{info.line}</p>
          </div>
          {info.mod ? (
            <p className="q-rule">
              <b>REGRA DA MESA: {info.mod.name.toUpperCase()}</b>
              {info.mod.rule}
            </p>
          ) : (
            info.notes[0] && <p className="q-rule q-plainrule">{info.notes[0]}</p>
          )}
          {info.fight && (
            <>
              <p className="q-rew">· · · AO VENCER · · ·</p>
              <div className="q-chips">
                <span className="q-inset">
                  +{perTable || HEAL_AFTER_NODE} <span className="q-heart" style={{ width: 12, height: 11 }} />
                </span>
                {selected.boss && !perTable && <span className="q-inset">CURA TUDO</span>}
              </div>
            </>
          )}
        </div>
        {selStatus === 'open' ? (
          <button type="button" className={`q-gold q-go ${info.fight ? '' : 'q-go-long'}`} onClick={() => onEnter(selected.id)}>
            ▶ {info.fight ? 'JOGAR' : info.short}
          </button>
        ) : (
          <p className="q-hint">TOQUE NUM PONTO ACESO PARA SEGUIR</p>
        )}
      </div>
      <button type="button" className="q-wood q-btn q-back" onClick={onMenu}>
        ◀ MENU
      </button>
    </NovoStage>
  );
}

/** O mapa em pé (a teia subindo numa folha só, com o rodapé). */
function MapStand({ state, campaign, status, open, onEnter, onMenu, press }) {
  const { height, points, regions, edges } = useMemo(() => layoutOf(campaign), [campaign]);
  const [picked, setPicked] = useState(null);
  const scrollRef = useRef(null);
  const regionId = mapRegionId(state);
  const region = REGIONS[regionId - 1];
  const selectedId = picked && points.has(picked) ? picked : (open[0] ?? state.run.node ?? campaign.regions[0].entry);
  const selected = points.get(selectedId).node;
  const focusY = open.length ? Math.round(open.reduce((sum, id) => sum + points.get(id).y, 0) / open.length) : 0;
  const floorNow = open.length ? points.get(open[0]).node.floor : FLOORS;

  // abre com os próximos caminhos no meio da tela
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = Math.max(0, focusY - el.clientHeight * 0.55);
  }, [focusY]);

  const path = state.run.path;
  const stepOf = new Map(path.map((id, i) => [id, i]));
  const edgeClass = ([a, b]) => {
    if (stepOf.has(a) && stepOf.get(b) === stepOf.get(a) + 1) return 'web-edge-done';
    if (a === state.run.node && status.get(b) === 'open') return 'web-edge-open';
    if (status.get(a) === 'gone' || status.get(b) === 'gone') return 'web-edge-gone';
    return 'web-edge';
  };
  const curve = ([a, b]) => {
    const p = points.get(a);
    const q = points.get(b);
    const bend = ((mixSeed(campaign.seed, `${a}>${b}`) % 7) - 3) * 0.8;
    return `M${p.x} ${p.y} Q${(p.x + q.x) / 2 + bend} ${(p.y + q.y) / 2} ${q.x} ${q.y}`;
  };

  return (
    <div className={`map-screen map-atmo-${region.atmosphere} fixed inset-0 z-[55] flex flex-col`} role="main" aria-label="Mapa da campanha">
      <header className="map-header relative z-10 shrink-0 px-3 pb-2" style={{ paddingTop: 'max(env(safe-area-inset-top), 10px)' }}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-pixel text-[7px] text-bone-400">
              {state.maleta && state.maleta !== 'classica' && <span className="map-maleta-badge">{maletaOf(state.maleta).short} · </span>}
              {modeBadge(state.mode) && <span className={state.mode === 'inferno' ? 'map-inferno-badge' : 'map-hard-badge'}>{modeBadge(state.mode)}</span>}
              {state.challenge && <span className="map-challenge-badge">{challengeOf(state.challenge).name.toUpperCase()} · </span>}
              {loopTag(state)}REGIÃO {regionId}/{REGIONS.length} · ANDAR {floorNow}/{FLOORS}
              {open.length > 1 ? ` · ${open.length} CAMINHOS` : ''}
            </p>
            <h1 className="mt-1 truncate font-pixel text-[11px] leading-snug text-bone-50 text-shadow-pixel">{region.name}</h1>
          </div>
          <button type="button" onClick={onMenu} className="icon-btn shrink-0" aria-label="Voltar ao menu">
            <MenuGlyph size={20} />
          </button>
        </div>
        <div className="mt-2 flex items-center justify-between gap-2">
          <HeartsBar current={state.hearts.player} max={state.maxHearts.player} pixel={2} label={`Você: ${state.hearts.player} de ${state.maxHearts.player} corações`} />
          <CoinCount value={state.coins.player} />
          <Hotbar relics={state.relics.player} slots={relicSlotsFor(state)} size={24} press={press} label="Seus talismãs" />
        </div>
      </header>

      <div ref={scrollRef} className="map-scroll relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
        <div className="map-paper relative mx-auto w-full max-w-[460px]" style={{ height }}>
          {/* Versão 1.5: a teia desenhada numa folha de papel de pão (manchas de copo, dobras) */}
          <BotecoBackdrop scene="map" seed={campaign.seed % 997} className="absolute inset-0" />
          {regions.map((r) => (
            <section
              key={r.id}
              className={`map-region map-region-${r.atmosphere} absolute inset-x-0 ${r.id === regionId ? '' : 'web-region-far'}`}
              style={{ top: r.top, height: r.height }}
              aria-label={r.name}
            />
          ))}

          {/* caminhos riscados a caneta esferográfica azul (o filtro deixa o traço falhado) */}
          <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <filter id="chalk-rough" x="-5%" y="-1%" width="110%" height="102%">
                <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="grain" />
                <feDisplacementMap in="SourceGraphic" in2="grain" scale="0.8" />
              </filter>
            </defs>
            <g filter="url(#chalk-rough)">
              {edges.map((edge) => (
                <path key={`${edge[0]}>${edge[1]}`} d={curve(edge)} className={edgeClass(edge)} vectorEffect="non-scaling-stroke" />
              ))}
            </g>
          </svg>

          {regions.map((r) => (
            <div key={`head-${r.id}`} className="map-region-head web-region-head absolute inset-x-3 text-center" style={{ top: r.top + PER_REGION - HEAD + 8 }}>
              <p className="font-pixel text-[9px] leading-snug text-bone-50 text-shadow-pixel">{r.name}</p>
              <p className="font-term text-[15px] leading-none text-bone-300">{r.subtitle}</p>
            </div>
          ))}

          {[...points.values()].map((p) => (
            <WebNode
              key={p.node.id}
              point={p}
              status={status.get(p.node.id)}
              known={revealed(status.get(p.node.id))}
              selected={p.node.id === selectedId}
              tilt={(mixSeed(campaign.seed, `tilt-${p.node.id}`) % 7) - 3}
              onSelect={setPicked}
            />
          ))}
        </div>
      </div>

      <footer className="map-footer relative z-10 shrink-0 px-3 pt-2.5" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 12px)' }}>
        <NodeDetail
          node={selected}
          status={status.get(selected.id)}
          known={revealed(status.get(selected.id))}
          farRegion={selected.region > regionId}
          mode={state.mode}
          loop={state.run?.loop ?? 0}
          closed={state.challenge === 'soNoOsso' && (selected.type === 'shop' || selected.type === 'black')}
          onEnter={onEnter}
        />
        <p className="mt-1.5 font-pixel text-[7px] leading-relaxed text-bone-400">
          {modeOf(state.mode).healPerTable
            ? `VENCER MESA: +${modeOf(state.mode).healPerTable}♥ (CHEFE TAMBÉM) · LOJA E BECO SÃO OPCIONAIS`
            : `VENCER MESA: +${HEAL_AFTER_NODE}♥ · CHEFE: CURA TUDO · LOJA E BECO SÃO OPCIONAIS`}
        </p>
      </footer>
    </div>
  );
}
