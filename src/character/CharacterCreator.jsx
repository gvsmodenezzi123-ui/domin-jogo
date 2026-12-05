/**
 * Versão 4.0: O PROVADOR, o criador de personagem. Na tela deitada, sem rolar: o espelho de
 * camarim (as lâmpadas acendem quando o desenho fica pronto) com o personagem de frente ou sentado
 * de lado, e a lousa com as abas (rosto, cabelo, barba, chapéu, roupa, enfeites, corpo, fundo e o
 * elenco), as partes de cada uma, as amostras desenhadas com o próprio personagem e as cores. O
 * desenho é o do jogo: o mesmo motor em volume do elenco, nos ajudantes (charRender.js).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import LandStage from '../components/LandStage.jsx';
import RivalAvatar from '../components/RivalAvatar.jsx';
import { PROV_PAD, paintProvadorBack } from './provadorBack.js';
import { OPT, PALETTES, DEFAULT_CHAR, applyPatch, decodeChar, encodeChar, lookKeyOf, paidIdOf, randomChar, sanitizeChar, specOf } from './charModel.js';
import { wearableOf } from '../engine/playerProgression.js';
import { useOnlineProfile } from '../pvp/onlineProfile.js';
import RarityTag from '../components/RarityTag.jsx';
import { CAST_PRESETS } from './castPresets.js';
import { CATS, CROP, CROP_VIEW, PER_PAGE } from './creatorParts.js';
import { ICONS, ICON_INK, cropOnWall, onWall, portraitOf } from './creatorArt.js';
import { FH, FW, SH, SW, sideFigure, useMirror, useThumbs } from './useCreatorRender.js';

/** O valor da lista mais perto do de agora (o sorriso e a barriga do elenco caem no meio). */
const nearestOf = (key, v) => {
  if (OPT[key].some(([id]) => id === String(v))) return String(v);
  const n = Number(v);
  if (Number.isNaN(n)) return String(v);
  let best = OPT[key][0][0];
  for (const [id] of OPT[key]) if (Math.abs(Number(id) - n) < Math.abs(Number(best) - n)) best = id;
  return best;
};

/** O ícone de pixel (12 × 12) de uma aba. */
function PixIcon({ name }) {
  const rows = ICONS[name] ?? [];
  return (
    <svg className="prov-icon" viewBox="0 0 12 12" aria-hidden="true" shapeRendering="crispEdges">
      {rows.flatMap((row, y) => [...row].map((ch, x) => (ch === '.' ? null : <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={ICON_INK[ch]} />)))}
    </svg>
  );
}

/** Um quadro RGBA num <canvas> (pixel art: o CSS amplia sem borrar). */
function Pix({ img, w, h, className = '' }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv || !img) return;
    if (cv.width !== w) cv.width = w;
    if (cv.height !== h) cv.height = h;
    cv.getContext('2d').putImageData(new ImageData(img, w, h), 0, 0);
  }, [img, w, h]);
  return <canvas ref={ref} width={w} height={h} className={`prov-pix ${className}`} aria-hidden="true" />;
}

/** As lâmpadas do espelho de camarim (o lugar de cada uma, em % do quadro). */
const BULBS = [
  ...[0.12, 0.27, 0.42, 0.58, 0.73, 0.88].map((x) => ({ x, y: 0 })),
  ...[0.2, 0.4, 0.6, 0.8].flatMap((y) => [
    { x: 0, y },
    { x: 1, y },
  ]),
];

/** O espelho: o personagem na parede, de frente ou sentado de lado (na cadeira de madeira). */
function Mirror({ st, view, mood, mirror, side, onPoke }) {
  const front = mirror.faceFor(mood) ?? mirror.front;
  const W = view === 'front' ? 192 : 376;
  const H = view === 'front' ? 172 : 336;
  const img = useMemo(() => (view === 'front' ? onWall(st, front, FW, FH, W, H, 8, 4, 48, 30) : onWall(st, side, SW, SH, W, H, 68, 4, 96, 34)), [st, front, side, view, W, H]);
  // revelando: o espelho ainda não tem o personagem de agora; afinando: já tem, o fino vem chegando
  const busy = mirror.stale || (view === 'front' ? !mirror.front : !mirror.sideSS && !mirror.sideHint);
  const fine = view === 'front' ? mirror.frontSS >= 2 : mirror.sideSS >= 2;
  return (
    <div className={`prov-frame ${busy ? 'is-busy' : fine ? 'is-lit' : 'is-refining'}`}>
      {BULBS.map((b, i) => (
        <i key={i} className="prov-bulb" style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%`, '--d': `${(i * 0.13).toFixed(2)}s` }} />
      ))}
      <button type="button" className="prov-glass" onClick={onPoke} aria-label="O seu personagem (toque para ele fazer uma cara)">
        <Pix img={img} w={W} h={H} />
        <span className="prov-shine" aria-hidden="true" />
      </button>
      <span className="prov-dev font-pixel" aria-live="polite">
        {busy ? 'REVELANDO' : ''}
      </span>
    </div>
  );
}

/** Uma amostra: o recorte do personagem com a opção trocada (enquanto desenha, o de agora apagado). */
function Tile({ label, img, fallback, crop, W, H, st, on, onPick, lock = null }) {
  const [x0, y0, x1, y1] = crop;
  const pic = useMemo(() => cropOnWall(img ?? fallback, W, crop, st, H), [img, fallback, crop, st, W, H]);
  return (
    <button type="button" className={`prov-tile ${on ? 'is-on' : ''} ${img ? '' : 'is-wait'} ${lock ? 'is-locked' : ''}`} aria-pressed={on} aria-label={lock ? `${label}: na loja` : undefined} onClick={onPick}>
      <span className="prov-tile-pic">
        <Pix img={pic} w={x1 - x0} h={y1 - y0} />
      </span>
      {/* versão 4.1: a peça da loja que você ainda não tem: o cadeado e a raridade */}
      {lock && (
        <span className="prov-tile-lock" aria-hidden="true">
          <i className="prov-lock-ico" />
          <RarityTag rarity={lock.rarity} />
        </span>
      )}
      <span className="prov-tile-name font-term">{label}</span>
    </button>
  );
}

/** As setas de página (sem rolar a lousa). */
function Pager({ at, pages, onGo, onTap }) {
  if (pages < 2) return null;
  return (
    <div className="prov-pager font-pixel">
      <button type="button" className="prov-arrow" aria-label="Página anterior" onClick={() => (onTap(), onGo((at - 1 + pages) % pages))}>
        ◀
      </button>
      <span>
        {at + 1}/{pages}
      </span>
      <button type="button" className="prov-arrow" aria-label="Próxima página" onClick={() => (onTap(), onGo((at + 1) % pages))}>
        ▶
      </button>
    </div>
  );
}

/** Quantas páginas a parte tem (as amostras vão de oito em oito; o elenco, de dez em dez). */
function pagesOf(part) {
  if (part.cast) return Math.ceil(CAST_PRESETS.length / 10);
  if (part.tiles) return Math.ceil(OPT[part.tiles].length / PER_PAGE);
  return 1;
}

/**
 * As amostras de uma parte (oito por página; até quatro opções, numa fileira só e maiores), do
 * busto de frente ou sentado de lado, conforme o recorte.
 */
function Tiles({ part, st, front, side, page, onPick }) {
  const key = part.tiles;
  const crop = CROP[part.crop];
  const view = CROP_VIEW[part.crop] ?? 'front';
  const wide = view !== 'front';
  const list = OPT[key];
  const shown = list.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);
  // o corte do cabelo aparece sem o chapéu
  const bare = part.bare && st.chapeu !== 'none';
  const items = shown.map(([v]) => ({ id: v, group: key, st: applyPatch(st, bare ? { [key]: v, chapeu: 'none' } : { [key]: v }), crop, view }));
  const thumbs = useThumbs(items);
  // versão 4.1: as peças da loja que a conta não tem ficam com o cadeado (tocar avisa onde achar)
  const owned = useOnlineProfile().ownedItems;
  const [told, setTold] = useState(null);
  const lockOf = (v) => {
    const id = paidIdOf(key, v);
    return id && !owned.includes(id) ? wearableOf(id) : null;
  };
  // a amostra escolhida vai junto (se já é a deste personagem): o espelho já mostra o recorte dela
  const pick = (v, i) => {
    const lock = lockOf(v);
    if (lock) {
      setTold(lock);
      return;
    }
    setTold(null);
    onPick({ [key]: v }, thumbs.exact[v] ? { st: items[i].st, img: thumbs.img[v], crop, view } : null);
  };
  const one = list.length <= 4;
  return (
    <div className={`prov-tiles ${one ? 'is-one' : ''}`} role="radiogroup" style={one ? { '--n': list.length } : undefined}>
      {shown.map(([v, name], i) => (
        <Tile key={v} label={name} img={thumbs.img[v]} fallback={wide ? side : front} crop={crop} W={wide ? SW : FW} H={wide ? SH : FH} st={st} on={nearestOf(key, st[key]) === v} onPick={() => pick(v, i)} lock={lockOf(v)} />
      ))}
      {told && (
        <button type="button" className="prov-lock-msg font-pixel" onClick={() => setTold(null)}>
          {told.name.toUpperCase()}: NA LOJA DO TIO ZÉ ({told.price} MOEDAS) OU NO BAÚ
        </button>
      )}
    </div>
  );
}

/** As paredes do retrato (o seu retrato do perfil em cada uma). */
function Walls({ st, front, onPick }) {
  return (
    <div className="prov-tiles is-walls" role="radiogroup">
      {OPT.parede.map(([v, name]) => (
        <WallTile key={v} st={{ ...st, parede: v }} front={front} name={name} on={st.parede === v} onPick={() => onPick({ parede: v })} />
      ))}
    </div>
  );
}
function WallTile({ st, front, name, on, onPick }) {
  const img = useMemo(() => portraitOf(st, front), [st, front]);
  return (
    <button type="button" className={`prov-tile is-wall ${on ? 'is-on' : ''}`} aria-pressed={on} onClick={onPick}>
      <span className="prov-tile-pic">
        <Pix img={img} w={128} h={128} />
      </span>
      <span className="prov-tile-name font-term">{name}</span>
    </button>
  );
}

/** O elenco: os retratos do jogo; escolher um traz a ficha dele para o provador. */
function Cast({ page, onPick, current }) {
  return (
    <div className="prov-tiles is-cast">
      {CAST_PRESETS.slice(page * 10, page * 10 + 10).map((c) => (
        <button key={c.key} type="button" className={`prov-tile is-cast ${current === c.code ? 'is-on' : ''}`} onClick={() => onPick(c)}>
          <span className="prov-tile-pic">
            <RivalAvatar rival={{ art: c.key, name: c.name }} size={56} smoke={false} />
          </span>
          <span className="prov-tile-name font-term">{c.short}</span>
        </button>
      ))}
    </div>
  );
}

/** As cores de uma parte: o alvo (quando a parte tem mais de uma) e as amostras da paleta. */
function Colors({ part, st, onPick, onTap }) {
  const targets = (part.colors ?? []).filter(([k]) => k !== 'chapeuEmblema' || st.chapeu === 'cap' || st.chapeu === 'police');
  const [at, setAt] = useState(0);
  if (!targets.length) return null;
  const sel = Math.min(at, targets.length - 1);
  const [key, , pal, none] = targets[sel];
  return (
    <div className="prov-colors">
      {targets.length > 1 ? (
        <div className="prov-targets" role="tablist">
          {targets.map(([k, name], i) => (
            <button key={k} type="button" role="tab" aria-selected={i === sel} className="prov-target font-pixel" onClick={() => (onTap(), setAt(i))}>
              <i style={{ '--c': st[k] ?? 'transparent' }} />
              {name}
            </button>
          ))}
        </div>
      ) : (
        <span className="prov-colors-title font-pixel">{targets[0][1]}</span>
      )}
      <div className="prov-swatches" role="radiogroup" aria-label={targets[sel][1]}>
        {none && (
          <button type="button" className={`prov-swatch is-none ${!st[key] ? 'is-on' : ''}`} aria-label="Nenhum" aria-pressed={!st[key]} onClick={() => onPick({ [key]: null })}>
            ×
          </button>
        )}
        {PALETTES[pal].map((c) => (
          <button key={c} type="button" className={`prov-swatch ${st[key] === c ? 'is-on' : ''}`} style={{ '--c': c }} aria-label={c} aria-pressed={st[key] === c} onClick={() => onPick({ [key]: c })} />
        ))}
      </div>
    </div>
  );
}

function Toggles({ list, st, onPick }) {
  return (
    <div className="prov-toggles">
      {list.map(([k, name]) => (
        <button key={k} type="button" className={`prov-plank is-toggle font-pixel ${st[k] ? 'is-on' : ''}`} aria-pressed={Boolean(st[k])} onClick={() => onPick({ [k]: !st[k] })}>
          <i aria-hidden="true" />
          {name}
        </button>
      ))}
    </div>
  );
}

/** Um recorte do espelho (as partes sem amostras: os detalhes do chapéu, as marcas). */
function Peek({ front, crop, st }) {
  const c = CROP[crop];
  const img = useMemo(() => cropOnWall(front, FW, c, st), [front, c, st]);
  return (
    <span className="prov-peek">
      <Pix img={img} w={c[2] - c[0]} h={c[3] - c[1]} />
    </span>
  );
}

/**
 * O provador inteiro. `initial`: o código do personagem (editar) ou null (o primeiro). `onDone`
 * recebe o código e o busto fino (RGBA 176 × 168, para os quadros do jogo começarem dali).
 */
export default function CharacterCreator({ initial = null, firstTime = false, onDone, onCancel = null, onTap = () => {} }) {
  const [st, setSt] = useState(() => decodeChar(initial) ?? (firstTime ? randomChar() : { ...DEFAULT_CHAR }));
  const [history, setHistory] = useState([]);
  const [cat, setCat] = useState('rosto');
  const [partId, setPartId] = useState('tipo');
  const [pages, setPages] = useState({});
  const [view, setView] = useState('front');
  const [mood, setMood] = useState('idle');
  const [blink, setBlink] = useState(false);
  const mirror = useMirror(st, view, blink && mood === 'idle' ? 'blink' : mood);
  const side = useMemo(() => mirror.sideHint ?? (mirror.upper || mirror.legs ? sideFigure(mirror.legs, mirror.upper) : null), [mirror.sideHint, mirror.upper, mirror.legs]);
  const catDef = CATS.find((c) => c.id === cat) ?? CATS[0];
  const part = catDef.parts.find((p) => p.id === partId) ?? catDef.parts[0];
  const pageCount = pagesOf(part);
  const page = Math.min(pages[part.id] ?? 0, pageCount - 1);

  // pisca de vez em quando (parado, de frente)
  useEffect(() => {
    const t = setInterval(() => {
      setBlink(true);
      setTimeout(() => setBlink(false), 160);
    }, 3800);
    return () => clearInterval(t);
  }, []);
  // a cara volta ao normal depois de um tempo
  useEffect(() => {
    if (mood === 'idle') return undefined;
    const t = setTimeout(() => setMood('idle'), 2600);
    return () => clearTimeout(t);
  }, [mood]);

  const change = (patch, hint = null) => {
    onTap();
    const next = sanitizeChar(applyPatch(st, patch));
    setHistory((h) => [...h.slice(-39), st]);
    setSt(next);
    // escolheu uma amostra: o recorte dela vai para o espelho na hora (se é o mesmo personagem)
    if (hint?.img && lookKeyOf(specOf(hint.st)) === lookKeyOf(specOf(next))) {
      if (hint.view === 'front') mirror.hint(next, hint.img, hint.crop);
      else if (side) mirror.hint(next, hint.img, hint.crop, side);
    }
  };
  const undo = () => {
    onTap();
    if (!history.length) return;
    setSt(history[history.length - 1]);
    setHistory((h) => h.slice(0, -1));
  };
  const shuffle = () => {
    onTap();
    setHistory((h) => [...h.slice(-39), st]);
    setSt(randomChar());
  };
  // as partes do corpo aparecem sentado de lado: o espelho vira sozinho (e desvira ao sair delas)
  const goPart = (catId, id) => {
    const next = CATS.find((c) => c.id === catId).parts.find((p) => p.id === id);
    setCat(catId);
    setPartId(id);
    if (next.side) setView('side');
    else if (part.side) setView('front');
  };
  const pickCat = (id) => {
    onTap();
    goPart(id, CATS.find((c) => c.id === id).parts[0].id);
  };
  const poke = () => {
    onTap();
    if (view !== 'front') setView('front');
    setMood((m) => ({ idle: 'smug', smug: 'talk', talk: 'thinking', thinking: 'smug', hurt: 'smug' })[m] ?? 'smug');
  };
  const done = () => {
    onTap();
    onDone?.(encodeChar(st), mirror.frontSS === 2 && !mirror.stale ? mirror.front : null);
  };
  const code = encodeChar(st);
  const bareNote = part.bare && st.chapeu !== 'none';

  return (
    <div className="prov-root" role="dialog" aria-modal="true" aria-labelledby="prov-title">
      <LandStage paint={paintProvadorBack} cacheKey="provador-fundo" pad={PROV_PAD} bleed="#1e060c" role="presentation">
        <header className="prov-top">
          {onCancel ? (
            <button type="button" className="prov-plank is-back font-pixel" onClick={() => (onTap(), onCancel())}>
              ◀ VOLTAR
            </button>
          ) : (
            <span />
          )}
          <h1 id="prov-title" className="prov-sign font-pixel">
            <span>O PROVADOR</span>
          </h1>
          <button type="button" className="prov-plank is-done font-pixel" onClick={done}>
            PRONTO
          </button>
        </header>

        <section className="prov-left" aria-label="Espelho">
          <Mirror st={st} view={view} mood={blink && mood === 'idle' ? 'blink' : mood} mirror={mirror} side={side} onPoke={poke} />
          <div className="prov-under">
            <div className="prov-views" role="radiogroup" aria-label="Vista">
              {[
                ['front', 'FRENTE'],
                ['side', 'SENTADO'],
              ].map(([v, name]) => (
                <button key={v} type="button" className={`prov-plank font-pixel ${view === v ? 'is-on' : ''}`} aria-pressed={view === v} onClick={() => (onTap(), setView(v))}>
                  {name}
                </button>
              ))}
            </div>
            <div className="prov-acts">
              <button type="button" className="prov-plank is-icon font-pixel" onClick={shuffle}>
                <svg viewBox="0 0 8 8" aria-hidden="true" shapeRendering="crispEdges">
                  <rect x="0" y="0" width="8" height="8" fill="#f3e6c4" />
                  <rect x="1" y="1" width="2" height="2" fill="#2a1a10" />
                  <rect x="5" y="5" width="2" height="2" fill="#2a1a10" />
                  <rect x="3" y="3" width="2" height="2" fill="#d23a2a" />
                </svg>
                SORTEAR
              </button>
              <button type="button" className="prov-plank is-icon is-square font-pixel" onClick={undo} disabled={!history.length} aria-label="Desfazer">
                <svg viewBox="0 0 9 8" aria-hidden="true" shapeRendering="crispEdges">
                  <path d="M3 0h1v1H3zM2 1h1v1H2zM1 2h7v1H1zM8 3h1v3H8zM2 3h1v1H2zM3 4h1v1H3zM7 6h1v1H7zM4 7h3v1H4z" fill="currentColor" />
                </svg>
              </button>
            </div>
          </div>
        </section>

        <section className="prov-board" aria-label="O que vestir">
          <nav className="prov-cats" role="tablist" aria-label="Partes do personagem">
            {CATS.map((c) => (
              <button key={c.id} type="button" role="tab" aria-selected={c.id === cat} className={`prov-cat ${c.id === cat ? 'is-on' : ''}`} onClick={() => pickCat(c.id)}>
                <PixIcon name={c.id} />
                <span className="font-pixel">{c.label}</span>
              </button>
            ))}
          </nav>
          <div className="prov-sub">
            {catDef.parts.length > 1 ? (
              <div className="prov-parts" role="tablist">
                {catDef.parts.map((p) => (
                  <button key={p.id} type="button" role="tab" aria-selected={p.id === part.id} className={`prov-part font-pixel ${p.id === part.id ? 'is-on' : ''}`} onClick={() => (onTap(), goPart(cat, p.id))}>
                    {p.label}
                  </button>
                ))}
              </div>
            ) : (
              <span className="prov-sub-note font-term">{bareNote ? 'As amostras saem sem o chapéu, para ver o corte.' : part.cast ? 'Comece de alguém do elenco e mude o que quiser.' : ''}</span>
            )}
            <Pager at={page} pages={pageCount} onTap={onTap} onGo={(p) => setPages((o) => ({ ...o, [part.id]: p }))} />
          </div>
          <div className="prov-body" key={`${cat}:${part.id}`}>
            {part.tiles && <Tiles part={part} st={st} front={mirror.front} side={side} page={page} onPick={change} />}
            {part.walls && <Walls st={st} front={mirror.front} onPick={change} />}
            {part.cast && <Cast page={page} current={code} onPick={(c) => change({ ...sanitizeChar(decodeChar(c.code)) })} />}
            {part.toggles && !part.tiles && (
              <div className="prov-controls">
                {part.preview && mirror.front && <Peek front={mirror.front} crop={part.preview} st={st} />}
                <div className="prov-controls-col">
                  <Toggles list={part.toggles.filter(([k]) => k !== 'bilhete' || st.chapeu === 'cap')} st={st} onPick={change} />
                </div>
              </div>
            )}
          </div>
          {part.tiles && (part.toggles || (part.number && st.roupa === 'jersey')) && (
            <div className="prov-extra">
              {part.toggles && <Toggles list={part.toggles} st={st} onPick={change} />}
              {part.number && st.roupa === 'jersey' && (
                <label className="prov-number font-pixel">
                  NUMERO
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={2}
                    value={st.numero}
                    onChange={(e) => {
                      const v = e.target.value.replace(/\D/g, '').slice(0, 2);
                      if (v) setSt((s) => ({ ...s, numero: v }));
                    }}
                  />
                </label>
              )}
            </div>
          )}
          <Colors key={part.id} part={part} st={st} onPick={change} onTap={onTap} />
        </section>
      </LandStage>
    </div>
  );
}
