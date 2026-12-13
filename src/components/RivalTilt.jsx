import { memo, useEffect, useRef, useState } from 'react';
import { castSpot } from './art/castHD.js';
import { BUST_H, BUST_W, SEATED_H, SEATED_W } from './art/bustPixels.js';
import { PORTRAITS } from './art/portraitSpecs.js';
import { PROFILE_SPOTS } from './art/figProfile.js';
import { prefersReducedMotion } from './motion.js';
import { onTilt, tiltPanic } from '../engine/tiltWatch.js';
import { playPanic, playTilt } from '../engine/sfx/tilt.js';
import { sound } from '../engine/audioSynth.js';

/**
 * Versão 1.1 (pacote de gameplay, frente TILT): o rival em tilt. Embrulha o busto (RivalSeat, as
 * cadeiras da roda) e, quando o tiltWatch avisa que foi com ele: recua e treme 300 ms (só
 * transform), duas gotinhas de suor em pixel art escorrem perto da testa por 2,2 s e ele resmunga
 * na voz dele (sfx/tilt.js). Em pânico ('rival-panic'), o suor repete e ele treme de leve até
 * acabar. Com as animações reduzidas: sem tremor nem recuo, as gotas só aparecem e somem.
 */

export const TILT_MS = 300;
export const SWEAT_MS = 2200;

/** Os olhos de frente no quadro de 64 (o mesmo de todos os personagens em volume). */
const FRONT_EYES = [
  [26.25, 34.3],
  [37.75, 34.3],
];
/** A gota: 5×7 pixels do quadro do busto (contorno, água e brilho). */
const DROP_W = 5;
const DROP_H = 7;
const DROP_ROWS = ['..O..', '.OLO.', '.OWO.', 'OLWLO', 'OLLLO', 'OLLLO', '.OOO.'];
const DROP_FILL = { O: '#1d4f86', L: '#7cc8ff', W: '#eefaff' };

function DropPx() {
  return (
    <svg viewBox={`0 0 ${DROP_W} ${DROP_H}`} width="100%" height="100%" style={{ shapeRendering: 'crispEdges', display: 'block' }}>
      {DROP_ROWS.flatMap((row, y) => [...row].map((c, x) => (DROP_FILL[c] ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={DROP_FILL[c]} /> : null)))}
    </svg>
  );
}

/** As linhas da pintura (a camada de cima, no tamanho real do canvas) para medir onde a cabeça acaba. */
function rowAlpha(canvas, y) {
  try {
    const ctx = canvas.getContext('2d');
    const yy = Math.max(0, Math.min(canvas.height - 1, Math.round(y)));
    return ctx.getImageData(0, yy, canvas.width, 1).data;
  } catch {
    return null;
  }
}

/**
 * Onde as gotas nascem, em pixels do quadro do busto (gw×gh): perto dos olhos do personagem, um
 * pouco acima (a testa/têmpora), e puxadas para dentro até caírem em cima da cabeça pintada
 * (mede a pintura de verdade: cabeças largas, cabelo, chapéu). De frente: uma em cada têmpora; de
 * lado: uma na testa e outra atrás, no alto da cabeça.
 */
export function sweatSpots({ art, facing = null, canvas = null }) {
  const spec = PORTRAITS[art] ?? null;
  const gw = facing ? SEATED_W : BUST_W;
  const gh = facing ? SEATED_H : BUST_H;
  let spots;
  if (facing) {
    const se = (spec && castSpot(spec, 'sideEye')) ?? [PROFILE_SPOTS.eye.x, PROFILE_SPOTS.eye.y];
    const dir = facing === 'left' ? -1 : 1;
    const ex = facing === 'left' ? SEATED_W - 1 - se[0] : se[0];
    spots = [
      { x: ex + dir * 2, y: se[1] - 9, toward: -dir },
      { x: ex - dir * 7, y: se[1] - 7, toward: dir },
    ];
  } else {
    const eyes = (spec && castSpot(spec, 'eyes')) ?? FRONT_EYES;
    const off = (BUST_W - 64) / 2;
    const xs = eyes.map(([x]) => x + off);
    const y = Math.min(...eyes.map(([, ey]) => ey));
    spots = [
      { x: Math.max(...xs) + 6, y: y - 9, toward: -1 },
      { x: Math.min(...xs) - 6, y: y - 6, toward: 1 },
    ];
  }
  // puxa cada gota para dentro até ela ficar em cima da pintura (no máximo 8 pixels)
  if (canvas && canvas.width > 0) {
    const s = canvas.width / gw;
    spots = spots.map((p) => {
      const row = rowAlpha(canvas, (p.y + DROP_H * 0.6) * s);
      if (!row) return p;
      const solid = (x) => row[Math.round(x * s) * 4 + 3] > 40;
      let { x } = p;
      for (let i = 0; i < 8 && !(solid(x - 1.5) && solid(x + 1.5)); i += 1) x += p.toward;
      return { ...p, x };
    });
  }
  return spots.map((p) => ({ left: ((p.x - DROP_W / 2) / gw) * 100, top: (p.y / gh) * 100, w: (DROP_W / gw) * 100, h: (DROP_H / gh) * 100 }));
}

/** As duas gotas (`loop`: o pânico, repetindo). */
function Sweat({ spots, loop = false }) {
  return (
    <span className={`tilt-sweat ${loop ? 'is-loop' : ''}`} aria-hidden="true">
      {spots.map((p, i) => (
        <span key={i} className="tilt-drop" style={{ left: `${p.left}%`, top: `${p.top}%`, width: `${p.w}%`, height: `${p.h}%`, animationDelay: `${i * (loop ? 0.75 : 0.55)}s` }}>
          <DropPx />
        </span>
      ))}
    </span>
  );
}

/** O recuo: vai para trás (sobe e encolhe um tico) tremendo, e volta. */
const RECOIL = [
  { transform: 'translate(0, 0) scale(1)' },
  { transform: 'translate(-3px, -2.5%) scale(0.965)', offset: 0.18 },
  { transform: 'translate(3px, -2.5%) scale(0.965)', offset: 0.36 },
  { transform: 'translate(-2px, -1.5%) scale(0.975)', offset: 0.54 },
  { transform: 'translate(2px, -0.8%) scale(0.985)', offset: 0.72 },
  { transform: 'translate(0, 0) scale(1)' },
];

/**
 * Quem sofre: sem `seat` (o rival do solo e do duelo), todo tilt é com ele; na roda, `seat` é o id
 * da cadeira e `next` diz se ela é a próxima a jogar (quem sofre a sua jogada). `panic`: se ele
 * também entra no pânico contínuo; `voice`: o perfil de voz do resmungo; `art`/`facing`: para
 * achar a testa.
 */
export const tiltHits = (fire, seat = null, next = false) => (seat == null ? true : fire.who === 'opponent' ? next : fire.who === seat);

function TiltRig({ seat = null, next = false, panic: takesPanic = true, voice, art, facing = null, children }) {
  const ref = useRef(null);
  const [sweat, setSweat] = useState(null);
  const [panicAll, setPanic] = useState(tiltPanic);
  // (na roda, o pânico vai para quem é o próximo agora)
  const panic = takesPanic && panicAll;
  const [panicSpots, setPanicSpots] = useState(null);
  const last = useRef(0);
  const panicOn = useRef(panicAll);
  const measure = () => {
    const el = ref.current;
    const canvas = el?.querySelector(facing ? '.seated-upper canvas' : 'canvas.seat-bust-px') ?? null;
    return sweatSpots({ art, facing, canvas });
  };
  useEffect(() => {
    let clear = null;
    let anim = null;
    const off = onTilt(({ fire, panic: on }) => {
      if (fire && tiltHits(fire, seat, next)) {
        const now = Date.now();
        // a jogada de 15 que também fecha a sequência 4x: um tilt só
        if (now - last.current < 400) return;
        last.current = now;
        playTilt(sound, voice);
        setSweat({ key: now, spots: measure() });
        clearTimeout(clear);
        clear = setTimeout(() => setSweat(null), SWEAT_MS);
        const el = ref.current;
        if (el?.animate && !prefersReducedMotion()) {
          anim?.cancel();
          anim = el.animate(RECOIL, { duration: TILT_MS, easing: 'ease-out' });
        }
      }
      if (!fire) {
        const shaking = Boolean(on);
        if (shaking && !panicOn.current && takesPanic) playPanic(sound, voice);
        panicOn.current = shaking;
        setPanic(shaking);
      }
    });
    return () => {
      off();
      clearTimeout(clear);
      anim?.cancel();
    };
    // (a medida usa art/facing do momento; trocar de rival remonta o busto)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voice, takesPanic, seat, next]);
  // as gotas do pânico medem a testa quando ele começa
  useEffect(() => {
    if (!panic) return undefined;
    const id = requestAnimationFrame(() => setPanicSpots(measure()));
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panic, art, facing]);
  return (
    <div ref={ref} className={`tilt-rig ${panic ? 'is-panic' : ''}`}>
      {children}
      {panic && panicSpots && !sweat && <Sweat spots={panicSpots} loop />}
      {sweat && <Sweat key={sweat.key} spots={sweat.spots} />}
    </div>
  );
}

export default memo(TiltRig);
